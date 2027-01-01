import assert from "node:assert/strict";
import { test } from "node:test";
import { PROMPT_MAX_MS, PROMPT_MIN_MS, shouldPrompt, type PendingRead } from "./prompt";

// Approved on the reading-plan card: ask only from 20 seconds to 6 hours after a Logos tap, and only if unread.

const pending: PendingRead = { year: 2027, key: "06-14", passage: "Song of Songs 1–4", at: 1_000_000 };

test("the Finished prompt waits 20 seconds, lasts through 6 hours, and stays quiet once the day is read", () => {
  assert.equal(shouldPrompt(null, pending.at + PROMPT_MIN_MS, true), false);
  assert.equal(shouldPrompt(pending, pending.at + PROMPT_MIN_MS - 1, true), false);
  assert.equal(shouldPrompt(pending, pending.at + PROMPT_MIN_MS, true), true);
  assert.equal(shouldPrompt(pending, pending.at + PROMPT_MIN_MS, false), false);
  assert.equal(shouldPrompt(pending, pending.at + PROMPT_MAX_MS, true), true);
  assert.equal(shouldPrompt(pending, pending.at + PROMPT_MAX_MS + 1, true), false);
});
