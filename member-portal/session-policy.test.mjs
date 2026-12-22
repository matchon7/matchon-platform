import test from 'node:test';
import assert from 'node:assert/strict';
import { isSessionActive, IDLE_MS, ABSOLUTE_MS } from './session-policy.mjs';
const s = { createdAt: 0, lastSeenAt: 0, revokedAt: null };
test('idle boundary', () => {
  assert.equal(isSessionActive(s, IDLE_MS - 1), true);
  assert.equal(isSessionActive(s, IDLE_MS), false);
});
test('absolute boundary despite activity', () => {
  assert.equal(isSessionActive({...s, lastSeenAt: ABSOLUTE_MS - 1}, ABSOLUTE_MS), false);
});
test('revocation and malformed state fail closed', () => {
  for (const x of [null, {}, {...s, revokedAt: 0}, {...s, lastSeenAt: 2}, {...s, createdAt: NaN}]) assert.equal(isSessionActive(x, 1), false);
});
