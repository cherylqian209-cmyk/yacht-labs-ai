import React from 'react';
import Icon from './icons';

const trialRows = [
  { account: 'Acme Robotics', phase: 'Day 9/14', users: '6 seats', score: 92, action: 'High intent' },
  { account: 'Orbit Financial', phase: 'Day 10/14', users: '9 seats', score: 88, action: 'Sales assist' },
  { account: 'Helio Energy', phase: 'Day 8/14', users: '4 seats', score: 83, action: 'High intent' },
  { account: 'Kestrel Data', phase: 'Day 6/14', users: '3 seats', score: 72, action: 'Monitor' },
  { account: 'Modulo Inc', phase: 'Day 12/14', users: '2 seats', score: 61, action: 'Rescue' },
];

const TrialControlRoom: React.FC = () => {
  return (
    <main className="tcr">
      <header className="tcr-header">
        <div className="tcr-brand"><Icon name="logo" size={16} strokeWidth={2.3} /> Agentn · Trial Control Room</div>
        <div className="tcr-header-actions">
          <button className="btn">Export</button>
          <button className="btn primary">Start playbook</button>
        </div>
      </header>

      <section className="tcr-kpis">
        {[
          ['Active trials', '47', '+6 this week'],
          ['Activation rate', '62%', '+4.1 pts'],
          ['High intent', '12', '3 need assist'],
          ['Trial → paid', '28%', '+2.3 pts'],
        ].map(([label, value, sub]) => (
          <article key={label} className="tcr-kpi">
            <span>{label}</span>
            <strong>{value}</strong>
            <em>{sub}</em>
          </article>
        ))}
      </section>

      <section className="tcr-grid">
        <article className="tcr-panel">
          <div className="tcr-panel-head">
            <h2>Prioritized accounts</h2>
            <span className="pill high-intent"><span className="pill-dot" />Sorted by conversion score</span>
          </div>
          <p>Scores blend ICP fit, activation events, and intent signals in real-time.</p>
          <div className="tcr-table">
            {trialRows.map((row) => (
              <div className="tcr-row" key={row.account}>
                <div>
                  <b>{row.account}</b>
                  <span>{row.phase} · {row.users}</span>
                </div>
                <div className="score">{row.score}</div>
                <div className="tag">{row.action}</div>
              </div>
            ))}
          </div>
        </article>

        <aside className="tcr-panel">
          <h3>Recommended actions</h3>
          <ul className="tcr-actions">
            <li><Icon name="phone" size={12} /> Route Orbit Financial to AE (expires in 4d)</li>
            <li><Icon name="mail" size={12} /> Send rescue sequence to inactive day-11 trials</li>
            <li><Icon name="check-circle" size={12} /> Sync converted accounts to HubSpot lifecycle</li>
          </ul>
          <a className="btn primary" href="#">Apply all safe automations</a>
        </aside>
      </section>

      <section className="tcr-lower-grid">
        <article className="tcr-panel">
          <h3>Conversion funnel · last 30 days</h3>
          {[
            ['Signups', 312, 100],
            ['Qualified', 198, 63],
            ['Activated', 122, 39],
            ['High intent', 54, 17],
            ['Converted', 35, 11],
          ].map(([label, value, pct]) => (
            <div className="tcr-funnel-row" key={String(label)}>
              <span>{label}</span>
              <div className="meter"><i style={{ width: `${pct}%` }} /></div>
              <b>{String(value)}</b>
            </div>
          ))}
        </article>

        <article className="tcr-panel">
          <h3>Live activity</h3>
          <div className="tcr-activity">
            <div><Icon name="flame" size={12} /> Acme Robotics flagged high intent after Salesforce connect.</div>
            <div><Icon name="mail" size={12} /> Activation guide sent to Kestrel Data teammate #3.</div>
            <div><Icon name="check-circle" size={12} /> FrameOps converted to Pro Annual ($1,188 ARR).</div>
          </div>
        </article>
      </section>
    </main>
  );
};

export default TrialControlRoom;
