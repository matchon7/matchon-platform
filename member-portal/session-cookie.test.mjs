import test from 'node:test';
import assert from 'node:assert/strict';
import { sessionCookie, clearSessionCookie } from './session-cookie.mjs';
test('session cookie uses host-only secure attributes and absolute lifetime', () => {
  assert.equal(sessionCookie('a'.repeat(64)), '__Host-matchon_session=' + 'a'.repeat(64) + '; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=14400');
});
test('rejects invalid or injected token', () => {
  for (const token of [null, '', 'a'.repeat(64) + '; Domain=example.com', 'a'.repeat(64) + '\r\n']) {
    assert.throws(() => sessionCookie(token), TypeError);
  }
});
test('clear cookie matches original scope', () => {
  assert.equal(clearSessionCookie(), '__Host-matchon_session=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0');
});
