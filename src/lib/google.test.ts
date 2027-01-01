import assert from "node:assert/strict";
import { test } from "node:test";
import { googleCallbackUrl, googleSignInMessage } from "./google";

// The approved plan: after Google sign-in, /join returns to its page. Anything else must not.

test("a Google sign-in returns only to an invite path", () => {
  const origin = "https://bible-reading-plan-steel.vercel.app";
  const code = "a1b2c3d4e5f60718293a4b5c6d7e8f90";
  assert.equal(
    googleCallbackUrl(origin, `/join/${code}`),
    `${origin}/auth/callback?next=%2Fjoin%2F${code}`,
  );
  assert.equal(googleCallbackUrl(origin, null), `${origin}/auth/callback`);
  assert.equal(googleCallbackUrl(origin, "/login"), `${origin}/auth/callback`);
  assert.equal(googleCallbackUrl(origin, "https://evil.example/join/" + code), `${origin}/auth/callback`);
});

test("a cancelled Google sign-in names the emailed code, not the provider text", () => {
  assert.equal(googleSignInMessage("?error=access_denied&error_description=raw", ""), "Google sign-in was cancelled. You can use the emailed code instead.");
  assert.equal(googleSignInMessage("", "#error=server_error&error_description=raw"), "Google sign-in did not finish. You can use the emailed code instead.");
  assert.equal(googleSignInMessage("", ""), null);
});
