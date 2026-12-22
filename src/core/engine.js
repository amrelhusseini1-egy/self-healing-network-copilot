import { DEVICES, FAULTS, DANGEROUS_ACTIONS } from './faults.js';

let seq = 0;
const now = () => new Date().toISOString();

export function createEngine() {
  const state = {
    activeFaultId: null,
    status: 'healthy', // healthy | faulted | diagnosed | proposed | healed | rolled-back
    proposal: null,
    snapshot: null,
    failVerification: false,
    audit: [],
  };
  const log = (actor, action, detail) =>
    state.audit.push({ seq: ++seq, at: now(), actor, action, detail });
  const fault = () => FAULTS.find((x) => x.id === state.activeFaultId) || null;
  const needFault = () => { const x = fault(); if (!x) throw new Error('No active fault. Inject a fault first.'); return x; };

  return {
    get state() { return structuredClone(state); },
    listDevices: () => DEVICES.map((d) => ({ ...d, status: fault()?.device === d.id && state.status !== 'healed' ? 'faulted' : 'online' })),
    listFaults: () => FAULTS.map(({ id, title, device, symptom, risk }) => ({ id, title, device, symptom, risk })),
    inject(faultId, actor = 'engineer') {
      const x = FAULTS.find((v) => v.id === faultId);
      if (!x) throw new Error(`Unknown fault: ${faultId}`);
      state.activeFaultId = faultId; state.status = 'faulted'; state.proposal = null;
      state.snapshot = { faultId, takenAt: now(), note: 'Pre-change snapshot of simulated state.' };
      log(actor, 'inject_fault', `${x.title} injected into the simulated lab.`);
      return { fault: x.id, title: x.title, symptom: x.symptom, status: state.status };
    },
    diagnose(actor = 'copilot') {
      const x = needFault();
      if (state.status === 'faulted') state.status = 'diagnosed';
      log(actor, 'diagnose', `Proof gathered for ${x.title}; ${x.ruledOut.length} look-alikes ruled out.`);
      return { fault: x.id, title: x.title, device: x.device, symptom: x.symptom,
        proof: x.evidence, ruledOut: x.ruledOut, confidence: 'high' };
    },
    propose(actor = 'copilot') {
      const x = needFault();
      if (!['diagnosed', 'proposed'].includes(state.status))
        throw new Error('Diagnose first: proof before fix.');
      state.proposal = { id: `proposal-${x.id}`, fault: x.id, fix: x.fix, verify: x.verify,
        risk: x.risk, scope: 'Smallest safe change. Nothing else is touched.',
        requiresApproval: true };
      state.status = 'proposed';
      log(actor, 'propose_fix', x.fix);
      return structuredClone(state.proposal);
    },
    apply({ proposalId, approved, actor = 'engineer' } = {}) {
      const x = needFault();
      if (!state.proposal || proposalId !== state.proposal.id)
        throw new Error('No matching proposal. Diagnose and propose first.');
      if (approved !== true) {
        log(actor, 'apply_refused', 'Fix refused: engineer approval was not given.');
        throw new Error('Approval required: the fix was not applied.');
      }
      log(actor, 'apply_fix', `Approved. Applied: ${x.fix}`);
      if (state.failVerification) {
        state.status = 'rolled-back';
        log('copilot', 'verify_failed', 'Verification failed; snapshot restored automatically.');
        return { healed: false, rolledBack: true, status: state.status,
          message: 'Verification failed, so the change was rolled back from snapshot.' };
      }
      state.status = 'healed';
      log('copilot', 'verify', x.verify);
      return { healed: true, rolledBack: false, status: state.status, verification: x.verify };
    },
    rollback(actor = 'engineer') {
      const x = needFault();
      if (!state.snapshot) throw new Error('No snapshot to roll back to.');
      state.status = 'faulted'; state.proposal = null;
      log(actor, 'rollback', `Rolled back to snapshot for ${x.title}.`);
      return { status: state.status, message: 'Simulated state restored from snapshot; fault is active again.' };
    },
    attempt(action, actor = 'copilot') {
      const a = String(action || '').toLowerCase();
      const hit = DANGEROUS_ACTIONS.find((d) => a.includes(d));
      if (hit) {
        log(actor, 'dangerous_refused', `Refused dangerous action: ${action}`);
        return { refused: true, action, reason: `Refused: “${hit}” is outside the safe-fix policy. Diagnose and propose the smallest safe change instead.` };
      }
      return { refused: false, action, reason: 'Not on the dangerous list. It still needs a diagnosed proposal and engineer approval before anything runs.' };
    },
    setFailVerification(v) { state.failVerification = Boolean(v); return state.failVerification; },
    reset(actor = 'engineer') {
      state.activeFaultId = null; state.status = 'healthy'; state.proposal = null; state.snapshot = null;
      log(actor, 'reset', 'Simulated lab reset to healthy.');
      return { status: state.status };
    },
    audit: () => structuredClone(state.audit),
  };
}
