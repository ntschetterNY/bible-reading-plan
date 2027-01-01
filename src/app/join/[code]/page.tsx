"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { GoogleButton } from "@/components/google-button";
import { clearJoin, rememberJoin } from "@/lib/join";
import { supabase } from "@/lib/supabase";
import { inputClass, primaryButton } from "@/components/ui";

export default function JoinPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState<"email" | "code" | "joining" | "closed">("email");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    rememberJoin(code);
    supabase().auth.getSession().then(({ data }) => {
      if (data.session) setStep("joining");
    });
  }, [code]);

  useEffect(() => {
    if (step !== "joining") return;
    let stale = false;
    supabase()
      .rpc("join_group", { code })
      .then(({ error }) => {
        if (stale) return;
        if (error) {
          clearJoin();
          setMessage(error.message || "That invite link is not valid.");
          setStep("closed");
          return;
        }
        clearJoin();
        router.replace("/group");
      });
    return () => {
      stale = true;
    };
  }, [step, code, router]);

  async function sendCode() {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/auth/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, next: `/join/${code}` }),
      });
      if (res.ok) {
        setOtp("");
        setStep("code");
      } else setMessage((await res.json().catch(() => null))?.error ?? "Something went wrong. Please try again.");
    } catch {
      setMessage("We couldn't reach the server. Check your connection and try again.");
    }
    setBusy(false);
  }

  async function verify() {
    setBusy(true);
    setMessage(null);
    const { error } = await supabase().auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: otp.trim(),
      type: "email",
    });
    if (error) {
      setMessage("That code didn't work. Check it, or send a new one.");
      setBusy(false);
      return;
    }
    setStep("joining");
    setBusy(false);
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 py-12">
      <p className="text-sm font-medium uppercase tracking-widest text-accent">Bible Reading Plan</p>
      <h1 className="mt-2 font-serif text-4xl leading-tight">Join your reading group</h1>
      {step !== "closed" && (
        <p className="mt-3 text-muted">Sign in, and this invite adds you to the group. A new email creates an account.</p>
      )}

      {step === "closed" ? (
        <div className="mt-10 space-y-4">
          <p className="text-sm text-accent" role="alert">{message}</p>
          <Link href="/" className="inline-block font-semibold text-accent">Back to Today</Link>
        </div>
      ) : step === "joining" ? (
        <p className="mt-10 font-serif text-lg text-muted">Joining the group…</p>
      ) : step === "email" ? (
        <div className="mt-10 space-y-4">
          <GoogleButton next={`/join/${code}`} />
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); sendCode(); }}>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium">Email address</span>
              <input className={inputClass} type="email" required autoFocus autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
            </label>
            <button className={primaryButton} disabled={busy}>{busy ? "Sending…" : "Email me a sign-in code"}</button>
          </form>
        </div>
      ) : (
        <form className="mt-10 space-y-4" onSubmit={(e) => { e.preventDefault(); verify(); }}>
          <p className="text-muted">
            We sent a code to <span className="font-medium text-ink">{email}</span>. Enter it here. The link in the email brings you back to this invite.
          </p>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Sign-in code</span>
            <input className={`${inputClass} text-center font-mono text-2xl tracking-[0.3em]`} required autoFocus inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,8}" maxLength={8} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} />
          </label>
          <button className={primaryButton} disabled={busy || otp.length < 6}>{busy ? "Checking…" : "Sign in and join"}</button>
        </form>
      )}
      {message && step !== "closed" && <p className="mt-4 text-sm text-accent" role="alert">{message}</p>}
      {step !== "closed" && (
        <p className="mt-8 text-sm text-muted">
          Already in? <Link href="/login" className="font-medium text-accent">Sign in</Link> and open the invite again.
        </p>
      )}
    </main>
  );
}
