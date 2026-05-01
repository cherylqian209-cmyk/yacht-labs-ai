// Sparkline + small charts
const Sparkline = ({ values, height = 24, color = 'var(--accent)' }) => {
  if (!values || !values.length) return null;
  const w = 88;
  const h = height;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const step = w / (values.length - 1);
  const pts = values
    .map((v, i) => `${(i * step).toFixed(1)},${(h - ((v - min) / span) * (h - 4) - 2).toFixed(1)}`)
    .join(' ');
  const areaPts = `0,${h} ${pts} ${w},${h}`;
  return (
    <svg width="100%" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="kpi-spark">
      <defs>
        <linearGradient id={`sp-${color.replace(/\W/g, '')}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.18" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon
        points={areaPts}
        fill={`url(#sp-${color.replace(/\W/g, '')})`}
      />
      <polyline
        points={pts}
        fill="none"
        stroke={color}
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

const KpiStrip = ({ kpis, active, onSelect }) => (
  <div className="kpi-strip">
    {kpis.map((k) => {
      const goodDown = k.id === 'risk';
      const dirClass =
        k.deltaDir === 'up'
          ? 'up'
          : goodDown
          ? 'down good'
          : 'down';
      return (
        <div
          key={k.id}
          className={'kpi' + (active === k.id ? ' active' : '')}
          onClick={() => onSelect(k.id)}
        >
          <div className="kpi-label">{k.label}</div>
          <div className="kpi-row">
            <div className="kpi-value">{k.value}</div>
            <div className={'kpi-delta ' + dirClass}>
              <Icon
                name={k.deltaDir === 'up' ? 'arrow-up' : 'arrow-down'}
                size={11}
                strokeWidth={2}
              />
              {k.delta}
            </div>
          </div>
          <Sparkline
            values={k.spark}
            color={
              k.id === 'risk'
                ? 'var(--danger)'
                : k.id === 'rev' || k.id === 'conv' || k.id === 'activation' || k.id === 'hot'
                ? 'var(--accent)'
                : 'var(--info)'
            }
          />
          <div className="kpi-sub">{k.sub}</div>
        </div>
      );
    })}
  </div>
);

const Funnel = ({ funnel }) => {
  const max = funnel[0].value;
  const dropoffs = [];
  for (let i = 1; i < funnel.length; i++) {
    const drop = funnel[i - 1].value - funnel[i].value;
    dropoffs.push(drop);
  }
  return (
    <div className="card">
      <div className="card-head">
        <h3 className="card-title">
          Conversion flow
          <span className="card-sub">last 30 days</span>
        </h3>
        <div className="card-actions">
          <span className="count-pill">{funnel[0].value} signups</span>
          <button className="icon-btn" title="More">
            <Icon name="kebab" size={14} />
          </button>
        </div>
      </div>
      <div className="funnel">
        {funnel.map((row, i) => (
          <div key={row.id} className="funnel-row">
            <div className="funnel-label">{row.label}</div>
            <div className="funnel-bar-wrap">
              <div
                className="funnel-bar"
                style={{
                  width: `${(row.value / max) * 100}%`,
                  opacity: 0.5 + (1 - i / funnel.length) * 0.5,
                }}
              >
                {row.pct}%
              </div>
            </div>
            <div className="funnel-value num">{row.value}</div>
            <div className="funnel-pct">
              {i > 0 ? `−${dropoffs[i - 1]}` : ''}
            </div>
          </div>
        ))}
      </div>
      <div className="funnel-foot">
        <span>
          Biggest drop: <b>Qualified → Activated</b> · 76 trials lost
        </span>
        <span style={{ color: 'var(--accent-text)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <Icon name="sparkle" size={12} />
          2 playbooks suggested
        </span>
      </div>
    </div>
  );
};

window.Sparkline = Sparkline;
window.KpiStrip = KpiStrip;
window.Funnel = Funnel;
