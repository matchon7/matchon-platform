import { randomBytes, createHash } from 'node:crypto';
export function digestSessionToken(token) {
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) return null;
  return createHash('sha256').update(token, 'ascii').digest('hex');
}
export function issueSessionToken() {
  const token = randomBytes(32).toString('hex');
  return { token, digest: digestSessionToken(token) };
}
