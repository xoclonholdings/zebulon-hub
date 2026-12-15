import { randomBytes } from "crypto";
import express from "express";

const TICKET_TTL_MS = 60_000;
const CLIENT_PROBE_CACHE_MS = 15_000;
const CLIENT_PROBE_TIMEOUT_MS = 5_000;

type SessionUser = {
  id: string;
  username: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  profileImageUrl?: string;
  isAdmin?: boolean;
};

type TicketRecord = {
  expiresAt: number;
  clientId: string;
  user: SessionUser;
};

type ClientProbeResult = {
  reachable: boolean;
  upstreamStatus?: number;
  detail?: string;
};

type SsoRouterOptions = {
  now?: () => number;
  probeClient?: (clientBase: string) => Promise<ClientProbeResult>;
};

function registeredClients(): Record<string, string> {
  const clients: Record<string, string> = {
    zar: String(process.env.ZAR_APP_URL || "https://zar-ai.online").replace(/\/$/, ""),
  };

  const raw = String(process.env.ZCOS_SSO_CLIENTS_JSON || "").trim();
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      for (const [id, value] of Object.entries(parsed)) {
        if (typeof value === "string" && /^https:\/\//i.test(value)) {
          clients[id.toLowerCase()] = value.replace(/\/$/, "");
        }
      }
    } catch {
      console.error("ZCOS_SSO_CLIENTS_JSON is invalid JSON");
    }
  }

  return clients;
}

function sessionUser(req: express.Request): SessionUser | null {
  const user = (req.session as any)?.user;
  if (!user?.id) return null;
  return {
    id: String(user.id),
    username: String(user.username || "ZCOS User"),
    email: user.email ? String(user.email) : undefined,
    firstName: user.firstName ? String(user.firstName) : undefined,
    lastName: user.lastName ? String(user.lastName) : undefined,
    profileImageUrl: user.profileImageUrl ? String(user.profileImageUrl) : undefined,
    isAdmin: Boolean(user.isAdmin),
  };
}

async function defaultProbeClient(clientBase: string): Promise<ClientProbeResult> {
  try {
    const response = await fetch(`${clientBase}/api/sso/zcos/callback`, {
      method: "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(CLIENT_PROBE_TIMEOUT_MS),
    });
    // The ZAR consumer contract returns 400 for a missing ticket. A 200 here
    // can be an SPA fallback, while 404/5xx means the SSO handoff is not real.
    return { reachable: response.status === 400, upstreamStatus: response.status };
  } catch (error) {
    return {
      reachable: false,
      detail: error instanceof Error ? error.message : "SSO client probe failed",
    };
  }
}

export function createSsoRouter(options: SsoRouterOptions = {}) {
  const router = express.Router();
  const now = options.now ?? Date.now;
  const probeClient = options.probeClient ?? defaultProbeClient;
  const tickets = new Map<string, TicketRecord>();
  const probeCache = new Map<string, { expiresAt: number; result: ClientProbeResult }>();

  function cleanExpiredTickets(): void {
    const current = now();
    for (const [ticket, record] of tickets.entries()) {
      if (record.expiresAt <= current) tickets.delete(ticket);
    }
  }

  async function checkClient(clientBase: string): Promise<ClientProbeResult> {
    const cached = probeCache.get(clientBase);
    if (cached && cached.expiresAt > now()) return cached.result;
    const result = await probeClient(clientBase);
    probeCache.set(clientBase, { expiresAt: now() + CLIENT_PROBE_CACHE_MS, result });
    return result;
  }

  router.get("/clients/:client/status", async (req, res) => {
    const user = sessionUser(req);
    if (!user) return res.status(401).json({ error: "Authentication required" });

    const clientId = String(req.params.client || "").trim().toLowerCase();
    const clientBase = registeredClients()[clientId];
    if (!clientBase) return res.status(404).json({ error: "Unknown SSO client" });

    const probe = await checkClient(clientBase);
    res.status(probe.reachable ? 200 : 503).json({
      clientId,
      configured: true,
      reachable: probe.reachable,
      upstreamStatus: probe.upstreamStatus,
      detail: probe.reachable ? undefined : "SSO client callback is unavailable",
    });
  });

  router.get("/authorize", async (req, res) => {
    cleanExpiredTickets();
    const user = sessionUser(req);
    if (!user) return res.status(401).json({ error: "Authentication required" });

    const clientId = String(req.query.client || "").trim().toLowerCase();
    const clientBase = registeredClients()[clientId];
    if (!clientBase) return res.status(400).json({ error: "Unknown SSO client" });

    const probe = await checkClient(clientBase);
    if (!probe.reachable) {
      return res.status(502).json({
        error: "SSO client is unavailable",
        clientId,
        upstreamStatus: probe.upstreamStatus,
      });
    }

    const ticket = randomBytes(32).toString("base64url");
    tickets.set(ticket, {
      expiresAt: now() + TICKET_TTL_MS,
      clientId,
      user,
    });

    res.redirect(302, `${clientBase}/api/sso/zcos/callback?ticket=${encodeURIComponent(ticket)}`);
  });

  router.post("/exchange", (req, res) => {
    cleanExpiredTickets();
    const ticket = typeof req.body?.ticket === "string" ? req.body.ticket.trim() : "";
    const clientId = typeof req.body?.client === "string" ? req.body.client.trim().toLowerCase() : "";
    if (!ticket || !clientId) return res.status(400).json({ error: "SSO ticket and client are required" });

    const record = tickets.get(ticket);
    tickets.delete(ticket);
    if (!record || record.expiresAt <= now() || record.clientId !== clientId) {
      return res.status(401).json({ error: "SSO ticket is invalid or expired" });
    }

    res.json({ success: true, user: record.user });
  });

  return router;
}

export default createSsoRouter();
