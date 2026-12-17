import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { encryptBackup, decryptBackup } from './backup-crypto.mjs';
const key = randomBytes(32);
const data = { members: [{ id: 'synthetic', name: '테스트' }] };
test('round trip', () => assert.deepEqual(decryptBackup(encryptBackup(data, key), key), data));
test('fresh nonce', () => assert.notEqual(encryptBackup(data, key).iv, encryptBackup(data, key).iv));
test('wrong key rejected', () => assert.throws(() => decryptBackup(encryptBackup(data, key), randomBytes(32))));
test('tampering rejected', () => {
  const envelope = encryptBackup(data, key);
  const bytes = Buffer.from(envelope.ciphertext, 'base64');
  bytes[0] ^= 1;
  assert.throws(() => decryptBackup({ ...envelope, ciphertext: bytes.toString('base64') }, key));
});
test('invalid key rejected', () => assert.throws(() => encryptBackup(data, Buffer.alloc(31))));
test('unknown version rejected', () => assert.throws(() => decryptBackup({ ...encryptBackup(data, key), version: 2 }, key)));
