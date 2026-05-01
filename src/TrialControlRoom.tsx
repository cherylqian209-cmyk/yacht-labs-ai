import React from 'react';
import Icon from './icons';

const TrialControlRoom: React.FC = () => {
  return (
    <main className="tcr">
      <header className="tcr-header">
        <div className="tcr-brand"><Icon name="logo" size={16} strokeWidth={2.3} /> Agentn</div>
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
          <h2>Trial control room</h2>
          <p>Prioritized accounts ranked by ICP fit, activation, and buying intent.</p>
          <div className="tcr-table">
            {[
              ['Acme Robotics', 'Day 9/14', '92', 'High intent'],
              ['Orbit Financial', 'Day 10/14', '88', 'Sales assist'],
              ['Helio Energy', 'Day 8/14', '83', 'High intent'],
              ['Kestrel Data', 'Day 6/14', '72', 'Monitor'],
            ].map((row) => (
              <div className="tcr-row" key={row[0]}>
                <div><b>{row[0]}</b><span>{row[1]}</span></div>
                <div className="score">{row[2]}</div>
                <div className="tag">{row[3]}</div>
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
    </main>
  );
};

export default TrialControlRoom;
