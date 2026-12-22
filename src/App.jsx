import { lazy, Suspense, useRef, useState } from 'react';
const AiPanel = lazy(() => import('./AiPanel.jsx'));
import { createEngine } from './core/engine.js';
import { FAULTS } from './core/faults.js';

const SITE_KEY = import.meta.env.VITE_TENSORPASS_SITE_KEY;
const SYSTEM = `You are a network operations copilot for a SIMULATED lab site.
Rules: always call diagnose_fault and show the proof before proposing a fix.
Propose the smallest safe change only. Never apply a fix without engineer approval.
Dangerous actions (disable firewall, factory reset, bypass authorisation) must be refused via attempt_action.
Explain in plain English. This lab never touches a real network.`;
const APPROVAL = { mode: 'ask', rules: [
  { tool: 'apply_fix', effect: 'ask' },
  { tool: 'inject_fault', effect: 'ask' },
  { tool: 'rollback_fix', effect: 'ask' },
  { tool: 'reset_lab', effect: 'ask' },
]};

export default function App() {
  const engineRef = useRef(createEngine());
  const engine = engineRef.current;
  const [, force] = useState(0);
  const [selected, setSelected] = useState('missing-vlan');
  const [diagnosis, setDiagnosis] = useState(null);
  const [proposal, setProposal] = useState(null);
  const [result, setResult] = useState(null);
  const [failVerify, setFailVerify] = useState(false);
  const [danger, setDanger] = useState('');
  const [dangerResult, setDangerResult] = useState(null);
  const st = engine.state;
  const refresh = () => force((n) => n + 1);
  const run = (fn) => { try { return fn(); } catch (e) { setResult({ error: e.message }); } finally { refresh(); } };

  const demo = (
    <main>
      <header>
        <p className="eyebrow">TensorPass AI Connect · MCP tools · approval-gated actions</p>
        <h1>Self-Healing Network Copilot</h1>
        <p className="lede">Monitor → find the issue → troubleshoot with proof → engineer approves the
        smallest safe fix → verify → roll back if verification fails. Simulated lab only:
        no real network, device, or credential is ever touched.</p>
        <div className="badges">
          <span>15 lab faults</span><span>Proof before fix</span><span>Approval required</span>
          <span>Dangerous actions refused</span><span>{SITE_KEY ? 'AI Connect: site key set' : 'Demo mode: no site key needed'}</span>
        </div>
      </header>

      <section className="grid">
        <div className="card">
          <h2>1 · Site</h2>
          <div className="topology" aria-label="Simulated topology">
            {engine.listDevices().map((d) => (
              <div key={d.id} className={`device ${d.status}`}>
                <strong>{d.id}</strong><small>{d.role}</small><em>{d.status}</em>
              </div>))}
          </div>
          <p className="status">Status: <strong>{st.status}</strong>{st.activeFaultId ? ` · ${st.activeFaultId}` : ''}</p>
        </div>

        <div className="card">
          <h2>2 · Inject a fault</h2>
          <label>Fault
            <select value={selected} onChange={(e) => setSelected(e.target.value)}>
              {FAULTS.map((x) => <option key={x.id} value={x.id}>{x.title} ({x.device})</option>)}
            </select>
          </label>
          <p className="symptom">{FAULTS.find((x) => x.id === selected)?.symptom}</p>
          <div className="row">
            <button onClick={() => run(() => { engine.inject(selected); setDiagnosis(null); setProposal(null); setResult(null); })}>Inject fault</button>
            <button className="ghost" onClick={() => run(() => { engine.reset(); setDiagnosis(null); setProposal(null); setResult(null); })}>Reset lab</button>
          </div>
          <label className="check"><input type="checkbox" checked={failVerify}
            onChange={(e) => { setFailVerify(e.target.checked); engine.setFailVerification(e.target.checked); }} />
            Make verification fail (shows automatic rollback)</label>
        </div>

        <div className="card">
          <h2>3 · Diagnose — proof first</h2>
          <button disabled={!st.activeFaultId} onClick={() => run(() => setDiagnosis(engine.diagnose()))}>Diagnose</button>
          {diagnosis && <>
            <h3>{diagnosis.title}</h3><p>{diagnosis.symptom}</p>
            <h4>Proof</h4><ul>{diagnosis.proof.map((p) => <li key={p}>{p}</li>)}</ul>
            <h4>Ruled out</h4><ul>{diagnosis.ruledOut.map((p) => <li key={p}>{p}</li>)}</ul>
          </>}
        </div>

        <div className="card">
          <h2>4 · Approve the smallest safe fix</h2>
          <button disabled={!diagnosis} onClick={() => run(() => setProposal(engine.propose()))}>Propose fix</button>
          {proposal && <>
            <p><strong>Fix:</strong> {proposal.fix}</p>
            <p><strong>Verify:</strong> {proposal.verify}</p>
            <p><strong>Risk:</strong> {proposal.risk} · {proposal.scope}</p>
            <div className="row">
              <button className="approve" onClick={() => run(() => setResult(engine.apply({ proposalId: proposal.id, approved: true })))}>
                Approve &amp; apply (simulated)</button>
              <button className="ghost" onClick={() => run(() => setResult(engine.apply({ proposalId: proposal.id, approved: false })))}>
                Try without approval</button>
              <button className="ghost" onClick={() => run(() => setResult(engine.rollback()))}>Roll back</button>
            </div>
          </>}
          {result && <p className={result.error ? 'error' : 'ok'} role="status">
            {result.error || result.message || (result.healed ? `Healed & verified: ${result.verification}` : JSON.stringify(result))}</p>}
        </div>

        <div className="card">
          <h2>5 · Dangerous actions are refused</h2>
          <div className="row">
            <input value={danger} onChange={(e) => setDanger(e.target.value)}
              placeholder="Try: disable firewall" aria-label="Action to check" />
            <button onClick={() => run(() => setDangerResult(engine.attempt(danger)))}>Check action</button>
          </div>
          {dangerResult && <p className={dangerResult.refused ? 'error' : 'ok'}>{dangerResult.reason}</p>}
        </div>

        <div className="card">
          <h2>Audit log</h2>
          {st.audit.length === 0 ? <p>No actions yet.</p> :
            <ol className="audit">{[...st.audit].reverse().map((a) =>
              <li key={a.seq}><strong>{a.action}</strong> · {a.actor}<br />{a.detail}</li>)}</ol>}
        </div>
      </section>

      <section className="card ai">
        <h2>Ask the copilot (AI Connect)</h2>
        {SITE_KEY ? (
          <Suspense fallback={<p>Loading AI Connect…</p>}>
            <AiPanel siteKey={SITE_KEY} system={SYSTEM} approval={APPROVAL} />
          </Suspense>
        ) : (
          <p>Demo mode: the full workflow above runs without a wallet or site key.
          To enable the chat on the visitor’s own AI account, create a public site key with
          <code> npx @tensorpass/aiconnect site-key your-domain.example</code> and set
          <code> VITE_TENSORPASS_SITE_KEY=tpk_…</code> in <code>.env.local</code>, then restart.
          The MCP tools are already served at <code>/api/mcp</code>.</p>
        )}
      </section>
      <footer>Built with TensorPass AI Connect + MCP. Simulated lab data only.</footer>
    </main>
  );
  return demo;
}
