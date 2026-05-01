// Hot accounts, at-risk lists, activity feed, alerts/digest right rail

const initials = (name) =>
  name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

const avatarColor = (id) => {
  const c = ['emerald', 'blue', 'amber', 'violet', 'rose', 'slate'];
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return c[h % c.length];
};

const StagePill = ({ stage }) => {
  const map = {
    'high-intent': { label: 'High intent', cls: 'high-intent' },
    activated: { label: 'Activated', cls: 'activated' },
    qualified: { label: 'Qualified', cls: 'qualified' },
    'at-risk': { label: 'At risk', cls: 'at-risk' },
    'sales-assist': { label: 'Sales assist', cls: 'sales-assist' },
    converted: { label: 'Converted', cls: 'converted' },
    expired: { label: 'Expired', cls: 'expired' },
  };
  const m = map[stage] || { label: stage, cls: '' };
  return (
    <span className={'pill ' + m.cls}>
      <span className="pill-dot" />
      {m.label}
    </span>
  );
};

const ScorePip = ({ k, v, type }) => (
  <span className={'score-pip ' + (type || '')}>
    <span className="key">{k}</span>
    {v}
  </span>
);

const HotAccounts = ({ accounts, onOpen }) => {
  const list = accounts
    .filter((a) => a.status === 'high-intent' || a.status === 'sales-assist')
    .sort((a, b) => b.intent - a.intent)
    .slice(0, 5);
  return (
    <div className="card">
      <div className="card-head">
        <h3 className="card-title">
          <Icon name="flame" size={14} />
          Accounts close to conversion
          <span className="count-pill">{list.length}</span>
        </h3>
        <div className="card-actions">
          <button className="btn ghost sm" onClick={() => onOpen(list[0])}>
            View all
            <Icon name="chevron-right" size={12} />
          </button>
        </div>
      </div>
      <div className="acct-list">
        {list.map((a) => (
          <div key={a.id} className="acct-row" onClick={() => onOpen(a)}>
            <div className={'avatar sm ' + avatarColor(a.id)}>
              {initials(a.name)}
            </div>
            <div className="acct-name">
              <b>{a.name}</b>
              <div className="acct-meta">
                <span>{a.industry}</span>
                <span className="dot">·</span>
                <span>Day {a.trialDay}/{a.trialLength}</span>
                <span className="dot">·</span>
                <span>{a.seats} seats</span>
              </div>
            </div>
            <div className="acct-scores">
              <ScorePip k="ICP" v={a.icp} />
              <ScorePip k="ACT" v={a.activation} type={a.activation > 70 ? 'hot' : ''} />
              <ScorePip k="INT" v={a.intent} type="hot" />
            </div>
            <div className="acct-cta">
              <StagePill stage={a.stage} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const AtRisk = ({ accounts, onOpen }) => {
  const list = accounts
    .filter((a) => a.status === 'at-risk')
    .sort((a, b) => a.trialLength - a.trialDay - (b.trialLength - b.trialDay))
    .slice(0, 5);
  return (
    <div className="card">
      <div className="card-head">
        <h3 className="card-title">
          <Icon name="warn" size={14} />
          Trials needing attention
          <span className="count-pill">{list.length}</span>
        </h3>
        <div className="card-actions">
          <button className="btn ghost sm" onClick={() => list[0] && onOpen(list[0])}>
            View all
            <Icon name="chevron-right" size={12} />
          </button>
        </div>
      </div>
      <div className="acct-list">
        {list.length === 0 ? (
          <div style={{ padding: '24px 14px', textAlign: 'center', color: 'var(--text-subtle)', fontSize: 12.5 }}>
            <Icon name="check-circle" size={20} className="" />
            <div style={{ marginTop: 6 }}>No at-risk trials right now.</div>
            <div style={{ color: 'var(--text-faint)', fontSize: 11.5 }}>
              Yacht Labs will surface trials here as activation slips.
            </div>
          </div>
        ) : (
          list.map((a) => {
            const remaining = a.trialLength - a.trialDay;
            return (
              <div key={a.id} className="acct-row" onClick={() => onOpen(a)}>
                <div className={'avatar sm ' + avatarColor(a.id)}>
                  {initials(a.name)}
                </div>
                <div className="acct-name">
                  <b>{a.name}</b>
                  <div className="acct-meta">
                    <span>{a.reason}</span>
                  </div>
                </div>
                <div className="acct-scores">
                  <ScorePip k="ACT" v={a.activation} type="risk" />
                  <ScorePip k="d" v={remaining} type={remaining <= 2 ? 'risk' : 'warn'} />
                </div>
                <div className="acct-cta">
                  <span style={{ fontSize: 11, color: 'var(--text-subtle)' }}>
                    Last seen {a.lastActivity}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

const FEED_ICON_MAP = {
  flag: 'flame',
  assist: 'phone',
  email: 'mail',
  convert: 'check-circle',
  demo: 'people',
  sync: 'sync',
  expire: 'expire',
  suppress: 'check',
};

const ActivityFeed = ({ activity, onOpenAccount }) => (
  <div className="card">
    <div className="card-head">
      <h3 className="card-title">
        Activity
        <span className="card-sub">today · what Yacht Labs did</span>
      </h3>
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
          <div
            key={i}
            className="feed-row"
            onClick={() => onOpenAccount(row.account)}
          >
            <div className={'feed-icon ' + row.kind}>
              <Icon name={FEED_ICON_MAP[row.kind] || 'dot'} size={12} />
            </div>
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

const RightRail = ({ alerts, digest, onAlertClick }) => (
  <div className="right-rail">
    <div>
      <div className="rail-section-head">
        <Icon name="sparkle" size={12} />
        Daily digest
        <span className="count-pill">{digest.date}</span>
      </div>
      <div className="digest">
        <div className="digest-head">
          <b>What Yacht Labs did today</b>
          <span>9:00 AM</span>
        </div>
        <div className="digest-stats">
          {digest.items.map((it) => (
            <div key={it.label} className="digest-stat">
              <span>{it.label}</span>
              <b>{it.value}</b>
            </div>
          ))}
        </div>
        <div className="digest-summary">{digest.summary}</div>
      </div>
    </div>

    <div>
      <div className="rail-section-head">
        Needs human review
        <span className="count-pill">{alerts.length}</span>
      </div>
      {alerts.map((a) => (
        <div key={a.id} className="alert" onClick={() => onAlertClick(a)}>
          <div className="alert-row">
            <span className={'alert-sev ' + a.severity} />
            <span className="alert-account">{a.account}</span>
            <span className="alert-time">now</span>
          </div>
          <div className="alert-title">{a.title}</div>
          <div className="alert-detail">{a.detail}</div>
          <div className="alert-cta">
            <span className="link">
              {a.cta}
              <Icon name="chevron-right" size={11} />
            </span>
          </div>
        </div>
      ))}
    </div>
  </div>
);

window.HotAccounts = HotAccounts;
window.AtRisk = AtRisk;
window.ActivityFeed = ActivityFeed;
window.RightRail = RightRail;
window.StagePill = StagePill;
window.ScorePip = ScorePip;
window.initials = initials;
window.avatarColor = avatarColor;
