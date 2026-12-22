// Pure server-side session policy; persistence and atomic revocation are required in production.
export const IDLE_MS = 15 * 60 * 1000;
export const ABSOLUTE_MS = 4 * 60 * 60 * 1000;
export function isSessionActive(session, now = Date.now()) {
  if (!session || session.revokedAt !== null) return false;
  const { createdAt, lastSeenAt } = session;
  if (![createdAt, lastSeenAt, now].every(v => Number.isSafeInteger(v) && v >= 0)) return false;
  if (createdAt > lastSeenAt || lastSeenAt > now) return false;
  return now - createdAt < ABSOLUTE_MS && now - lastSeenAt < IDLE_MS;
}
