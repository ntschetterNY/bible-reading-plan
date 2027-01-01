import assert from "node:assert/strict";
import { test } from "node:test";
import { logosUrl, passageSegments, PLAN, PLAN_BY_KEY } from "./plan";

// Approved on the reading-plan card: split each day, and build one Logos link per segment.

test("every day splits, and the seven mixed days are the only ones with more than one passage", () => {
  assert.equal(PLAN.length, 365);
  for (const day of PLAN) assert.ok(day.segments.length >= 1, day.key);
  const mixed = PLAN.filter((day) => day.segments.length > 1).map((day) => `${day.monthName.slice(0, 3)} ${day.day}`);
  assert.deepEqual(mixed, ["Jun 27", "Jun 28", "Aug 5", "Oct 4", "Nov 30", "Dec 15", "Dec 24"]);
  assert.equal(PLAN_BY_KEY.get("12-24")!.segments.length, 3);
  assert.ok(PLAN.filter((day) => day.segments.length > 1 && day.key !== "12-24").every((day) => day.segments.length === 2));
});

test("Logos links use the short book names, with colons written as periods", () => {
  const kings = PLAN.find((day) => day.passage.includes("2 Kings 14:21"));
  assert.ok(kings);
  assert.equal(kings.segments[0].ref, "2Ki14.21-25");
  assert.equal(logosUrl(kings.segments[0].ref, "esv"), "https://ref.ly/logosres/esv?ref=BibleESV.2Ki14.21-25");
  assert.equal(logosUrl("Ge1-2", "NIV"), "https://ref.ly/logosres/niv?ref=BibleNIV.Ge1-2");

  const books = new Set(PLAN.flatMap((day) => day.segments.map((segment) => segment.ref.match(/^\d?[A-Za-z]+/)![0])));
  for (const name of ["Ge", "1Sa", "So", "Joe", "Php", "Tt", "Jud"]) assert.ok(books.has(name), name);

  const john = PLAN_BY_KEY.get("12-24")!;
  assert.deepEqual(john.segments.map((segment) => segment.ref), ["2Jn", "3Jn", "Jud"]);
  assert.equal(PLAN.find((day) => day.passage.startsWith("Acts 20:3"))!.segments[0].ref, "Ac20.3-22.30");

  for (const day of PLAN) {
    for (const segment of day.segments) {
      assert.equal(segment.ref.includes(":"), false, segment.ref);
      assert.equal(segment.ref.includes(" "), false, segment.ref);
    }
  }
});

test("a passage query splits on semicolons and keeps a chapter range in one segment", () => {
  assert.deepEqual(passageSegments("2 Kings 11:1-14:20").map((segment) => segment.ref), ["2Ki11.1-14.20"]);
  assert.deepEqual(passageSegments("Obadiah; Jeremiah 1-2").map((segment) => segment.label), ["Obadiah", "Jeremiah 1–2"]);
});
