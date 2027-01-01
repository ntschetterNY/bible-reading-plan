"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { googleSignInMessage, googleSignInUnfinished } from "@/lib/google";
import { joinPath, safeJoinPath } from "@/lib/join";
import { supabase } from "@/lib/supabase";

/** Landing page after Continue with Google. Returns to a pending invite, never to an arbitrary address. */
export default function GoogleCallbackPage() {
  const router = useRouter();
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    const next = safeJoinPath(new URLSearchParams(window.location.search).get("next")) ?? joinPath();
    const error = googleSignInMessage(window.location.search, window.location.hash);
    if (error) {
      window.history.replaceState(null, "", "/auth/callback");
      queueMicrotask(() => setFailed(error));
      return;
    }
    supabase().auth.getSession().then(({ data }) => {
      if (data.session) router.replace(next);
      else setFailed(googleSignInUnfinished);
    }).catch(() => setFailed(googleSignInUnfinished));
  }, [router]);

  return (
    <main className="grid min-h-screen place-items-center px-5 text-center">
      {failed ? (
        <div>
          <p className="font-serif text-2xl">{failed}</p>
          <Link href="/login" className="mt-4 inline-block font-semibold text-accent">
            Back to sign in
          </Link>
        </div>
      ) : (
        <p className="font-serif text-lg text-muted">Signing you in…</p>
      )}
    </main>
  );
}
