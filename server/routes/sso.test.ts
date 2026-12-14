import express from "express";
import type { AddressInfo } from "net";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createSsoRouter } from "./sso.js";

type ProbeResult = {
  reachable: boolean;
  upstreamStatus?: number;
  detail?: string;
};

const sessionUser = {
  id: "user_test",
  username: "zar.operator",
  email: "operator@example.com",
  isAdmin: false,
};

async function withSsoServer(
  input: {
    authenticated?: boolean;
    probe?: ProbeResult;
    now?: () => number;
  },
  run: (baseUrl: string) => Promise<void>,
) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    (req as express.Request & { session?: { user?: typeof sessionUser } }).session =
      input.authenticated === false ? {} : { user: sessionUser };
    next();
  });
  app.use("/api/sso", createSsoRouter({
    now: input.now,
    probeClient: async () => input.probe ?? { reachable: true, upstreamStatus: 400 },
  }));

  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });
  const { port } = server.address() as AddressInfo;

  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
}

describe("ZCOS SSO router", () => {
  const originalZarAppUrl = process.env.ZAR_APP_URL;
  const originalClientsJson = process.env.ZCOS_SSO_CLIENTS_JSON;

  beforeEach(() => {
    process.env.ZAR_APP_URL = "https://zar.example";
    process.env.ZCOS_SSO_CLIENTS_JSON = "";
  });

  afterEach(() => {
    if (originalZarAppUrl === undefined) delete process.env.ZAR_APP_URL;
    else process.env.ZAR_APP_URL = originalZarAppUrl;
    if (originalClientsJson === undefined) delete process.env.ZCOS_SSO_CLIENTS_JSON;
    else process.env.ZCOS_SSO_CLIENTS_JSON = originalClientsJson;
  });

  it("fails closed without an authenticated ZCOS session", async () => {
    await withSsoServer({ authenticated: false }, async (baseUrl) => {
      const authorize = await fetch(`${baseUrl}/api/sso/authorize?client=zar`, { redirect: "manual" });
      const status = await fetch(`${baseUrl}/api/sso/clients/zar/status`);

      expect(authorize.status).toBe(401);
      expect(status.status).toBe(401);
    });
  });

  it("reports an unavailable client bridge and refuses to issue a ticket", async () => {
    await withSsoServer({ probe: { reachable: false, upstreamStatus: 503 } }, async (baseUrl) => {
      const status = await fetch(`${baseUrl}/api/sso/clients/zar/status`);
      const authorize = await fetch(`${baseUrl}/api/sso/authorize?client=zar`, { redirect: "manual" });

      expect(status.status).toBe(503);
      await expect(status.json()).resolves.toMatchObject({ clientId: "zar", reachable: false, upstreamStatus: 503 });
      expect(authorize.status).toBe(502);
      await expect(authorize.json()).resolves.toMatchObject({ clientId: "zar", upstreamStatus: 503 });
    });
  });

  it("issues a one-time ticket bound to the ZAR client", async () => {
    await withSsoServer({}, async (baseUrl) => {
      const authorize = await fetch(`${baseUrl}/api/sso/authorize?client=zar`, { redirect: "manual" });
      expect(authorize.status).toBe(302);

      const location = authorize.headers.get("location");
      expect(location).toContain("https://zar.example/api/sso/zcos/callback?ticket=");
      const ticket = new URL(location!).searchParams.get("ticket");
      expect(ticket).toBeTruthy();

      const exchange = await fetch(`${baseUrl}/api/sso/exchange`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ client: "zar", ticket }),
      });
      expect(exchange.status).toBe(200);
      await expect(exchange.json()).resolves.toMatchObject({ success: true, user: sessionUser });

      const replay = await fetch(`${baseUrl}/api/sso/exchange`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ client: "zar", ticket }),
      });
      expect(replay.status).toBe(401);
    });
  });

  it("expires tickets after the bounded handoff lifetime", async () => {
    let current = 1_000_000;
    await withSsoServer({ now: () => current }, async (baseUrl) => {
      const authorize = await fetch(`${baseUrl}/api/sso/authorize?client=zar`, { redirect: "manual" });
      const ticket = new URL(authorize.headers.get("location")!).searchParams.get("ticket");
      current += 61_000;

      const exchange = await fetch(`${baseUrl}/api/sso/exchange`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ client: "zar", ticket }),
      });
      expect(exchange.status).toBe(401);
    });
  });
});
