import { useMemo, useState } from 'react';
import { historicalPresets, previewCommunity, runPreset, sweepConscientiousDefection } from './index';
import type { SimulationResult, SweepReport } from './index';
import './styles.css';

function topology(value: string): number[] | undefined {
  if (!value.trim()) return undefined;
  return value.split(',').map((part) => Number(part.trim()));
}
function minor(value: string): string {
  const negative = value.startsWith('-'), raw = negative ? value.slice(1) : value.padStart(7, '0');
  const whole = raw.slice(0, -6), fraction = raw.slice(-6).replace(/0+$/, '');
  return `${negative ? '-' : ''}${whole}${fraction ? `.${fraction}` : ''}`;
}
function download(name: string, value: unknown): void {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }));
  const anchor = document.createElement('a');
  anchor.href = url; anchor.download = name; anchor.click(); URL.revokeObjectURL(url);
}

export default function App() {
  const [members, setMembers] = useState('22');
  const [cr, setCr] = useState('2200');
  const [sizes, setSizes] = useState('6,5,5,6');
  const [preset, setPreset] = useState('T08');
  const [report, setReport] = useState<SweepReport>();
  const [result, setResult] = useState<SimulationResult>();
  const [view, setView] = useState<'events' | 'ledger' | 'members'>('events');
  const [error, setError] = useState('');
  const preview = useMemo(() => {
    try { return previewCommunity({ memberCount: Number(members), cr, subgroupSizes: topology(sizes) }); }
    catch { return undefined; }
  }, [members, cr, sizes]);
  function sweep() {
    try { setError(''); setReport(sweepConscientiousDefection({ memberCount: Number(members), cr, subgroupSizes: topology(sizes) })); setResult(undefined); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  }
  function historical() {
    try { setError(''); setResult(runPreset(preset)); setReport(undefined); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  }

  return <main>
    <header>
      <p className="eyebrow">TP-P0.3 · deterministic accounting model</p>
      <h1>TandaPay simulator</h1>
      <p>Test whether a conscientious minority collapses a colluding community. All amounts are integer minor units; arithmetic uses <code>bigint</code>.</p>
    </header>
    <section className="card configuration" aria-labelledby="config-title">
      <h2 id="config-title">Community inputs</h2>
      <div className="grid">
        <label>Members<input inputMode="numeric" value={members} onChange={(e) => setMembers(e.target.value)} /></label>
        <label>CR (minor units)<input inputMode="numeric" value={cr} onChange={(e) => setCr(e.target.value)} /></label>
        <label>Subgroup sizes<input value={sizes} onChange={(e) => setSizes(e.target.value)} placeholder="auto" /></label>
      </div>
      <p className="hint">At least 12 members; at least three subgroups; every subgroup 4–7. Example: 6,5,5,6.</p>
      {preview && <div className="preview" aria-label="Per-member cost preview">
        <div><span>Original premium</span><strong>{minor(preview.originalPremium)}</strong></div>
        <div><span>Savings target</span><strong>{minor(preview.savingsTarget)}</strong></div>
        <div><span>Founder first payment</span><strong>{minor(preview.founderFirstInitPayment)}</strong></div>
        <div><span>Founder second payment</span><strong>{minor(preview.founderSecondPayment)}</strong></div>
        <div><span>First fully covered payment</span><strong>{minor(preview.firstCoveredRequiredPayment)}</strong></div>
        <div><span>Newcomer savings-only</span><strong>{minor(preview.newcomerSavingsOnly)}</strong></div>
      </div>}
      <button onClick={sweep}>Run 0–40% defection sweep</button>
    </section>
    <section className="card" aria-labelledby="history-title">
      <h2 id="history-title">Historical scenarios</h2>
      <div className="row">
        <label>Preset<select value={preset} onChange={(e) => setPreset(e.target.value)}>{Object.keys(historicalPresets).map((id) => <option key={id} value={id}>{id} — {historicalPresets[id].name.split('—')[1]}</option>)}</select></label>
        <button onClick={historical}>Run preset</button>
      </div>
    </section>
    {error && <p role="alert" className="error">{error}</p>}
    {report && <section className="card" aria-labelledby="sweep-title">
      <div className="section-heading"><h2 id="sweep-title">Conscientious-defection sweep</h2><button className="secondary" onClick={() => download('tandapay-sweep.json', report)}>Export exact JSON</button></div>
      <p className="callout">First fracture: <strong>{report.firstFracturePercent ?? 'none'}%</strong> requested. First termination: <strong>{report.collapseThresholdPercent ?? 'none'}%</strong> requested. Percentages are quantized by member count; the table shows the actual covered-denominator share.</p>
      {report.rows.some((r) => r.requestedPercent >= 18 && r.requestedPercent <= 27) && <p>18–27% result in this fixture: <strong>{report.rows.some((r) => r.requestedPercent >= 18 && r.requestedPercent <= 27 && r.terminated) ? 'collapse observed' : 'no collapse observed'}</strong>. This is a model result, not a proof of the owner’s expected range.</p>}
      <div className="table-wrap"><table>
        <thead><tr><th>Requested</th><th>Actual</th><th>Defectors</th><th>Fracture</th><th>Terminated</th><th>Claim residual</th><th>Next residual</th><th>Savings debit</th></tr></thead>
        <tbody>{report.rows.map((row) => <tr key={row.requestedPercent} className={row.terminated ? 'danger' : ''}><td>{row.requestedPercent}%</td><td>{row.actualPercent.toFixed(2)}%</td><td>{row.defectorCount}/{row.coveredDenominator}</td><td>{row.fractured ? 'yes' : 'no'}</td><td>{row.terminationReason ?? 'no'}</td><td>{minor(row.claimResidual)}</td><td>{minor(row.nextResidual)}</td><td>{minor(row.totalSavingsDebit)}</td></tr>)}</tbody>
      </table></div>
      <p className="hint">{report.methodology}</p>
    </section>}
    {result && <section className="card" aria-labelledby="result-title">
      <div className="section-heading"><h2 id="result-title">{result.scenario}</h2><button className="secondary" onClick={() => download(`tandapay-${result.scenario.slice(0, 3).toLowerCase()}.json`, result)}>Export exact events & ledger</button></div>
      <p className="callout">{result.baseState} / {result.overlay} · {result.fractured ? 'fractured' : 'not fractured'} · stable {result.stableCount}/3{result.termination ? ` · ${result.termination.reason}` : ''}</p>
      <div className="totals">{Object.entries(result.totals).map(([key, value]) => <div key={key}><span>{key}</span><strong>{minor(value)}</strong></div>)}</div>
      <div className="tabs" role="tablist">{(['events', 'ledger', 'members'] as const).map((tab) => <button key={tab} role="tab" aria-selected={view === tab} className={view === tab ? 'active' : 'secondary'} onClick={() => setView(tab)}>{tab}</button>)}</div>
      <pre className="output" tabIndex={0}>{JSON.stringify(result[view], null, 2)}</pre>
    </section>}
    <footer>Simulator scope and authority are documented in <code>simulator/README.md</code>. No wallet, RPC, backend, or contract transaction is used.</footer>
  </main>;
}
