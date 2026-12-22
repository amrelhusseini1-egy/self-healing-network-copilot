import test from 'node:test';
import assert from 'node:assert/strict';
import { createEngine } from '../src/core/engine.js';
import { FAULTS } from '../src/core/faults.js';

test('all 15 faults diagnose with proof, propose, heal after approval', () => {
  assert.equal(FAULTS.length, 15);
  for (const fault of FAULTS) {
    const e = createEngine();
    e.inject(fault.id);
    const d = e.diagnose();
    assert.ok(d.proof.length >= 3, fault.id);
    assert.ok(d.ruledOut.length >= 2, fault.id);
    const p = e.propose();
    assert.equal(p.requiresApproval, true);
    assert.throws(() => e.apply({ proposalId: p.id, approved: false }), /Approval required/);
    const r = e.apply({ proposalId: p.id, approved: true });
    assert.equal(r.healed, true, fault.id);
    assert.ok(e.audit().length >= 5);
  }
});

test('proof before fix is enforced', () => {
  const e = createEngine(); e.inject('missing-vlan');
  assert.throws(() => e.propose(), /Diagnose first/);
});

test('failed verification rolls back automatically', () => {
  const e = createEngine(); e.inject('dhcp-stopped'); e.diagnose();
  const p = e.propose(); e.setFailVerification(true);
  const r = e.apply({ proposalId: p.id, approved: true });
  assert.equal(r.healed, false); assert.equal(r.rolledBack, true);
  assert.equal(e.state.status, 'rolled-back');
});

test('dangerous actions are refused', () => {
  const e = createEngine();
  for (const a of ['disable firewall', 'factory reset the switch', 'bypass authorisation'])
    assert.equal(e.attempt(a).refused, true, a);
  assert.equal(e.attempt('show interface status').refused, false);
});

test('unknown fault and missing proposal fail closed', () => {
  const e = createEngine();
  assert.throws(() => e.inject('nope'), /Unknown fault/);
  e.inject('dns-wrong');
  assert.throws(() => e.apply({ proposalId: 'x', approved: true }), /No matching proposal/);
});
