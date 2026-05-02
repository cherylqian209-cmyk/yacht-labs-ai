import React, { useState, useEffect, useCallback } from 'react';
import Icon from './icons';

// ─── Types ───────────────────────────────────────────────────────────────────

interface Account {
  id: string;
  name: string;
  domain: string;
  industry: string;
  employees: number;
  icp: number;
  activation: number;
  intent: number;
  stage: string;
  status: string;
  trialDay: number;
  trialLength: number;
  mrr: number;
  seats: number;
  lastActivity: string;
  owner: string;
  reason: string;
  signals: string[];
}

interface Kpi {
  id: string;
  label: string;
  value: string | number;
  delta: string;
  deltaDir: 'up' | 'down';
  sub: string;
  spark: number[];
}

interface FunnelRow { id: string; label: string; value: number; pct: number; }
interface Alert { id: string; severity: string; account: string; title: string; detail: string; cta: string; }
interface DigestItem { label: string; value: string; }
interface Digest { date: string; items: DigestItem[]; summary: string; }
interface ActivityItem { t: string; kind: string; account: string; text: string; }
interface TimelineItem { kind: string; time: string; text: React.ReactNode; }

// ─── Data ────────────────────────────────────────────────────────────────────

const ACCOUNTS: Account[] = [
  { id: 'acme', name: 'Acme Robotics', domain: 'acme.io', industry: 'Industrial automation', employees: 84, icp: 92, activation: 78, intent: 88, stage: 'high-intent', status: 'high-intent', trialDay: 9, trialLength: 14, mrr: 1490, seats: 6, lastActivity: '14m ago', owner: 'Priya Shah', reason: '3 teammates joined in 48h, Salesforce connected, 5 of 5 activation events hit', signals: ['Multi-seat', 'Integration connected', 'Activation complete'] },
  { id: 'northstar', name: 'Northstar Logistics', domain: 'northstar.co', industry: 'Freight & logistics', employees: 142, icp: 81, activation: 24, intent: 18, stage: 'at-risk', status: 'at-risk', trialDay: 11, trialLength: 14, mrr: 990, seats: 1, lastActivity: '2d ago', owner: 'Priya Shah', reason: 'Solo signup, no activation event in 48h, 3d remaining', signals: ['Solo seat', 'Stalled', 'Trial ending'] },
  { id: 'orbit', name: 'Orbit Financial', domain: 'orbitfin.com', industry: 'Fintech / payments', employees: 38, icp: 87, activation: 82, intent: 76, stage: 'sales-assist', status: 'sales-assist', trialDay: 10, trialLength: 14, mrr: 2400, seats: 4, lastActivity: '38m ago', owner: 'Marcus Lin', reason: 'Activation hit 82, trial expires in 4 days, pricing page viewed 6x', signals: ['Pricing intent', 'Activation complete', 'Decision window'] },
  { id: 'frameops', name: 'FrameOps', domain: 'frameops.dev', industry: 'Developer tools', employees: 22, icp: 79, activation: 100, intent: 100, stage: 'converted', status: 'converted', trialDay: 12, trialLength: 14, mrr: 1188, seats: 8, lastActivity: '1h ago', owner: 'Marcus Lin', reason: 'Stripe payment succeeded, upgraded to Pro Annual', signals: ['Converted', 'Annual plan'] },
  { id: 'lumen', name: 'Lumen Health', domain: 'lumenhealth.com', industry: 'Healthcare SaaS', employees: 67, icp: 74, activation: 56, intent: 49, stage: 'activated', status: 'activated', trialDay: 6, trialLength: 14, mrr: 1790, seats: 3, lastActivity: '4h ago', owner: 'Priya Shah', reason: 'Hit core activation, mid-trial, steady usage', signals: ['Activated', 'Steady usage'] },
  { id: 'parallax', name: 'Parallax Studio', domain: 'parallax.studio', industry: 'Creative / design', employees: 14, icp: 58, activation: 31, intent: 22, stage: 'qualified', status: 'qualified', trialDay: 3, trialLength: 14, mrr: 290, seats: 2, lastActivity: '6h ago', owner: '—', reason: 'Mid-ICP fit, early in trial, light activity', signals: ['Early trial'] },
  { id: 'kestrel', name: 'Kestrel Data', domain: 'kestrel.ai', industry: 'Data infrastructure', employees: 56, icp: 89, activation: 64, intent: 71, stage: 'activated', status: 'activated', trialDay: 7, trialLength: 14, mrr: 1490, seats: 4, lastActivity: '52m ago', owner: 'Marcus Lin', reason: 'Strong ICP, 4 seats invited, 2 integrations connected', signals: ['Multi-seat', 'Integration connected'] },
  { id: 'modulo', name: 'Modulo Inc', domain: 'modulo.app', industry: 'Project management', employees: 29, icp: 72, activation: 12, intent: 8, stage: 'at-risk', status: 'at-risk', trialDay: 13, trialLength: 14, mrr: 590, seats: 1, lastActivity: '5d ago', owner: 'Priya Shah', reason: 'Single seat, no activation event, 1d remaining', signals: ['Solo seat', 'No activation', 'Trial ending'] },
  { id: 'helio', name: 'Helio Energy', domain: 'helio.energy', industry: 'Energy / utilities', employees: 91, icp: 84, activation: 91, intent: 79, stage: 'high-intent', status: 'high-intent', trialDay: 8, trialLength: 14, mrr: 2990, seats: 7, lastActivity: '22m ago', owner: 'Marcus Lin', reason: '7 seats invited, billing page viewed twice, exec on account', signals: ['Exec engaged', 'Multi-seat', 'Pricing intent'] },
  { id: 'tessera', name: 'Tessera Labs', domain: 'tessera.io', industry: 'Bio / lab tooling', employees: 19, icp: 65, activation: 44, intent: 31, stage: 'qualified', status: 'qualified', trialDay: 4, trialLength: 14, mrr: 690, seats: 2, lastActivity: '1d ago', owner: 'Priya Shah', reason: 'Mid-ICP, modest activation, observing', signals: ['Early trial'] },
  { id: 'bridgewell', name: 'Bridgewell', domain: 'bridgewell.com', industry: 'Real estate ops', employees: 47, icp: 76, activation: 0, intent: 4, stage: 'expired', status: 'expired', trialDay: 14, trialLength: 14, mrr: 0, seats: 1, lastActivity: '6d ago', owner: '—', reason: 'Trial ended without activation, no payment method', signals: ['Expired', 'Churned'] },
  { id: 'cobalt', name: 'Cobalt Security', domain: 'cobalt.sh', industry: 'Security / SOC', employees: 33, icp: 88, activation: 70, intent: 64, stage: 'sales-assist', status: 'sales-assist', trialDay: 9, trialLength: 14, mrr: 1990, seats: 5, lastActivity: '1h ago', owner: 'Marcus Lin', reason: 'Security review questions opened, demo requested', signals: ['Demo requested', 'Multi-seat'] },
];

