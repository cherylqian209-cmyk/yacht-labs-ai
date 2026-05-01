// Main App + dashboard composition
const { useState, useEffect, useCallback } = React;

const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
  "theme": "light"
}/*EDITMODE-END*/;

const App = () => {
  const data = window.AGENTN_DATA;
  const [tweaks, setTweak] = useTweaks(TWEAK_DEFAULTS);
  const [active, setActive] = useState('dashboard');
  const [currentAccount, setCurrentAccount] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [activeKpi, setActiveKpi] = useState('active');
  const [toasts, setToasts] = useState([]);
  const [cmdK, setCmdK] = useState(false);

  // Apply theme to <html>
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', tweaks.theme || 'light');
  }, [tweaks.theme]);

  const pushToast = useCallback((text) => {
    const id = Math.random().toString(36).slice(2, 8);
    setToasts((t) => [...t, { id, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2400);
  }, []);

  const openAccountById = useCallback(
    (idOrName) => {
      const a =
        data.accounts.find((x) => x.id === idOrName) ||
        data.accounts.find((x) => x.name === idOrName);
      if (a) {
        setCurrentAccount(a);
        setDetailOpen(true);
      }
    },
    [data.accounts]
  );

  const openAccount = useCallback((a) => {
    if (typeof a === 'string') return openAccountById(a);
    setCurrentAccount(a);
    setDetailOpen(true);
  }, [openAccountById]);

  const handleAlert = useCallback((alert) => {
    openAccountById(alert.account);
  }, [openAccountById]);

  // ⌘K handler
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setCmdK((v) => !v);
      }
      if (e.key === 'Escape') {
        setDetailOpen(false);
        setCmdK(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="app">
      <Sidebar active={active} onNav={(id) => { setActive(id); pushToast(`Switched to ${id}`); }} />

      <div className="main">
        <Topbar onCmdK={() => setCmdK(true)} onToast={pushToast} />

        <div className="content">
          <div className="main-col">
            <div className="page-head">
              <div>
                <h1 className="page-title">Trial control room</h1>
                <div className="page-sub">
                  Friday, May 1 · {data.accounts.filter(a => !['converted','expired'].includes(a.status)).length} live trials · 4 need human review
                </div>
              </div>
              <div className="page-actions">
                <div className="segmented">
                  <button>Today</button>
                  <button className="on">14d</button>
                  <button>30d</button>
                  <button>90d</button>
                </div>
                <button className="btn" onClick={() => pushToast('Exported CSV')}>
                  Export
                </button>
                <button className="btn primary" onClick={() => pushToast('Daily digest delivered to #growth')}>
                  <Icon name="send" size={13} /> Send digest
                </button>
              </div>
            </div>

            <KpiStrip kpis={data.kpis} active={activeKpi} onSelect={setActiveKpi} />

            <div className="grid-2">
              <Funnel funnel={data.funnel} />
              <HotAccounts accounts={data.accounts} onOpen={openAccount} />
            </div>

            <div className="grid-2">
              <AtRisk accounts={data.accounts} onOpen={openAccount} />
              <ActivityFeed activity={data.activity} onOpenAccount={openAccountById} />
            </div>

            <div style={{ fontSize: 11, color: 'var(--text-faint)', textAlign: 'center', padding: '20px 0 0' }}>
              Trials watched continuously · synced from HubSpot, Stripe, and product events · last refresh 2m ago
            </div>
          </div>

          <RightRail
            alerts={data.alerts}
            digest={data.digest}
            onAlertClick={handleAlert}
          />
        </div>
      </div>

      <TrialDetail
        account={currentAccount}
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        onToast={pushToast}
      />

      {/* Tweaks */}
      <TweaksPanel title="Tweaks">
        <TweakSection title="Appearance">
          <TweakRadio
            label="Theme"
            value={tweaks.theme}
            options={[
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
            ]}
            onChange={(v) => setTweak('theme', v)}
          />
        </TweakSection>
      </TweaksPanel>

      {/* ⌘K palette */}
      {cmdK && (
        <div
          onClick={() => setCmdK(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(10, 12, 16, 0.4)',
            backdropFilter: 'blur(2px)',
            zIndex: 60,
            display: 'grid',
            placeItems: 'start center',
            paddingTop: '14vh',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 520,
              background: 'var(--bg-elev)',
              border: '1px solid var(--border)',
              borderRadius: 10,
              boxShadow: 'var(--shadow-pop)',
              overflow: 'hidden',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px', borderBottom: '1px solid var(--border-subtle)' }}>
              <Icon name="search" size={15} />
              <input
                autoFocus
                placeholder="Search trials, playbooks, automations…"
                style={{
                  flex: 1,
                  border: 'none',
                  outline: 'none',
                  background: 'transparent',
                  color: 'var(--text)',
                  fontSize: 14,
                  fontFamily: 'inherit',
                }}
              />
              <span className="kbd">esc</span>
            </div>
            <div style={{ padding: 8, maxHeight: 360, overflowY: 'auto' }}>
              <div style={{ fontSize: 10.5, textTransform: 'uppercase', color: 'var(--text-faint)', padding: '6px 10px', fontWeight: 600, letterSpacing: '0.06em' }}>
                Trials
              </div>
              {data.accounts.slice(0, 6).map((a) => (
                <div
                  key={a.id}
                  className="nav-item"
                  onClick={() => { openAccount(a); setCmdK(false); }}
                  style={{ padding: '8px 10px' }}
                >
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
          <div key={t.id} className="toast">
            <Icon name="check" size={14} className="check-mark" />
            {t.text}
          </div>
        ))}
      </div>
    </div>
  );
};

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
