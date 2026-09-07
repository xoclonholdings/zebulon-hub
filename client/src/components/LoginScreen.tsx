import { useLoginWithEmail, usePrivy } from "@privy-io/react-auth";
import { useState } from "react";
import { KeyRound, Mail, Sparkles } from "lucide-react";

import ZebulonLogo from "@/components/ZebulonLogo";
import { privyAppId } from "@/components/PrivyAuthRoot";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/context/AuthContext";

const privyConfigured = Boolean(privyAppId);

function PrivyEmailLoginPanel() {
  const { refresh } = useAuth();
  const { ready, authenticated, logout } = usePrivy();
  const { sendCode, loginWithCode } = useLoginWithEmail();
  const [authIntent, setAuthIntent] = useState<"signin" | "signup">("signin");
  const [phase, setPhase] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSendCode(event: React.FormEvent) {
    event.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return setError("Enter your email address.");
    setIsLoading(true);
    setError("");
    try {
      await sendCode({ email: cleanEmail, disableSignup: authIntent === "signin" });
      setPhase("code");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not send the code.");
    } finally {
      setIsLoading(false);
    }
  }

  async function handleVerifyCode(event: React.FormEvent) {
    event.preventDefault();
    if (!code.trim()) return setError("Enter the code from your email.");
    setIsLoading(true);
    setError("");
    try {
      await loginWithCode({ code: code.trim() });
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "That code did not work.");
    } finally {
      setIsLoading(false);
    }
  }

  if (authenticated) {
    return <div className="space-y-3"><Button type="button" onClick={() => void refresh()} className="w-full bg-white text-black hover:bg-white/90" disabled={isLoading}>{isLoading ? "Connecting..." : "Continue"}</Button><button type="button" onClick={() => void logout()} className="w-full text-xs text-white/55 hover:text-white">Use another email</button></div>;
  }

  return phase === "code" ? (
    <form onSubmit={handleVerifyCode} className="space-y-4">
      <div className="relative"><KeyRound size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/45" /><Input value={code} onChange={(event) => setCode(event.target.value)} placeholder="Email code" inputMode="numeric" autoComplete="one-time-code" className="border-white/10 bg-black/30 pl-10 text-white" disabled={isLoading} autoFocus /></div>
      <p className="text-xs text-white/45">Sent to {email.trim()}</p>
      <Button type="submit" className="w-full bg-white text-black hover:bg-white/90" disabled={isLoading}>{isLoading ? "Verifying..." : "Verify + Continue"}</Button>
      <button type="button" onClick={() => { setCode(""); setError(""); setPhase("email"); }} className="w-full text-xs text-white/55 hover:text-white">Change email</button>
      {error && <p className="text-sm text-red-400">{error}</p>}
    </form>
  ) : (
    <form onSubmit={handleSendCode} className="space-y-4">
      <div className="grid grid-cols-2 gap-1 rounded-lg border border-white/10 bg-black/20 p-1">
        <button type="button" aria-pressed={authIntent === "signin"} onClick={() => { setAuthIntent("signin"); setError(""); }} className={`rounded-md px-3 py-2 text-sm transition-colors ${authIntent === "signin" ? "bg-white text-black" : "text-white/55 hover:text-white"}`}>Sign In</button>
        <button type="button" aria-pressed={authIntent === "signup"} onClick={() => { setAuthIntent("signup"); setError(""); }} className={`rounded-md px-3 py-2 text-sm transition-colors ${authIntent === "signup" ? "bg-white text-black" : "text-white/55 hover:text-white"}`}>Sign Up</button>
      </div>
      <div className="relative"><Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/45" /><Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Email address" autoComplete="email" className="border-white/10 bg-black/30 pl-10 text-white" disabled={isLoading || !ready} autoFocus /></div>
      <Button type="submit" className="w-full bg-white text-black hover:bg-white/90" disabled={isLoading || !ready}><Sparkles size={16} /> {isLoading || !ready ? (ready ? "Sending..." : "Preparing...") : "Send Code"}</Button>
      {error && <p className="text-sm text-red-400">{error}</p>}
    </form>
  );
}

export default function LoginScreen() {
  const { authError } = useAuth();

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-black p-4 text-white">
      <div className="pointer-events-none absolute inset-0 opacity-40 [background:radial-gradient(circle_at_20%_20%,rgba(0,240,255,.12),transparent_28%),radial-gradient(circle_at_80%_80%,rgba(217,70,239,.12),transparent_30%)]" />
      <div className="relative z-10 w-full max-w-md">
        <div className="mb-7 text-center">
          <div className="mx-auto mb-5 flex h-24 w-24 items-center justify-center rounded-[2rem] border border-white/10 bg-white/[0.03] shadow-[0_0_45px_rgba(0,240,255,.12)]"><ZebulonLogo size={72} /></div>
          <h1 className="text-2xl font-semibold">Sign in to ZCOS</h1>
          <p className="mt-1 text-sm text-white/55">One identity across Zebulon.</p>
        </div>
        <Card className="border-white/10 bg-white/[0.035] text-white backdrop-blur-xl"><CardContent className="space-y-4 pt-6">
          {privyConfigured ? <PrivyEmailLoginPanel /> : <div className="rounded-lg border border-white/10 bg-white/[0.025] p-3 text-sm text-white/55">Privy sign-in is awaiting configuration.</div>}
          {authError && <p className="text-sm text-red-400">{authError}</p>}
        </CardContent></Card>
      </div>
    </div>
  );
}
