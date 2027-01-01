import assert from "node:assert/strict";
import { test } from "node:test";
import { readersToRemind, reminderLookups, REMINDER_ID_CHUNK } from "./reminders";


// Approved on the reading-plan card: the reminder cron reads only each reader's row for their own today.

const now = new Date("2027-06-15T03:30:00Z");

test("lookups ask for each reader's own today, never a span of years", () => {
  const profiles = [
    { id: "ny-read", timezone: "America/New_York" },
    { id: "ny-due", timezone: "America/New_York" },
    { id: "utc-read", timezone: "UTC" },
    { id: "utc-due", timezone: "UTC" },
  ];
  const lookups = reminderLookups(profiles, now);
  assert.deepEqual(
    lookups.map((lookup) => ({ year: lookup.year, dayKey: lookup.dayKey, userIds: lookup.userIds })),
    [
      { year: 2027, dayKey: "06-14", userIds: ["ny-read", "ny-due"] },
      { year: 2027, dayKey: "06-15", userIds: ["utc-read", "utc-due"] },
    ],
  );
  for (const lookup of lookups) {
    assert.equal(Object.keys(lookup).length, 3);
    assert.ok(lookup.userIds.length <= REMINDER_ID_CHUNK);
  }
});

test("a row from another day does not count as today's reading", () => {
  const profiles = [
    { id: "ny-read", timezone: "America/New_York" },
    { id: "ny-due", timezone: "America/New_York" },
    { id: "utc-read", timezone: "UTC" },
    { id: "utc-due", timezone: "UTC" },
  ];
  // ny-due has June 15, which is someone else's today, not theirs.
  const readToday = new Set(["ny-read:2027:06-14", "utc-read:2027:06-15", "ny-due:2027:06-15"]);
  assert.deepEqual(
    readersToRemind(profiles, readToday, now).map((profile) => profile.id),
    ["ny-due", "utc-due"],
  );
});

test("a long member list is split so one response cannot drop rows", () => {
  const profiles = Array.from({ length: REMINDER_ID_CHUNK + 1 }, (_, i) => ({
    id: `reader-${i}`,
    timezone: "UTC",
  }));
  const lookups = reminderLookups(profiles, now);
  assert.equal(lookups.length, 2);
  assert.equal(lookups[0].userIds.length, REMINDER_ID_CHUNK);
  assert.equal(lookups[1].userIds.length, 1);
  assert.equal(lookups[0].dayKey, lookups[1].dayKey);
  assert.equal(new Set(lookups.flatMap((lookup) => lookup.userIds)).size, profiles.length);
});
