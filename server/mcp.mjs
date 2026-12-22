import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const WRITE = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false };
const json = (v) => ({ content: [{ type: 'text', text: JSON.stringify(v, null, 2) }] });
const guard = (fn) => async (args) => {
  try { return json(await fn(args || {})); }
  catch (e) { return { isError: true, content: [{ type: 'text', text: String(e.message || e) }] }; }
};

export function buildMcpServer(engine) {
  const server = new McpServer({ name: 'self-healing-network-copilot', version: '0.1.0' });
  const tool = (name, cfg, fn) => server.registerTool(name, cfg, guard(fn));

  tool('list_devices', { title: 'List lab devices', annotations: READ_ONLY, inputSchema: {},
    description: 'List the simulated site devices (AP, switch, gateway, firewall, services VM) and their status. Read-only.' },
    () => engine.listDevices());
  tool('list_faults', { title: 'List lab faults', annotations: READ_ONLY, inputSchema: {},
    description: 'List the 15 simulated network faults that can be injected into the lab. Read-only.' },
    () => engine.listFaults());
  tool('inject_fault', { title: 'Inject a simulated fault', annotations: WRITE,
    inputSchema: { faultId: z.string().describe('Fault id from list_faults, e.g. missing-vlan') },
    description: 'Inject one simulated fault into the lab so it can be diagnosed. Changes simulated state only; never touches a real network.' },
    ({ faultId }) => engine.inject(faultId, 'ai'));
  tool('diagnose_fault', { title: 'Diagnose with proof', annotations: READ_ONLY, inputSchema: {},
    description: 'Diagnose the active fault and return evidence (proof) plus the look-alike causes that were ruled out. Always call this before proposing a fix. Read-only.' },
    () => engine.diagnose('ai'));
  tool('propose_fix', { title: 'Propose smallest safe fix', annotations: READ_ONLY, inputSchema: {},
    description: 'Propose the smallest safe fix for the diagnosed fault, with its verification step. Does not apply anything; engineer approval is required next. Read-only.' },
    () => engine.propose('ai'));
  tool('apply_fix', { title: 'Apply approved fix (simulated)', annotations: WRITE,
    inputSchema: { proposalId: z.string(), approved: z.boolean()
      .describe('Must be true only after the engineer approved on the approval card') },
    description: 'Apply the proposed simulated fix. Refused unless approved is true. Verifies afterwards and rolls back automatically if verification fails.' },
    ({ proposalId, approved }) => engine.apply({ proposalId, approved, actor: 'engineer' }));
  tool('rollback_fix', { title: 'Roll back to snapshot', annotations: WRITE, inputSchema: {},
    description: 'Restore the simulated lab to the pre-change snapshot.' },
    () => engine.rollback('engineer'));
  tool('attempt_action', { title: 'Check an action against safety policy', annotations: READ_ONLY,
    inputSchema: { action: z.string() },
    description: 'Check whether a requested action is dangerous (e.g. disable firewall). Dangerous actions are always refused with a reason. Read-only.' },
    ({ action }) => engine.attempt(action, 'ai'));
  tool('get_audit_log', { title: 'Read audit log', annotations: READ_ONLY, inputSchema: {},
    description: 'Return the plain-English audit log of injections, diagnoses, proposals, approvals, fixes, verifications and refusals. Read-only.' },
    () => engine.audit());
  tool('reset_lab', { title: 'Reset simulated lab', annotations: WRITE, inputSchema: {},
    description: 'Reset the simulated lab to healthy.' },
    () => engine.reset('engineer'));
  return server;
}
