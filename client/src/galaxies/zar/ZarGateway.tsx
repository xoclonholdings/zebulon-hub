import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { API_BASE } from "@/lib/apiBase";

type BridgeState = "checking" | "opening" | "blocked";

export default function ZarGateway() {
  const authority = API_BASE || window.location.origin;
  const [, navigate] = useLocation();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<BridgeState>("checking");

  useEffect(() => {
    let cancelled = false;

    async function openZar() {
      setState("checking");
      try {
        const response = await fetch(`${authority}/api/sso/clients/zar/status`, {
          credentials: "include",
        });
        const payload = await response.json().catch(() => ({}));
        if (cancelled) return;
        if (response.ok && payload.reachable) {
          setState("opening");
          window.location.assign(`${authority}/api/sso/authorize?client=zar`);
          return;
        }
        setState("blocked");
      } catch {
        if (!cancelled) setState("blocked");
      }
    }

    void openZar();
    return () => { cancelled = true; };
  }, [authority, attempt]);

  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-black px-4 text-center text-white">
      {state === "blocked" ? (
        <section className="w-full max-w-md rounded-2xl border border-white/10 bg-white/[0.035] p-6 backdrop-blur-xl">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-violet-200/70">ZAR · NEXYS</p>
          <h1 className="mt-3 text-xl font-semibold">ZAR Console bridge is unavailable</h1>
          <p className="mt-3 text-sm leading-6 text-white/55">
            ZCOS identity remains active and fail-closed. No fallback or independent ZAR sign-in was created.
          </p>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={() => setAttempt((value) => value + 1)}
              className="min-h-[44px] rounded-full border border-white/10 bg-white/10 px-5 text-sm text-white/80"
            >
              Retry ZAR
            </button>
            <button
              type="button"
              onClick={() => navigate("/zar/memory/you")}
              className="min-h-[44px] rounded-full border border-white/10 px-5 text-sm text-white/55"
            >
              Open ZAR Memory
            </button>
          </div>
        </section>
      ) : (
        <p className="text-sm text-white/55">
          {state === "opening" ? "Opening ZAR with your ZCOS identity…" : "Checking the ZAR Console bridge…"}
        </p>
      )}
    </main>
  );
}
