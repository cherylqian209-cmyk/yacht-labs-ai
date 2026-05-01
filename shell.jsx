// Sidebar nav + topbar shell
const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
  { id: 'trials', label: 'Trials', icon: 'trials', count: 47 },
  { id: 'playbooks', label: 'Playbooks', icon: 'playbooks' },
  { id: 'automations', label: 'Automations', icon: 'automations' },
  { id: 'alerts', label: 'Alerts', icon: 'alerts', dot: true },
  { id: 'reports', label: 'Reports', icon: 'reports' },
];

const Sidebar = ({ active, onNav }) => {
  return (
    <aside className="sidebar">
      <div className="sidebar-head">
        <div className="brand">
          <div className="brand-mark">
            <Icon name="logo" size={14} strokeWidth={2.2} />
          </div>
          <div className="workspace">
            <b>Yacht Labs</b>
            <span>Linear · Production</span>
          </div>
        </div>
      </div>

      <div className="sidebar-section">
        <div className="sidebar-label">Workspace</div>
        {NAV_ITEMS.map((it) => (
          <div
            key={it.id}
            className={'nav-item' + (active === it.id ? ' active' : '')}
            onClick={() => onNav(it.id)}
          >
            <Icon name={it.icon} size={15} />
            <span>{it.label}</span>
            {it.count != null && <span className="nav-count">{it.count}</span>}
            {it.dot && <span className="nav-dot" />}
          </div>
        ))}
      </div>

      <div className="sidebar-section">
        <div className="sidebar-label">Saved views</div>
        <div className="nav-item" onClick={() => onNav('trials')}>
          <Icon name="flame" size={15} />
          <span>High intent</span>
          <span className="nav-count">8</span>
        </div>
        <div className="nav-item" onClick={() => onNav('trials')}>
          <Icon name="warn" size={15} />
          <span>At risk</span>
          <span className="nav-count">5</span>
        </div>
        <div className="nav-item" onClick={() => onNav('trials')}>
          <Icon name="check-circle" size={15} />
          <span>Converted (30d)</span>
          <span className="nav-count">35</span>
        </div>
      </div>

      <div className="sidebar-foot">
        <div
          className="nav-item"
          onClick={() => onNav('settings')}
          style={{ marginBottom: 4 }}
        >
          <Icon name="settings" size={15} />
          <span>Settings</span>
        </div>
        <div className="user-card">
          <div className="avatar">PS</div>
          <div className="user-info">
            <b>Priya Shah</b>
            <span>Growth lead</span>
          </div>
          <Icon name="chevron-down" size={14} />
        </div>
      </div>
    </aside>
  );
};

const Topbar = ({ onCmdK, onToast }) => {
  return (
    <div className="topbar">
      <div className="crumb">
        <Icon name="dashboard" size={14} />
        <b>Dashboard</b>
        <span style={{ color: 'var(--text-faint)' }}>· Last 14 days</span>
      </div>
      <div className="topbar-spacer" />
      <button className="searchbar" onClick={onCmdK}>
        <Icon name="search" size={14} />
        <span>Search trials, accounts, playbooks…</span>
        <span className="kbd">⌘K</span>
      </button>
      <button
        className="icon-btn"
        title="Notifications"
        onClick={() => onToast('3 new alerts pinned to right rail')}
      >
        <Icon name="alerts" size={15} />
        <span className="badge" />
      </button>
      <button
        className="btn"
        onClick={() => onToast('Opening trial filters…')}
      >
        <Icon name="filter" size={13} />
        <span>Filter</span>
      </button>
      <button
        className="btn primary"
        onClick={() => onToast('New playbook draft started')}
      >
        <Icon name="plus" size={13} />
        <span>New playbook</span>
      </button>
    </div>
  );
};

window.Sidebar = Sidebar;
window.Topbar = Topbar;