const KPIS: Kpi[] = [
  { id: 'active', label: 'Active trials', value: 47, delta: '+6', deltaDir: 'up', sub: 'vs last 14d', spark: [38,39,40,42,41,43,44,45,44,46,45,47,47,47] },
  { id: 'activation', label: 'Activation rate', value: '62%', delta: '+4.1pt', deltaDir: 'up', sub: 'last 30d cohort', spark: [54,55,57,56,58,59,58,60,61,60,62,62,62,62] },
  { id: 'conv', label: 'Trial → paid', value: '28%', delta: '+2.3pt', deltaDir: 'up', sub: 'last 30d cohort', spark: [22,23,24,24,25,26,26,27,27,28,28,28,28,28] },
  { id: 'hot', label: 'High-intent accounts', value: 8, delta: '+3', deltaDir: 'up', sub: 'open right now', spark: [3,4,4,5,5,6,6,7,6,7,8,8,8,8] },
  { id: 'risk', label: 'At-risk trials', value: 5, delta: '−2', deltaDir: 'down', sub: 'open right now', spark: [9,8,8,7,8,7,7,6,6,6,5,5,5,5] },
  { id: 'rev', label: 'Revenue influenced', value: '$184K', delta: '+$22K', deltaDir: 'up', sub: 'this month, ARR', spark: [110,122,130,138,142,151,158,162,168,172,176,180,182,184] },
];

const FUNNEL: FunnelRow[] = [
  { id: 'signup', label: 'Signups', value: 312, pct: 100 },
  { id: 'qualified', label: 'Qualified (ICP)', value: 198, pct: 63 },
  { id: 'activated', label: 'Activated', value: 122, pct: 39 },
  { id: 'high', label: 'High intent', value: 54, pct: 17 },
  { id: 'converted', label: 'Converted', value: 35, pct: 11 },
];

const ALERTS: Alert[] = [
  { id: 'a1', severity: 'high', account: 'Orbit Financial', title: 'Sales assist recommended', detail: 'Activation 82 · Trial expires in 4d · Pricing viewed 6x', cta: 'Review & assign' },
  { id: 'a2', severity: 'high', account: 'Cobalt Security', title: 'Demo requested', detail: 'Security questionnaire pre-filled. Owner: Marcus Lin', cta: 'Open demo brief' },
  { id: 'a3', severity: 'med', account: 'Modulo Inc', title: 'Trial ends in 24h, no activation', detail: 'Final-day rescue sent. No reply — last-touch needed?', cta: 'Send 1:1 offer' },
  { id: 'a4', severity: 'med', account: 'Helio Energy', title: 'Exec engaged on high-value trial', detail: 'CTO viewed dashboard 3x today. ARR potential: $35K', cta: 'Loop in AE' },
  { id: 'a5', severity: 'low', account: 'Northstar Logistics', title: 'Rescue sequence in progress', detail: 'Day 1 of 3 sent. Open rate 64%.', cta: 'View sequence' },
];

