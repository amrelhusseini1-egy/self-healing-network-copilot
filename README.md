# Self-Healing Network Copilot

**Approval-gated AI network troubleshooting, built with [TensorPass AI Connect](https://tensorpass.app/docs) and MCP tools.**

A visitor asks the copilot why guest Wi-Fi is broken. The AI — running on the
visitor's own ChatGPT / Claude / Gemini account through AI Connect — calls this
site's MCP tools, gathers **proof**, rules out the look-alike causes, proposes
the **smallest safe fix**, and then stops: nothing is applied until the engineer
approves on AI Connect's approval card. After applying, it **verifies** the
service and **rolls back** automatically if verification fails. Dangerous
requests ("disable the firewall") are refused with a reason.

> Simulated lab only. Every device, address, and fault in this repo is fictional
> demo data. No real network, device, or credential is ever touched.

![Architecture](docs/architecture.svg)

## Why this example

Most AI-chat demos answer questions. This one demonstrates the harder pattern:
an AI that can *act* on infrastructure-shaped tools, safely.

| Safety property | How it is enforced |
| --- | --- |
| Proof before fix | `propose_fix` refuses until `diagnose_fault` returned evidence + ruled-out causes |
| Engineer approval | AI Connect `approval: { mode: 'ask', rules: [{ tool: 'apply_fix', effect: 'ask' }, …] }`, and the server also refuses `approved !== true` |
| Smallest safe change | Each fault's fix touches one port / service / setting, stated in the proposal |
| Verify, then trust | Every fix carries a service-level verification step |
| Rollback | A pre-change snapshot is taken; failed verification restores it automatically |
| Dangerous actions refused | `attempt_action` policy-checks requests; firewall-disable, factory reset, auth bypass, etc. always refuse |
| Audit | Plain-English log of inject → diagnose → propose → approve → fix → verify / rollback |
| Read-only by annotation | Diagnosis tools carry `readOnlyHint: true`; write tools do not |

## The 15 lab faults

Missing VLAN · crowded AP channel/power · DHCP stopped · hung AP · pending
device authorisation · rogue DHCP · wrong DNS option · RADIUS relay timeout ·
VPN Phase 2 selector mismatch · multicast overload · NTP drift · rogue AP /
evil twin · STP loop · DHCP pool exhausted by expired leases · WAN failover.
Each has evidence, ruled-out look-alikes, a smallest-safe fix, and a
verification step — see `src/core/faults.js`.

## Run it

Requirements: Node 20+.

```bash
npm install
npm run dev        # web http://127.0.0.1:5173 · MCP http://127.0.0.1:8787/api/mcp
```

**Demo mode (no key, no wallet):** the full workflow — inject, diagnose,
approve, verify, rollback, dangerous-action refusal, audit log — works
immediately in the page. This is deliberate, so reviewers can run everything
without an account.

**AI Connect mode:** create a public site key (it starts with `tpk_` and is
safe in page code), then restart:

```bash
npx @tensorpass/aiconnect site-key your-domain.example
cp .env.example .env.local   # set VITE_TENSORPASS_SITE_KEY=tpk_…
npm run dev
```

The chat panel then runs on each visitor's own AI account, calling the MCP
tools at `/api/mcp`, with approval cards on every state-changing tool.

Production:

```bash
npm run build
npm start          # serves dist/ + /api/mcp on PORT (default 8787)
```

## MCP tools

| Tool | Read-only | Purpose |
| --- | --- | --- |
| `list_devices` | ✅ | Simulated AP/SW/GW/FW/VM and status |
| `list_faults` | ✅ | The 15 injectable faults |
| `inject_fault` | approval | Inject one simulated fault |
| `diagnose_fault` | ✅ | Evidence (proof) + ruled-out causes |
| `propose_fix` | ✅ | Smallest safe fix + verification; applies nothing |
| `apply_fix` | approval | Apply after engineer approval; verify; auto-rollback |
| `rollback_fix` | approval | Restore pre-change snapshot |
| `attempt_action` | ✅ | Safety-policy check; dangerous actions refused |
| `get_audit_log` | ✅ | Plain-English audit trail |
| `reset_lab` | approval | Back to healthy |

The server is stateless Streamable HTTP (`sessionIdGenerator: undefined`),
rate-limited per IP, and validates inputs with zod. Try it with any MCP client
pointed at `http://127.0.0.1:8787/api/mcp`.

## Architecture

```
Visitor ── AI Connect (visitor's own AI account) ── approval card ──┐
                                                                    │ tool calls
Browser UI (React) ── demo mode (same engine, in-page)              ▼
                                              MCP server (/api/mcp, Streamable HTTP)
                                                                    │
                                              Simulated lab engine (15 faults,
                                              proof, approval, verify, rollback, audit)
```

One engine (`src/core/`) powers the in-page demo, the MCP tools, and the
tests, so what reviewers click is exactly what the AI calls.

## Tests

```bash
npm test           # all 15 faults end-to-end, approval refusal, rollback, dangerous refusal, MCP registry
npm run build      # production bundle
```

## Roadmap

- Per-visitor lab sessions (today the MCP lab state is shared per server process)
- Read-only vendor adapter example (e.g. Meraki Dashboard API, GET-only) behind the same tools
- Approval `verify` factor for high-risk fixes (VPN, STP, WAN)
- Screenshots/GIF of the approval-card flow once a site key is configured

## Licence

All rights reserved — published for evaluation and demonstration only. See [LICENSE](LICENSE). AI Connect is a TensorPass product; this is an
independent example built on its public SDK and docs.
