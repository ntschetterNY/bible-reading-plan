const PENDING_JOIN = "brp-join";

export function rememberJoin(code: string) {
  sessionStorage.setItem(PENDING_JOIN, code);
}

export function pendingJoin() {
  return sessionStorage.getItem(PENDING_JOIN);
}

export function clearJoin() {
  sessionStorage.removeItem(PENDING_JOIN);
}

const JOIN_PATH = /^\/join\/[0-9a-f]{32}$/;

/** After sign-in, finish a pending invite instead of opening Today. */
export function joinPath() {
  const code = pendingJoin();
  return code ? `/join/${code}` : "/";
}

/** Only an invite path may ride along on a sign-in link. */
export function safeJoinPath(value: string | null) {
  return value && JOIN_PATH.test(value) ? value : null;
}
