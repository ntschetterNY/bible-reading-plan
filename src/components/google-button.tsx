"use client";

import { useEffect, useState } from "react";
import { googleCallbackUrl } from "@/lib/google";
import { joinPath } from "@/lib/join";
import { supabase } from "@/lib/supabase";

/** Starts Google sign-in. An invite path returns there; anything else does not. */
export function GoogleButton() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    function onPageShow(event: PageTransitionEvent) {
      if (event.persisted) setBusy(false);
    }
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  async function start() {
    setBusy(true);
    setMessage(null);
    const pending = joinPath();
    try {
      const { error } = await supabase().auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: googleCallbackUrl(window.location.origin, pending),
          // The reading account is the email they pick, so do not reuse a different Google session silently.
          queryParams: { prompt: "select_account" },
        },
      });
      if (error) throw error;
    } catch {
      setMessage("Google sign-in didn't start. Use the emailed code, or try again.");
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <button
        type="button"
        className="flex w-full items-center justify-center gap-3 rounded-xl border border-line bg-card px-4 py-3 font-semibold disabled:opacity-50"
        disabled={busy}
        onClick={start}
      >
        <GoogleMark />
        {busy ? "Opening Google…" : "Continue with Google"}
      </button>
      {message && <p className="text-sm text-accent" role="alert">{message}</p>}
      <p className="text-center text-sm text-muted">or</p>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden>
      <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z" />
      <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.02-3.7H.96v2.33A9 9 0 0 0 9 18z" />
      <path fill="#FBBC05" d="M3.98 10.72A5.4 5.4 0 0 1 3.7 9c0-.6.1-1.18.28-1.72V4.95H.96A9 9 0 0 0 0 9c0 1.45.35 2.82.96 4.05l3.02-2.33z" />
      <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.59C13.46.89 11.43 0 9 0A9 9 0 0 0 .96 4.95l3.02 2.33C4.68 5.16 6.66 3.58 9 3.58z" />
    </svg>
  );
}
