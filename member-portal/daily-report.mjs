// Aggregate-only report; no member identifiers, credentials or backup keys.
export function buildDailyReport({ date, registrations, verified, activeMembers, backupStatus }) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Invalid date');
  const parsed = new Date(date + 'T00:00:00Z');
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) throw new Error('Invalid date');
  if (![registrations, verified, activeMembers].every(n => Number.isSafeInteger(n) && n >= 0)) throw new Error('Invalid counts');
  if (!['success', 'failed', 'not-run'].includes(backupStatus)) throw new Error('Invalid backup status');
  return { subject: 'MATCHON member report ' + date, text: [
    'Date: ' + date, 'Registrations: ' + registrations, 'Email verifications: ' + verified,
    'Active members: ' + activeMembers, 'Encrypted backup: ' + backupStatus
  ].join('\n') };
}
