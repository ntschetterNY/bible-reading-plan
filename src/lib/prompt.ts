export const PROMPT_MIN_MS = 20_000;
export const PROMPT_MAX_MS = 6 * 60 * 60 * 1000;

export type PendingRead = {
  year: number;
  key: string;
  passage: string;
  at: number;
};

/**
 * Show the Finished? sheet only after the reader has left and come back,
 * and only while the day is still unread. A return inside 20 seconds is
 * too soon; after 6 hours the tap is stale.
 */
export function shouldPrompt(pending: PendingRead | null, now: number, unread: boolean) {
  if (!pending || !unread) return false;
  const elapsed = now - pending.at;
  return elapsed >= PROMPT_MIN_MS && elapsed <= PROMPT_MAX_MS;
}
