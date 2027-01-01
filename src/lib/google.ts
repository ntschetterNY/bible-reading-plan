import { safeJoinPath } from "./join";

/** Where Google sign-in returns. Only an invite path may ride along. */
export function googleCallbackUrl(origin: string, next: string | null) {
  const url = new URL("/auth/callback", origin);
  const safe = safeJoinPath(next);
  if (safe) url.searchParams.set("next", safe);
  return url.toString();
}

export const googleSignInUnfinished = "Google sign-in did not finish. You can use the emailed code instead.";

/** A Google failure the page can show. Raw provider text is not shown. */
export function googleSignInMessage(search: string, hash: string) {
  const query = new URLSearchParams(search);
  const fragment = new URLSearchParams(hash.replace(/^#/, ""));
  const code = fragment.get("error") || query.get("error");
  if (!code) return null;
  if (code === "access_denied") return "Google sign-in was cancelled. You can use the emailed code instead.";
  return googleSignInUnfinished;
}
