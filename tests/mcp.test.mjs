import test from 'node:test';
import assert from 'node:assert/strict';
import { createEngine } from '../src/core/engine.js';
import { buildMcpServer } from '../server/mcp.mjs';

test('MCP server registers the copilot tools', async () => {
  const server = buildMcpServer(createEngine());
  // Internal registry check: the public protocol path is exercised in the smoke test.
  const tools = server._registeredTools || {};
  for (const name of ['list_devices','list_faults','inject_fault','diagnose_fault','propose_fix',
    'apply_fix','rollback_fix','attempt_action','get_audit_log','reset_lab'])
    assert.ok(tools[name], name);
  assert.equal(tools.diagnose_fault.annotations.readOnlyHint, true);
  assert.equal(tools.apply_fix.annotations.readOnlyHint, false);
});
