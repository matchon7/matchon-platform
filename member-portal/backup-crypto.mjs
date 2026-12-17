import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
const aad = Buffer.from('matchon-member-backup:v1');
function checkKey(key) {
  if (!Buffer.isBuffer(key) || key.length !== 32) throw new Error('Expected 32-byte backup key');
}
export function encryptBackup(data, key) {
  checkKey(key);
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(aad);
  const ciphertext = Buffer.concat([cipher.update(Buffer.from(JSON.stringify(data), 'utf8')), cipher.final()]);
  return { version: 1, iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64'), ciphertext: ciphertext.toString('base64') };
}
export function decryptBackup(envelope, key) {
  checkKey(key);
  if (envelope.version !== 1) throw new Error('Unsupported backup version');
  const iv = Buffer.from(envelope.iv, 'base64');
  const tag = Buffer.from(envelope.tag, 'base64');
  if (iv.length !== 12 || tag.length !== 16) throw new Error('Invalid backup envelope');
  const decipher = createDecipheriv('aes-256-gcm', key, iv, { authTagLength: 16 });
  decipher.setAAD(aad);
  decipher.setAuthTag(tag);
  return JSON.parse(Buffer.concat([decipher.update(Buffer.from(envelope.ciphertext, 'base64')), decipher.final()]).toString('utf8'));
}
