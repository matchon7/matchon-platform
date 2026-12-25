import test from 'node:test';
import assert from 'node:assert/strict';
import { canAccess } from './access-policy.mjs';
const member = { id: 'm1', status: 'active', emailVerified: true, role: 'member' };
test('member access and ownership', () => {
  assert.equal(canAccess(member, 'member-resources'), true);
  assert.equal(canAccess(member, 'own-profile', 'm1'), true);
  assert.equal(canAccess(member, 'own-consultations', 'm2'), false);
  assert.equal(canAccess(member, 'admin-members'), false);
});
test('admin access and partner isolation', () => {
  assert.equal(canAccess({...member, role:'admin'}, 'admin-members'), true);
  assert.equal(canAccess({...member, role:'partner'}, 'admin-members'), false);
});
test('fail closed', () => {
  for (const p of [null, {...member, status:'suspended'}, {...member, emailVerified:false}, {...member, role:'unknown'}, {...member, id:''}]) {
    assert.equal(canAccess(p, 'member-resources'), false);
  }
  assert.equal(canAccess(member, 'unknown'), false);
});
