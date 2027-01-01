import { localToday } from "./plan";

// Supabase returns at most 1,000 rows. Each lookup stays under that and asks
// only for this reader's own today, never a multi-year dump.
export const REMINDER_ID_CHUNK = 200;

export type ReminderLookup = {
  year: number;
  dayKey: string;
  userIds: string[];
};

/** One query per timezone-day, split so a long member list cannot hit the row cap. */
export function reminderLookups(
  profiles: { id: string; timezone: string }[],
  now = new Date(),
): ReminderLookup[] {
  const groups = new Map<string, ReminderLookup>();
  for (const profile of profiles) {
    const today = localToday(profile.timezone, now);
    const id = `${today.year}:${today.key}`;
    const group = groups.get(id) ?? { year: today.year, dayKey: today.key, userIds: [] };
    group.userIds.push(profile.id);
    groups.set(id, group);
  }
  const lookups: ReminderLookup[] = [];
  for (const group of groups.values()) {
    for (let i = 0; i < group.userIds.length; i += REMINDER_ID_CHUNK) {
      lookups.push({
        year: group.year,
        dayKey: group.dayKey,
        userIds: group.userIds.slice(i, i + REMINDER_ID_CHUNK),
      });
    }
  }
  return lookups;
}

/** Readers whose own today is not in the set of rows those lookups returned. */
export function readersToRemind<T extends { id: string; timezone: string }>(
  profiles: T[],
  readToday: ReadonlySet<string>,
  now = new Date(),
): T[] {
  return profiles.filter((profile) => {
    const today = localToday(profile.timezone, now);
    return !readToday.has(`${profile.id}:${today.year}:${today.key}`);
  });
}
