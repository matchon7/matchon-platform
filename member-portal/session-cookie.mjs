// Server-side cookie serialization for HTTPS deployments only.
import { digestSessionToken } from './session-token.mjs';
import { ABSOLUTE_MS } from './session-policy.mjs';
const attributes = 'Path=/; Secure; HttpOnly; SameSite=Lax';
export function sessionCookie(token) {
  if (!digestSessionToken(token)) throw new TypeError('Invalid session token');
  return '__Host-matchon_session=' + token + '; ' + attributes + '; Max-Age=' + Math.floor(ABSOLUTE_MS / 1000);
}
export function clearSessionCookie() {
  return '__Host-matchon_session=; ' + attributes + '; Max-Age=0';
}
// Cookie deletion alone is not logout: revoke the server-side session first.
// State-changing routes also require server-side CSRF protection.
