import test from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword, verifyPassword } from './password.mjs';
const password = 'a long test password only';
test('password round trip and rejection', async () => {
  const hash = await hashPassword(password);
  assert.match(hash, /^scrypt-v1:[a-f0-9]{32}:[a-f0-9]{64}$/);
  assert.equal(await verifyPassword(password, hash), true);
  assert.equal(await verifyPassword(password + '!', hash), false);
  assert.notEqual(await hashPassword(password), hash);
});
test('invalid input fails closed', async () => {
  await assert.rejects(hashPassword('short'));
  await assert.rejects(hashPassword('a'.repeat(1025)));
  await assert.rejects(hashPassword(null));
  assert.equal(await verifyPassword(password, 'invalid'), false);
  assert.equal(await verifyPassword(null, 'invalid'), false);
});
