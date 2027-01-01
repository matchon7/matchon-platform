import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateRegistration } from './registration-input.mjs';

const valid = { email: 'Member@example.com', password: 'long-test-password-123', privacyConsent: true };
test('normalizes email and ignores privilege escalation fields', () => {
  assert.deepEqual(validateRegistration({...valid, role: 'admin', emailVerified: true}), {
    email: 'member@example.com', password: valid.password, privacyConsent: true,
    marketingConsent: false, role: 'member', emailVerified: false
  });
});
test('rejects malformed registration and missing consent', () => {
  for (const input of [null, [], {}, {...valid, email: 'invalid'}, {...valid, password: 'short'}, {...valid, password: 'x'.repeat(1025)}, {...valid, privacyConsent: false}, {...valid, marketingConsent: 'true'}]) {
    assert.throws(() => validateRegistration(input));
  }
});
test('accepts explicit optional marketing consent', () => {
  assert.equal(validateRegistration({...valid, marketingConsent: true}).marketingConsent, true);
});
