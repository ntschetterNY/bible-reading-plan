import assert from "node:assert/strict";
import { test } from "node:test";
import { daysSoFar, groupPace, paceLabel } from "./group";
import { PLAN } from "./plan";

// Approved plan: group pace is check-offs so far / (readers × days so far),
// and each reader is on pace, behind, or ahead. June 14 is day 165.

function taken(count: number) {
  return PLAN.slice(0, count).map((day) => day.key);
}

test("June 14 pace matches the printed calendar, including a reader ahead of it", () => {
  assert.equal(daysSoFar("06-14"), 165);
  assert.equal(PLAN[164].key, "06-14");
  assert.equal(PLAN[164].passage.includes("Song of Songs"), true);

  const sarah = taken(164);
  const grace = taken(162);
  const nathan = taken(156);
  const david = taken(144);
  const mark = taken(121);
  const ahead = taken(165).concat("12-31");
  const readers = [sarah, grace, nathan, david, mark];
  const checkoffs = readers.reduce((sum, keys) => sum + keys.length, 0);

  assert.equal(groupPace(checkoffs, readers.length, daysSoFar("06-14")), 91);
  assert.equal(paceLabel(sarah.length, "06-14"), "1 behind");
  assert.equal(paceLabel(grace.length, "06-14"), "3 behind");
  assert.equal(paceLabel(nathan.length, "06-14"), "9 behind");
  assert.equal(paceLabel(taken(165).length, "06-14"), "on pace");
  assert.equal(paceLabel(ahead.length, "06-14"), "1 ahead");
  assert.equal(paceLabel(taken(165).concat(["12-30", "12-29", "12-28", "12-27", "12-26"]).length, "06-14"), "5 ahead");
});

test("a year that has not started, or a group with no readers, does not divide by zero", () => {
  assert.equal(groupPace(0, 0, 165), 0);
  assert.equal(groupPace(3, 2, 0), 0);
  assert.equal(daysSoFar("01-01"), 1);
  assert.equal(paceLabel(0, "01-01"), "1 behind");
  assert.equal(paceLabel(1, "01-01"), "on pace");
  assert.equal(paceLabel(2, "01-01"), "1 ahead");
});
