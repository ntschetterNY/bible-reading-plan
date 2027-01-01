import { planPosition } from "./plan";

/** Plan days elapsed through today, including today. Feb 29 is not a plan day. */
export function daysSoFar(todayKey: string) {
  return planPosition(todayKey).index + 1;
}

/**
 * Days behind the calendar. Negative means ahead.
 * On pace is zero: check-offs so far equal days so far.
 */
export function paceDelta(completed: number, todayKey: string) {
  return daysSoFar(todayKey) - completed;
}

export function paceLabel(completed: number, todayKey: string) {
  const delta = paceDelta(completed, todayKey);
  if (delta === 0) return "on pace";
  if (delta > 0) return `${delta} behind`;
  return `${-delta} ahead`;
}

/** Check-offs so far / (readers × days so far), rounded. Zero readers is 0%, not a divide by zero. */
export function groupPace(checkoffs: number, readers: number, elapsed: number) {
  if (readers <= 0 || elapsed <= 0) return 0;
  return Math.round((checkoffs / (readers * elapsed)) * 100);
}

export function initial(name: string) {
  const letter = name.trim().charAt(0);
  return letter ? letter.toUpperCase() : "?";
}