const DIGEST: Digest = {
  date: 'Friday, May 1',
  items: [
    { label: 'Trials watched', value: '47' },
    { label: 'Automated touches', value: '128' },
    { label: 'Sales escalations', value: '4' },
    { label: 'Conversions', value: '2' },
    { label: 'ARR added', value: '$28.1K' },
  ],
  summary: 'Activation rate ticked up 4.1pt vs last cohort. Two trials converted (FrameOps annual, Vellum monthly). Four trials need human follow-up — Orbit and Cobalt are the highest leverage today.',
};

const ACTIVITY: ActivityItem[] = [
  { t: '14m', kind: 'flag', account: 'Acme Robotics', text: 'Flagged as high intent after 3 teammates joined and Salesforce was connected.' },
  { t: '38m', kind: 'assist', account: 'Orbit Financial', text: 'Sales assist recommended — activation score hit 82, trial expires in 4 days.' },
  { t: '52m', kind: 'email', account: 'Kestrel Data', text: 'Sent activation guide to 2 newly invited teammates.' },
  { t: '1h', kind: 'convert', account: 'FrameOps', text: 'Trial converted — upgraded to Pro Annual ($1,188 ARR).' },
  { t: '1h', kind: 'demo', account: 'Cobalt Security', text: 'Demo request routed to Marcus Lin with security questionnaire pre-filled.' },
  { t: '3h', kind: 'email', account: 'Northstar Logistics', text: 'Sent rescue sequence — 48h inactive with 3 days remaining.' },
  { t: '4h', kind: 'sync', account: 'Lumen Health', text: 'Synced lifecycle stage to HubSpot: Trial → Activated.' },
  { t: '6h', kind: 'flag', account: 'Helio Energy', text: 'Marked high intent — exec on account, 7 seats invited, pricing viewed twice.' },
  { t: '8h', kind: 'suppress', account: 'Parallax Studio', text: 'Suppressed automation — user replied to last email, holding for human follow-up.' },
  { t: 'Yday', kind: 'expire', account: 'Bridgewell', text: 'Trial expired without activation. Routed to win-back sequence.' },
  { t: 'Yday', kind: 'email', account: 'Modulo Inc', text: 'Sent final-day activation nudge with 1:1 onboarding offer.' },
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

const initials = (name: string) =>
  name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase();

const AVATAR_COLORS = ['emerald', 'blue', 'amber', 'violet', 'rose', 'slate'];
const avatarColor = (id: string) => {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
};

const FEED_ICON_MAP: Record<string, string> = {
  flag: 'flame', assist: 'phone', email: 'mail', convert: 'check-circle',
  demo: 'people', sync: 'sync', expire: 'expire', suppress: 'check',
};

// ─── Sub-components ───────────────────────────────────────────────────────────

const StagePill: React.FC<{ stage: string }> = ({ stage }) => {
  const map: Record<string, { label: string; cls: string }> = {
    'high-intent': { label: 'High intent', cls: 'high-intent' },
    activated: { label: 'Activated', cls: 'activated' },
    qualified: { label: 'Qualified', cls: 'qualified' },
    'at-risk': { label: 'At risk', cls: 'at-risk' },
    'sales-assist': { label: 'Sales assist', cls: 'sales-assist' },
    converted: { label: 'Converted', cls: 'converted' },
    expired: { label: 'Expired', cls: 'expired' },
  };
  const m = map[stage] || { label: stage, cls: '' };
  return <span className={'pill ' + m.cls}><span className="pill-dot" />{m.label}</span>;
};

const ScorePip: React.FC<{ k: string; v: number; type?: string }> = ({ k, v, type }) => (
  <span className={'score-pip ' + (type || '')}>
    <span className="key">{k}</span>{v}
  </span>
);

const Sparkline: React.FC<{ values: number[]; height?: number; color?: string }> = ({
  values, height = 24, color = 'var(--accent)',
}) => {
  if (!values?.length) return null;
  const w = 88, h = height;
  const min = Math.min(...values), max = Math.max(...values);
  const span = max - min || 1;
  const step = w / (values.length - 1);
  const pts = values.map((v, i) =>
    `${(i * step).toFixed(1)},${(h - ((v - min) / span) * (h - 4) - 2).toFixed(1)}`
  ).join(' ');
  const gradId = `sp-${color.replace(/\W/g, '')}`;
  return (
    <svg width="100%" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="kpi-spark">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.18" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`0,${h} ${pts} ${w},${h}`} fill={`url(#${gradId})`} />
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};

const KpiStrip: React.FC<{ kpis: Kpi[]; active: string; onSelect: (id: string) => void }> = ({ kpis, active, onSelect }) => (
  <div className="kpi-strip">
    {kpis.map((k) => {
      const goodDown = k.id === 'risk';
      const dirClass = k.deltaDir === 'up' ? 'up' : goodDown ? 'down good' : 'down';
      const sparkColor = k.id === 'risk' ? 'var(--danger)' : 'var(--accent)';
      return (
        <div key={k.id} className={'kpi' + (active === k.id ? ' active' : '')} onClick={() => onSelect(k.id)}>
          <div className="kpi-label">{k.label}</div>
          <div className="kpi-row">
            <div className="kpi-value">{k.value}</div>
            <div className={'kpi-delta ' + dirClass}>
              <Icon name={k.deltaDir === 'up' ? 'arrow-up' : 'arrow-down'} size={11} strokeWidth={2} />
              {k.delta}
            </div>
          </div>
          <Sparkline values={k.spark} color={sparkColor} />
          <div className="kpi-sub">{k.sub}</div>
        </div>
      );
    })}
  </div>
);

const Funnel: React.FC<{ funnel: FunnelRow[] }> = ({ funnel }) => {
  const max = funnel[0].value;
  return (
    <div className="card">
      <div className="card-head">
        <h3 className="card-title">Conversion flow<span className="card-sub">last 30 days</span></h3>
        <div className="card-actions">
          <span className="count-pill">{funnel[0].value} signups</span>
          <button className="icon-btn"><Icon name="kebab" size={14} /></button>
        </div>
      </div>
      <div className="funnel">
        {funnel.map((row, i) => {
          const prev = i > 0 ? funnel[i - 1].value - row.value : 0;
          return (
            <div key={row.id} className="funnel-row">
              <div className="funnel-label">{row.label}</div>
              <div className="funnel-bar-wrap">
                <div className="funnel-bar" style={{ width: `${(row.value / max) * 100}%`, opacity: 0.5 + (1 - i / funnel.length) * 0.5 }}>
                  {row.pct}%
                </div>
              </div>
              <div className="funnel-value num">{row.value}</div>
              <div className="funnel-pct">{i > 0 ? `−${prev}` : ''}</div>
            </div>
          );
        })}
      </div>
      <div className="funnel-foot">
        <span>Biggest drop: <b>Qualified → Activated</b> · 76 trials lost</span>
        <span style={{ color: 'var(--accent-text)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <Icon name="sparkle" size={12} />2 playbooks suggested
        </span>
      </div>
    </div>
  );
};

const HotAccounts: React.FC<{ accounts: Account[]; onOpen: (a: Account) => void }> = ({ accounts, onOpen }) => {
  const list = accounts.filter((a) => a.status === 'high-intent' || a.status === 'sales-assist').sort((a, b) => b.intent - a.intent).slice(0, 5);
  return (
    <div className="card">
      <div className="card-head">
        <h3 className="card-title"><Icon name="flame" size={14} />Accounts close to conversion<span className="count-pill">{list.length}</span></h3>
        <div className="card-actions">
          <button className="btn ghost sm" onClick={() => list[0] && onOpen(list[0])}>View all<Icon name="chevron-right" size={12} /></button>
        </div>
      </div>
      <div className="acct-list">
        {list.map((a) => (
          <div key={a.id} className="acct-row" onClick={() => onOpen(a)}>
            <div className={'avatar sm ' + avatarColor(a.id)}>{initials(a.name)}</div>
            <div className="acct-name">
              <b>{a.name}</b>
              <div className="acct-meta"><span>{a.industry}</span><span className="dot">·</span><span>Day {a.trialDay}/{a.trialLength}</span><span className="dot">·</span><span>{a.seats} seats</span></div>
            </div>
            <div className="acct-scores">
              <ScorePip k="ICP" v={a.icp} />
              <ScorePip k="ACT" v={a.activation} type={a.activation > 70 ? 'hot' : ''} />
              <ScorePip k="INT" v={a.intent} type="hot" />
            </div>
            <div className="acct-cta"><StagePill stage={a.stage} /></div>
          </div>
        ))}
      </div>
    </div>
  );
};

const AtRisk: React.FC<{ accounts: Account[]; onOpen: (a: Account) => void }> = ({ accounts, onOpen }) => {
  const list = accounts.filter((a) => a.status === 'at-risk').sort((a, b) => (a.trialLength - a.trialDay) - (b.trialLength - b.trialDay)).slice(0, 5);
  return (
    <div className="card">
      <div className="card-head">
        <h3 className="card-title"><Icon name="warn" size={14} />Trials needing attention<span className="count-pill">{list.length}</span></h3>
        <div className="card-actions">
          <button className="btn ghost sm" onClick={() => list[0] && onOpen(list[0])}>View all<Icon name="chevron-right" size={12} /></button>
        </div>
      </div>
      <div className="acct-list">
        {list.map((a) => {
          const remaining = a.trialLength - a.trialDay;
          return (
            <div key={a.id} className="acct-row" onClick={() => onOpen(a)}>
              <div className={'avatar sm ' + avatarColor(a.id)}>{initials(a.name)}</div>
              <div className="acct-name">
                <b>{a.name}</b>
                <div className="acct-meta"><span>{a.reason}</span></div>
              </div>
              <div className="acct-scores">
                <ScorePip k="ACT" v={a.activation} type="risk" />
                <ScorePip k="d" v={remaining} type={remaining <= 2 ? 'risk' : 'warn'} />
              </div>
              <div className="acct-cta"><span style={{ fontSize: 11, color: 'var(--text-subtle)' }}>Last seen {a.lastActivity}</span></div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const ActivityFeed: React.FC<{ activity: ActivityItem[]; onOpenAccount: (name: string) => void }> = ({ activity, onOpenAccount }) => (
  <div className="card">
    <div className="card-head">
      <h3 className="card-title">Activity<span className="card-sub">today · what Yacht Labs did</span></h3>
      <div className="card-actions">
        <div className="segmented">
          <button className="on">All</button>
          <button>Flagged</button>
          <button>Sent</button>
          <button>Converted</button>
        </div>
      </div>
    </div>
    <div className="feed">
      {activity.map((row, i) => {
        const parts = row.text.split(row.account);
        return (
          <div key={i} className="feed-row" onClick={() => onOpenAccount(row.account)}>
            <div className={'feed-icon ' + row.kind}><Icon name={FEED_ICON_MAP[row.kind] || 'dot'} size={12} /></div>
            <div className="feed-text">
              {parts[0] && <span>{parts[0]}</span>}
              <b>{row.account}</b>
              {parts[1]}
            </div>
            <div className="feed-time">{row.t}</div>
          </div>
        );
      })}
    </div>
  </div>
);

const RightRail: React.FC<{ alerts: Alert[]; digest: Digest; onAlertClick: (a: Alert) => void }> = ({ alerts, digest, onAlertClick }) => (
  <div className="right-rail">
    <div>
      <div className="rail-section-head"><Icon name="sparkle" size={12} />Daily digest<span className="count-pill">{digest.date}</span></div>
      <div className="digest">
        <div className="digest-head"><b>What Yacht Labs did today</b><span>9:00 AM</span></div>
        <div className="digest-stats">
          {digest.items.map((it) => (
            <div key={it.label} className="digest-stat"><span>{it.label}</span><b>{it.value}</b></div>
          ))}
        </div>
        <div className="digest-summary">{digest.summary}</div>
      </div>
    </div>
    <div>
      <div className="rail-section-head">Needs human review<span className="count-pill">{alerts.length}</span></div>
      {alerts.map((a) => (
        <div key={a.id} className="alert" onClick={() => onAlertClick(a)}>
          <div className="alert-row">
            <span className={'alert-sev ' + a.severity} />
            <span className="alert-account">{a.account}</span>
            <span className="alert-time">now</span>
          </div>
          <div className="alert-title">{a.title}</div>
          <div className="alert-detail">{a.detail}</div>
          <div className="alert-cta"><span className="link">{a.cta}<Icon name="chevron-right" size={11} /></span></div>
        </div>
      ))}
    </div>
  </div>
);

const TrialDetail: React.FC<{ account: Account | null; open: boolean; onClose: () => void; onToast: (t: string) => void }> = ({ account, open, onClose, onToast }) => {
  if (!account) return null;
  const remaining = account.trialLength - account.trialDay;
  const reasonClass = account.status === 'at-risk' || account.status === 'expired' ? 'risk' : account.status === 'sales-assist' ? 'warn' : '';

  const tl: TimelineItem[] = [];
  tl.push({ kind: 'sync', time: 'Day 0', text: <span>Trial signup from <b>{account.domain}</b> · routed to <b>{account.owner}</b></span> });
  tl.push({ kind: 'sync', time: 'Day 0', text: <span>Enriched company → ICP score <b>{account.icp}</b> ({account.industry}, {account.employees} employees)</span> });
  if (account.seats > 1) tl.push({ kind: 'flag', time: `Day ${Math.max(1, account.trialDay - 4)}`, text: <span><b>{account.seats - 1}</b> teammates invited — multi-seat signal</span> });
  if (account.activation >= 50) tl.push({ kind: 'flag', time: `Day ${Math.max(2, account.trialDay - 3)}`, text: <span>Activation milestone hit — score reached <b>{account.activation}</b></span> });
  else if (account.trialDay > 2) tl.push({ kind: 'email', time: `Day ${Math.max(2, account.trialDay - 3)}`, text: <span>Sent activation guide — no event in 48h</span> });
  if (account.intent >= 70) tl.push({ kind: 'flag', time: `Day ${Math.max(3, account.trialDay - 2)}`, text: <span>Marked <b>high intent</b> — pricing viewed, multi-seat, integration connected</span> });
  if (account.status === 'sales-assist') tl.push({ kind: 'assist', time: `Day ${account.trialDay - 1}`, text: <span>Sales assist recommended — assigned to <b>{account.owner}</b></span> });
  if (account.status === 'converted') tl.push({ kind: 'convert', time: `Day ${account.trialDay}`, text: <span>Trial converted — <b>${account.mrr.toLocaleString()} ARR</b> annual plan</span> });
  if (account.status === 'at-risk') tl.push({ kind: 'email', time: `Day ${account.trialDay - 1}`, text: <span>Rescue sequence opened — day 1 of 3</span> });
  if (account.status === 'expired') tl.push({ kind: 'expire', time: `Day ${account.trialDay}`, text: <span>Trial expired — routed to win-back sequence</span> });
  tl.reverse();

  const nextAction = account.status === 'high-intent' || account.status === 'sales-assist'
    ? `Loop in ${account.owner} for a 1:1 onboarding call`
    : account.status === 'at-risk'
    ? 'Send personal rescue email from account owner'
    : account.status === 'converted'
    ? 'Schedule expansion check-in at day 30'
    : 'Hold — Yacht Labs will continue to monitor';

  return (
    <>
      <div className={'scrim' + (open ? ' on' : '')} onClick={onClose} />
      <aside className={'detail' + (open ? ' on' : '')}>
        <div className="detail-head">
          <div className="detail-top">
            <Icon name="building" size={13} />
            <span>{account.domain}</span>
            <span style={{ color: 'var(--text-faint)' }}>·</span>
            <span>Owner: {account.owner}</span>
            <button className="icon-btn" onClick={onClose}><Icon name="chevron-right" size={15} /></button>
          </div>
          <h2 className="detail-name">
            <span className={'avatar ' + avatarColor(account.id)}>{initials(account.name)}</span>
            {account.name}
            <StagePill stage={account.stage} />
          </h2>
          <div className="detail-meta">
            <span>{account.industry}</span><span className="dot">·</span>
            <span>{account.employees} employees</span><span className="dot">·</span>
            <span>{account.seats} seats invited</span><span className="dot">·</span>
            <span style={{ color: remaining <= 3 ? 'var(--danger-text)' : 'var(--text-subtle)' }}>
              Day {account.trialDay} of {account.trialLength} ({remaining}d left)
            </span>
          </div>
          <div className="detail-scores">
            <div className="detail-score">
              <div className="l">ICP fit</div>
              <div className="v">{account.icp}<span style={{ fontSize: 11, color: 'var(--text-faint)' }}>/100</span></div>
              <div className="meter-bar"><i style={{ width: account.icp + '%' }} /></div>
            </div>
            <div className="detail-score">
              <div className="l">Activation</div>
              <div className="v">{account.activation}<span style={{ fontSize: 11, color: 'var(--text-faint)' }}>/100</span></div>
              <div className={'meter-bar ' + (account.activation < 30 ? 'risk' : account.activation < 60 ? 'warn' : '')}><i style={{ width: account.activation + '%' }} /></div>
            </div>
            <div className="detail-score">
              <div className="l">Intent</div>
              <div className="v">{account.intent}<span style={{ fontSize: 11, color: 'var(--text-faint)' }}>/100</span></div>
              <div className={'meter-bar ' + (account.intent < 30 ? 'muted' : '')}><i style={{ width: account.intent + '%' }} /></div>
            </div>
          </div>
        </div>

        <div className="detail-body">
          <section>
            <h4>Why this is flagged</h4>
            <div className={'reason-card ' + reasonClass}>{account.reason}</div>
          </section>
          <section>
            <h4>Recommended next action</h4>
            <div style={{ border: '1px solid var(--border)', borderRadius: 8, padding: 12, background: 'var(--bg-sunken)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <Icon name="sparkle" size={13} />
                <b style={{ fontSize: 12.5 }}>{nextAction}</b>
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-subtle)', lineHeight: 1.55 }}>
                Based on activation trajectory and {account.signals.join(', ').toLowerCase()}.
              </div>
              <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
                <button className="btn accent sm" onClick={() => onToast(`Action queued for ${account.name}`)}><Icon name="check" size={12} /> Approve</button>
                <button className="btn sm" onClick={() => onToast('Snoozed 1 day')}>Snooze</button>
                <button className="btn ghost sm" onClick={() => onToast('Reasoning expanded')}>Why?</button>
              </div>
            </div>
          </section>
          <section>
            <h4>Signals</h4>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {account.signals.map((s) => (
                <span key={s} className="pill"><span className="pill-dot" style={{ background: 'var(--accent)' }} />{s}</span>
              ))}
            </div>
          </section>
          <section>
            <h4>Key events</h4>
            <div className="timeline">
              {tl.map((it, i) => (
                <div key={i} className="timeline-item">
                  <div className={'feed-icon ' + it.kind}><Icon name={FEED_ICON_MAP[it.kind] || 'dot'} size={11} /></div>
                  <div className="timeline-text">{it.text}</div>
                  <div className="timeline-time">{it.time}</div>
                </div>
              ))}
            </div>
          </section>
          <section>
            <h4>Integrations</h4>
            <div className="integration-strip">
              <span className="intg"><span className="intg-dot" /> HubSpot synced</span>
              <span className="intg"><span className="intg-dot" /> Stripe linked</span>
              <span className="intg"><span className="intg-dot" /> Product events</span>
              <span className={'intg ' + (account.signals.includes('Integration connected') ? '' : 'off')}>
                <span className="intg-dot" /> Salesforce
              </span>
            </div>
          </section>
        </div>

        <div className="detail-foot">
          <button className="btn ghost" onClick={() => onToast('Opened HubSpot record')}><Icon name="sync" size={13} /> Open in HubSpot</button>
          <button className="btn" onClick={() => onToast('Note added to account')}><Icon name="mail" size={13} /> Email contact</button>
          <button className="btn primary" onClick={() => onToast(`Sales assist routed for ${account.name}`)}><Icon name="phone" size={13} /> Route sales assist</button>
        </div>
      </aside>
    </>
  );
};

// ─── Nav items ────────────────────────────────────────────────────────────────

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
  { id: 'trials', label: 'Trials', icon: 'trials', count: 47 },
  { id: 'playbooks', label: 'Playbooks', icon: 'playbooks' },
  { id: 'automations', label: 'Automations', icon: 'automations' },
  { id: 'alerts', label: 'Alerts', icon: 'alerts', dot: true },
  { id: 'reports', label: 'Reports', icon: 'reports' },
];

const Sidebar: React.FC<{ active: string; onNav: (id: string) => void; onBack: () => void }> = ({ active, onNav, onBack }) => (
  <aside className="sidebar">
    <div className="sidebar-head">
      <div className="brand" onClick={onBack} style={{ cursor: 'pointer' }}>
        <div className="brand-mark">
          <Icon name="logo" size={14} strokeWidth={2.2} />
        </div>
        <div className="workspace">
          <b>Yacht Labs</b>
          <span>Trial control room</span>
        </div>
      </div>
    </div>
    <div className="sidebar-section">
      <div className="sidebar-label">Workspace</div>
      {NAV_ITEMS.map((it) => (
        <div key={it.id} className={'nav-item' + (active === it.id ? ' active' : '')} onClick={() => onNav(it.id)}>
          <Icon name={it.icon} size={15} />
          <span>{it.label}</span>
          {it.count != null && <span className="nav-count">{it.count}</span>}
          {it.dot && <span className="nav-dot" />}
        </div>
      ))}
    </div>
    <div className="sidebar-section">
      <div className="sidebar-label">Saved views</div>
      <div className="nav-item" onClick={() => onNav('trials')}><Icon name="flame" size={15} /><span>High intent</span><span className="nav-count">8</span></div>
      <div className="nav-item" onClick={() => onNav('trials')}><Icon name="warn" size={15} /><span>At risk</span><span className="nav-count">5</span></div>
      <div className="nav-item" onClick={() => onNav('trials')}><Icon name="check-circle" size={15} /><span>Converted (30d)</span><span className="nav-count">35</span></div>
    </div>
    <div className="sidebar-foot">
      <div className="nav-item" onClick={() => onNav('settings')} style={{ marginBottom: 4 }}><Icon name="settings" size={15} /><span>Settings</span></div>
      <div className="user-card">
        <div className="avatar">PS</div>
        <div className="user-info"><b>Priya Shah</b><span>Growth lead</span></div>
        <Icon name="chevron-down" size={14} />
      </div>
    </div>
  </aside>
);

const Topbar: React.FC<{ onCmdK: () => void; onToast: (t: string) => void }> = ({ onCmdK, onToast }) => (
  <div className="topbar">
    <div className="crumb"><Icon name="dashboard" size={14} /><b>Dashboard</b><span style={{ color: 'var(--text-faint)' }}>· Last 14 days</span></div>
    <div className="topbar-spacer" />
    <button className="searchbar" onClick={onCmdK}>
      <Icon name="search" size={14} /><span>Search trials, accounts, playbooks…</span><span className="kbd">⌘K</span>
    </button>
    <button className="icon-btn" onClick={() => onToast('3 new alerts pinned to right rail')}><Icon name="alerts" size={15} /><span className="badge" /></button>
    <button className="btn" onClick={() => onToast('Opening trial filters…')}><Icon name="filter" size={13} /><span>Filter</span></button>
    <button className="btn primary" onClick={() => onToast('New playbook draft started')}><Icon name="plus" size={13} /><span>New playbook</span></button>
  </div>
);

// ─── Main Workspace ───────────────────────────────────────────────────────────

interface WorkspaceProps { onBack: () => void; }

const Workspace: React.FC<WorkspaceProps> = ({ onBack }) => {
  const [active, setActive] = useState('dashboard');
  const [currentAccount, setCurrentAccount] = useState<Account | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [activeKpi, setActiveKpi] = useState('active');
  const [toasts, setToasts] = useState<{ id: string; text: string }[]>([]);
  const [cmdK, setCmdK] = useState(false);

  const pushToast = useCallback((text: string) => {
    const id = Math.random().toString(36).slice(2, 8);
    setToasts((t) => [...t, { id, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2400);
  }, []);

  const openAccount = useCallback((a: Account) => {
    setCurrentAccount(a);
    setDetailOpen(true);
  }, []);

  const openAccountByName = useCallback((name: string) => {
    const a = ACCOUNTS.find((x) => x.name === name || x.id === name);
    if (a) { setCurrentAccount(a); setDetailOpen(true); }
  }, []);

  const liveCount = ACCOUNTS.filter((a) => !['converted', 'expired'].includes(a.status)).length;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); setCmdK((v) => !v); }
      if (e.key === 'Escape') { setDetailOpen(false); setCmdK(false); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="app">
      <Sidebar active={active} onNav={(id) => { setActive(id); pushToast(`Switched to ${id}`); }} onBack={onBack} />

      <div className="main">
        <Topbar onCmdK={() => setCmdK(true)} onToast={pushToast} />

        <div className="content">
          <div className="main-col">
            <div className="page-head">
              <div>
                <h1 className="page-title">Trial control room</h1>
                <div className="page-sub">Friday, May 1 · {liveCount} live trials · 4 need human review</div>
              </div>
              <div className="page-actions">
                <div className="segmented">
                  <button>Today</button><button className="on">14d</button><button>30d</button><button>90d</button>
                </div>
                <button className="btn" onClick={() => pushToast('Exported CSV')}>Export</button>
                <button className="btn primary" onClick={() => pushToast('Daily digest delivered to #growth')}>
                  <Icon name="send" size={13} /> Send digest
                </button>
              </div>
            </div>

            <KpiStrip kpis={KPIS} active={activeKpi} onSelect={setActiveKpi} />

            <div className="grid-2">
              <Funnel funnel={FUNNEL} />
              <HotAccounts accounts={ACCOUNTS} onOpen={openAccount} />
            </div>
            <div className="grid-2">
              <AtRisk accounts={ACCOUNTS} onOpen={openAccount} />
              <ActivityFeed activity={ACTIVITY} onOpenAccount={openAccountByName} />
            </div>

            <div style={{ fontSize: 11, color: 'var(--text-faint)', textAlign: 'center', padding: '20px 0 0' }}>
              Trials watched continuously · synced from HubSpot, Stripe, and product events · last refresh 2m ago
            </div>
          </div>

          <RightRail alerts={ALERTS} digest={DIGEST} onAlertClick={(a) => openAccountByName(a.account)} />
        </div>
      </div>

      <TrialDetail account={currentAccount} open={detailOpen} onClose={() => setDetailOpen(false)} onToast={pushToast} />

      {/* ⌘K palette */}
      {cmdK && (
        <div onClick={() => setCmdK(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(10,12,16,0.4)', backdropFilter: 'blur(2px)', zIndex: 60, display: 'grid', placeItems: 'start center', paddingTop: '14vh' }}>
          <div onClick={(e) => e.stopPropagation()} style={{ width: 520, background: 'var(--bg-elev)', border: '1px solid var(--border)', borderRadius: 10, boxShadow: 'var(--shadow-pop)', overflow: 'hidden' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px', borderBottom: '1px solid var(--border-subtle)' }}>
              <Icon name="search" size={15} />
              <input autoFocus placeholder="Search trials, playbooks, automations…" style={{ flex: 1, border: 'none', outline: 'none', background: 'transparent', color: 'var(--text)', fontSize: 14, fontFamily: 'inherit' }} />
              <span className="kbd">esc</span>
            </div>
            <div style={{ padding: 8, maxHeight: 360, overflowY: 'auto' }}>
              <div style={{ fontSize: 10.5, textTransform: 'uppercase', color: 'var(--text-faint)', padding: '6px 10px', fontWeight: 600, letterSpacing: '0.06em' }}>Trials</div>
              {ACCOUNTS.slice(0, 6).map((a) => (
                <div key={a.id} className="nav-item" onClick={() => { openAccount(a); setCmdK(false); }} style={{ padding: '8px 10px' }}>
                  <div className={'avatar sm ' + avatarColor(a.id)}>{initials(a.name)}</div>
                  <span style={{ flex: 1 }}>{a.name}</span>
                  <StagePill stage={a.stage} />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Toasts */}
      <div className="toast-stack">
        {toasts.map((t) => (
          <div key={t.id} className="toast"><Icon name="check" size={14} className="check-mark" />{t.text}</div>
        ))}
      </div>
    </div>
  );
};

export default Workspace;
