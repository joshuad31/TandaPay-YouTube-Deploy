import type { ReactNode } from 'react';
import { useApp } from '../store/AppContext';
import { countdown, dateTime, localInZone, shortAddress, utcDateTime } from '../lib/format';
import { Badge, Button } from './common';

const navigation = [
  { id: 'dashboard', label: 'Dashboard', icon: '⌂' },
  { id: 'premiums', label: 'Premiums', icon: '◈' },
  { id: 'claims', label: 'Claims', icon: '§' },
  { id: 'claim-review', label: 'Claim review', icon: '▤' },
  { id: 'stage3', label: 'Stage 3 decision', icon: '⚖' },
  { id: 'savings', label: 'Savings & shortfalls', icon: '▤' },
  { id: 'refunds', label: 'Refunds', icon: '↩' },
  { id: 'exits', label: 'Exits', icon: '↗' },
  { id: 'roles', label: 'Roles & succession', icon: '♙' },
  { id: 'time', label: 'Time sync', icon: '◷' },
  { id: 'termination', label: 'Termination', icon: '□' },
  { id: 'history', label: 'History & receipts', icon: '≡' },
];

export function Layout({ children }: { children: ReactNode }) {
  const app = useApp();
  const s = app.snapshot;
  if (!s) return <ConnectScreen />;
  const stateTone = s.baseState === 'TERMINATED' ? 'red' : s.baseState === 'FRACTURED' ? 'amber' : 'green';
  return <div className="app-shell">
    <a className="skip-link" href="#main-content">Skip to main content</a>
    <aside className="sidebar">
      <button className="brand" onClick={() => app.setPage('dashboard')} aria-label="TandaPay dashboard"><span className="brand-mark">T</span><span><strong>TandaPay</strong><small>Community console</small></span></button>
      <div className="community-switcher"><span className="community-avatar">CG</span><span><strong>{s.communityName}</strong><small>{s.chainName} · {s.tokenSymbol}</small></span></div>
      <nav aria-label="Primary navigation">{navigation.map(item => <button key={item.id} className={`nav-item ${app.page === item.id || (item.id === 'claims' && app.page === 'claim-review') ? 'active' : ''}`} onClick={() => app.setPage(item.id)} aria-current={app.page === item.id ? 'page' : undefined}><span className="nav-icon" aria-hidden="true">{item.icon}</span>{item.label}{item.id === 'stage3' && <span className="nav-count">{s.claims.filter(c => ['WHITELISTED','FINALIZING'].includes(c.status)).length}</span>}</button>)}</nav>
      <div className="sidebar-footer"><div className="mode-pill"><span className="live-dot" />{s.mode === 'mock' ? 'Interactive demo' : 'Direct RPC'}</div><p>No backend. Your wallet, your authority.</p></div>
    </aside>
    <div className="workspace">
      <header className="topbar">
        <div className="status-cluster" aria-label={`Base state ${s.baseState}, overlay ${s.overlay}`}><span className="status-label">Base</span><Badge tone={stateTone}>{s.baseState}</Badge><span className="status-divider">/</span><span className="status-label">Overlay</span><Badge tone={s.overlay === 'NONE' ? 'neutral' : 'amber'}>{s.overlay}</Badge></div>
        <div className="topbar-clock"><div><strong>{s.stageLabel}</strong><span>{s.periodName}</span></div><div><span>{s.nextDeadline.label} · {countdown(s.nextDeadline.at)}</span><small>{localInZone(s.nextDeadline.at, s.timeZone)} · {utcDateTime(s.nextDeadline.at)}</small></div></div>
        <div className="topbar-actions"><button className={`icon-button ${app.notifications ? 'enabled' : ''}`} onClick={() => void app.toggleNotifications()} aria-label={app.notifications ? 'Disable browser notifications' : 'Enable browser notifications'} title="Browser notifications">◉</button><Button variant="secondary" onClick={() => void app.refresh().catch(() => undefined)}>↻ Refresh</Button>{app.walletAddress && <Button variant="ghost" onClick={() => void app.watchAsset()}>＋ Token</Button>}<button className="wallet-button" onClick={() => void (app.walletAddress ? app.disconnect() : app.connect())} title={app.walletAddress || 'Connect wallet'}><span className="wallet-dot" />{app.walletAddress ? shortAddress(app.walletAddress) : 'Connect wallet'}</button></div>
      </header>
      <div className="materialized-bar"><span>Last materialized: {dateTime(s.lastMaterializedAt)}</span><span>Community time: {s.timeZone}</span>{s.pendingMaterialization && <Badge tone="amber">Transitions due</Badge>}<span className="verified-label">✓ Chain · contract · token verified</span></div>
      {app.wrongNetwork && <div className="global-alert" role="alert"><strong>Wrong network or identity mismatch.</strong> Switch to {s.chainName} before signing. <Button variant="danger" onClick={() => void app.switchChain()}>Switch network</Button></div>}
      {app.error && <div className="global-alert error" role="alert">{app.error}</div>}
      <main id="main-content" tabIndex={-1}>{children}</main>
      <footer className="app-footer"><span>TandaPay is consensus infrastructure. A paid claim records the community’s financially backed agreement.</span><span>Static build · {s.mode === 'mock' ? 'Mock adapter' : 'viem adapter'}</span></footer>
    </div>
    {app.toast && <div className="toast" role="status">{app.toast}</div>}
  </div>;
}

function ConnectScreen() {
  const app = useApp();
  return <main className="connect-screen"><section className="connect-card"><div className="brand-mark large">T</div><div className="eyebrow">Community consensus infrastructure</div><h1>Put your community’s conviction on chain.</h1><p>Review evidence, fund shared commitments, and decide together. TandaPay never holds your keys.</p><div className="connect-features"><span>✓ Injected browser wallet</span><span>✓ Six-decimal stablecoin</span><span>✓ No backend or custodian</span></div>{app.wrongNetwork && <div className="inline-note note-danger"><strong>Wrong network</strong><div>Switch your wallet to the configured chain, then reconnect.</div><Button variant="danger" onClick={() => void app.switchChain()}>Switch network</Button></div>}{app.error && <div className="inline-note note-danger"><strong>Connection needs attention</strong><div>{app.error}</div></div>}{app.wallets.length ? <div className="wallet-picker" aria-label="Choose a wallet">{app.wallets.map(wallet => <button key={wallet.rdns} className="wallet-option" onClick={() => void app.connect(wallet.rdns)} disabled={app.connecting}>{wallet.icon && <img src={wallet.icon} alt="" width={28} height={28} />}<span><strong>{wallet.name}</strong><small>{wallet.rdns}</small></span></button>)}</div> : <Button onClick={() => void app.connect()} disabled={app.connecting}>{app.connecting ? 'Verifying chain, contract and token…' : 'Connect browser wallet'}</Button>}<small>By connecting you verify the community address, token address, chain ID and token decimals on every load.</small></section></main>;
}
