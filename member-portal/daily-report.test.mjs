import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDailyReport } from './daily-report.mjs';
const sample = { date: '2027-01-02', registrations: 3, verified: 2, activeMembers: 10, backupStatus: 'not-run' };
test('reports aggregate values only', () => {
  const report = buildDailyReport({...sample, email: 'private@example.com', password: 'secret'});
  assert.match(report.text, /Registrations: 3/);
  assert.match(report.text, /Encrypted backup: not-run/);
  assert.doesNotMatch(JSON.stringify(report), /private@example.com|secret/);
});
test('rejects malformed dates, counts and status', () => {
  for (const patch of [{date:'2027-02-30'}, {date:'2027-01-02\nBcc: x'}, {registrations:-1}, {verified:1.5}, {activeMembers:Infinity}, {backupStatus:'unknown'}]) {
    assert.throws(() => buildDailyReport({...sample,...patch}));
  }
});
