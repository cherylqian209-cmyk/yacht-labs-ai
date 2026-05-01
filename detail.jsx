// Trial detail slide-over panel
const TrialDetail = ({ account, open, onClose, onToast }) => {
  if (!account) return null;

  const remaining = account.trialLength - account.trialDay;
  const reasonClass =
    account.status === 'at-risk' || account.status === 'expired'
      ? 'risk'
      : account.status === 'sales-assist'
      ? 'warn'
      : '';

  // Synthesize a per-account event timeline from the account
  const tl = (() => {
    const items = [];
    items.push({
      kind: 'sync',
      time: 'Day 0',
      text: <span>Trial signup from <b>{account.domain}</b> · routed to <b>{account.owner}</b></span>,
    });
    items.push({
      kind: 'sync',
      time: 'Day 0',
      text: <span>Enriched company → ICP score <b>{account.icp}</b> ({account.industry}, {account.employees} employees)</span>,
    });
    if (account.seats > 1) {
      items.push({
        kind: 'flag',
        time: `Day ${Math.max(1, account.trialDay - 4)}`,
        text: <span><b>{account.seats - 1}</b> teammates invited — multi-seat signal</span>,
      });
    }
    if (account.activation >= 50) {
      items.push({
        kind: 'flag',
        time: `Day ${Math.max(2, account.trialDay - 3)}`,
        text: <span>Activation milestone hit — score reached <b>{account.activation}</b></span>,
      });
    } else if (account.trialDay > 2) {
      items.push({
        kind: 'email',
        time: `Day ${Math.max(2, account.trialDay - 3)}`,
        text: <span>Sent activation guide — no event in 48h</span>,
      });
    }
    if (account.intent >= 70) {
      items.push({
        kind: 'flag',
        time: `Day ${Math.max(3, account.trialDay - 2)}`,
        text: <span>Marked <b>high intent</b> — pricing viewed, multi-seat, integration connected</span>,
      });
    }
    if (account.status === 'sales-assist') {
      items.push({
        kind: 'assist',
        time: `Day ${account.trialDay - 1}`,
        text: <span>Sales assist recommended — assigned to <b>{account.owner}</b></span>,
      });
    }
    if (account.status === 'converted') {
      items.push({
        kind: 'convert',
        time: `Day ${account.trialDay}`,
        text: <span>Trial converted — <b>${account.mrr.toLocaleString()} ARR</b> annual plan</span>,
      });
    }
    if (account.status === 'at-risk') {
      items.push({
        kind: 'email',
        time: `Day ${account.trialDay - 1}`,
        text: <span>Rescue sequence opened — day 1 of 3</span>,
      });
    }
    if (account.status === 'expired') {
      items.push({
        kind: 'expire',
        time: `Day ${account.trialDay}`,
        text: <span>Trial expired — routed to win-back sequence</span>,
      });
    }
    return items.reverse();
  })();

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
            <button className="icon-btn" onClick={onClose} title="Close">
              <Icon name="chevron-right" size={15} />
            </button>
          </div>
          <h2 className="detail-name">
            <span className={'avatar ' + avatarColor(account.id)}>{initials(account.name)}</span>
            {account.name}
            <StagePill stage={account.stage} />
          </h2>
          <div className="detail-meta">
            <span>{account.industry}</span>
            <span className="dot">·</span>
            <span>{account.employees} employees</span>
            <span className="dot">·</span>
            <span>{account.seats} seats invited</span>
            <span className="dot">·</span>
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
              <div className={'meter-bar ' + (account.activation < 30 ? 'risk' : account.activation < 60 ? 'warn' : '')}>
                <i style={{ width: account.activation + '%' }} />
              </div>
            </div>
            <div className="detail-score">
              <div className="l">Intent</div>
              <div className="v">{account.intent}<span style={{ fontSize: 11, color: 'var(--text-faint)' }}>/100</span></div>
              <div className={'meter-bar ' + (account.intent < 30 ? 'muted' : '')}>
                <i style={{ width: account.intent + '%' }} />
              </div>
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
            <div
              style={{
                border: '1px solid var(--border)',
                borderRadius: 8,
                padding: 12,
                background: 'var(--bg-sunken)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <Icon name="sparkle" size={13} />
                <b style={{ fontSize: 12.5 }}>
                  {account.status === 'high-intent' || account.status === 'sales-assist'
                    ? `Loop in ${account.owner} for a 1:1 onboarding call`
                    : account.status === 'at-risk'
                    ? 'Send personal rescue email from account owner'
                    : account.status === 'converted'
                    ? 'Schedule expansion check-in at day 30'
                    : 'Hold — Yacht Labs will continue to monitor'}
                </b>
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-subtle)', lineHeight: 1.55 }}>
                Based on activation trajectory and {account.signals.join(', ').toLowerCase()}.
              </div>
              <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
                <button className="btn accent sm" onClick={() => onToast(`Action queued for ${account.name}`)}>
                  <Icon name="check" size={12} /> Approve
                </button>
                <button className="btn sm" onClick={() => onToast('Snoozed 1 day')}>Snooze</button>
                <button className="btn ghost sm" onClick={() => onToast('Reasoning expanded')}>Why?</button>
              </div>
            </div>
          </section>

          <section>
            <h4>Signals</h4>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {account.signals.map((s) => (
                <span key={s} className="pill">
                  <span className="pill-dot" style={{ background: 'var(--accent)' }} />
                  {s}
                </span>
              ))}
            </div>
          </section>

          <section>
            <h4>Key events</h4>
            <div className="timeline">
              {tl.map((it, i) => (
                <div key={i} className="timeline-item">
                  <div className={'feed-icon ' + it.kind}>
                    <Icon name={FEED_ICON_MAP[it.kind] || 'dot'} size={11} />
                  </div>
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
          <button className="btn ghost" onClick={() => onToast('Opened HubSpot record')}>
            <Icon name="sync" size={13} /> Open in HubSpot
          </button>
          <button className="btn" onClick={() => onToast('Note added to account')}>
            <Icon name="mail" size={13} /> Email contact
          </button>
          <button className="btn primary" onClick={() => onToast(`Sales assist routed for ${account.name}`)}>
            <Icon name="phone" size={13} /> Route sales assist
          </button>
        </div>
      </aside>
    </>
  );
};

window.TrialDetail = TrialDetail;
