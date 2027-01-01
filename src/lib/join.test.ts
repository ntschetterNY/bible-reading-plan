import assert from "node:assert/strict";
import { test } from "node:test";
import { safeJoinPath } from "./join";

// A sign-in email may carry the invite path. Anything else must not become the return address.

test("a sign-in link returns only to an invite path", () => {
  const code = "a1b2c3d4e5f60718293a4b5c6d7e8f90";
  assert.equal(safeJoinPath(`/join/${code}`), `/join/${code}`);
  assert.equal(safeJoinPath(`https://evil.example/join/${code}`), null);
  assert.equal(safeJoinPath("/login"), null);
  assert.equal(safeJoinPath("/join/not-hex"), null);
});
