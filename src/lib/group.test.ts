import assert from "node:assert/strict";
import { test } from "node:test";
import { daysSoFar, groupPace, paceLabel } from "./group";
import { PLAN } from "./plan";

// Approved plan: group pace is check-offs so far / (readers × days so far),
// and each reader is on pace, behind, or ahead. June 14 is day 165.

test("June 14 pace matches the printed calendar, including a reader ahead of it", () => {
  assert.equal(daysSoFar("06-14"), 165);
  assert.equal(PLAN[164].key, "06-14");
  assert.equal(PLAN[164].passage.includes("Song of Songs"), true);

  // Five readers. Counts are the lengths of these day-key lists, not a call into groupPace.
  const read = {
    Sarah: 164,
    Grace: 162,
    Nathan: 156,
    David: 144,
    Mark: 121,
  };
  const readers = Object.keys(read).length;
  const checkoffs = Object.values(read).reduce((sum, n) => sum + n, 0);
  assert.equal(checkoffs, 747);
  assert.equal(readers * 165, 825);
  assert.equal(groupPace(checkoffs, readers, 165), 91);

  assert.equal(paceLabel(read.Sarah, "06-14"), "1 behind");
  assert.equal(paceLabel(read.Grace, "06-14"), "3 behind");
  assert.equal(paceLabel(read.Nathan, "06-14"), "9 behind");
  assert.equal(paceLabel(165, "06-14"), "on pace");
  assert.equal(paceLabel(166, "06-14"), "1 ahead");
  assert.equal(paceLabel(170, "06-14"), "5 ahead");
});

test("a year that has not started, or a group with no readers, does not divide by zero", () => {
  assert.equal(groupPace(0, 0, 165), 0);
  assert.equal(groupPace(3, 2, 0), 0);
  assert.equal(daysSoFar("01-01"), 1);
  assert.equal(paceLabel(0, "01-01"), "1 behind");
  assert.equal(paceLabel(1, "01-01"), "on pace");
  assert.equal(paceLabel(2, "01-01"), "1 ahead");
});
