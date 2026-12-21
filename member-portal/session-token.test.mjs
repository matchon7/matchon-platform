import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { issueSessionToken, digestSessionToken } from './session-token.mjs';

test('issued token and digest have expected format', () => {
  const { token, digest } = issueSessionToken();
  assert.match(token, /^[a-f0-9]{64}$/);
  assert.match(digest, /^[a-f0-9]{64}$/);
  assert.equal(digest, createHash('sha256').update(token, 'ascii').digest('hex'));
  assert.notEqual(token, digest);
});
test('independent tokens are distinct', () => {
  const tokens = Array.from({ length: 32 }, () => issueSessionToken().token);
  assert.equal(new Set(tokens).size, tokens.length);
});
test('invalid tokens fail closed', () => {
  for (const token of [null, undefined, 42, {}, '', 'a'.repeat(63), 'a'.repeat(65), 'G'.repeat(64), 'a'.repeat(64) + '\n']) {
    assert.equal(digestSessionToken(token), null);
  }
});
test('digest is deterministic for a valid token', () => {
  const { token, digest } = issueSessionToken();
  assert.equal(digestSessionToken(token), digest);
});
