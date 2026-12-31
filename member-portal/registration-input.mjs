// Validate registration before persistence; never accept client-supplied roles.
export function validateRegistration(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Invalid registration');
  const { email, password, privacyConsent, marketingConsent = false } = input;
  if (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Invalid email');
  if (typeof password !== 'string' || [...password].length < 15 || Buffer.byteLength(password, 'utf8') > 1024) throw new Error('Invalid password');
  if (privacyConsent !== true || typeof marketingConsent !== 'boolean') throw new Error('Invalid consent');
  return { email: email.toLowerCase(), password, privacyConsent: true, marketingConsent, role: 'member', emailVerified: false };
}
