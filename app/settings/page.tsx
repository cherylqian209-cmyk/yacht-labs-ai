'use client';

import { useEffect, useMemo, useState } from 'react';

type ApiKeyItem = {
  id: string;
  name: string;
  prefix: string;
  createdAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
};

type Bootstrap = {
  user: { id: string; email?: string; name?: string };
  billing: {
    plan: 'FREE' | 'PRO';
    status: string;
    currentPeriodEnd: string | null;
    cancelAtPeriodEnd: boolean;
  };
  keys: ApiKeyItem[];
  usage: { requestCount: number; tokensUsed: number };
};

const tabs = ['Profile', 'Billing', 'API Keys', 'Usage', 'Security'] as const;

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<(typeof tabs)[number]>('API Keys');
  const [data, setData] = useState<Bootstrap | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState('Default key');
  const [mode, setMode] = useState<'live' | 'test'>('live');
  const [newKey, setNewKey] = useState<string | null>(null);

  async function load() {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/settings/bootstrap');
      if (!res.ok) throw new Error('Unable to load settings');
      setData(await res.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function createKey() {
    const res = await fetch('/api/keys/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, mode }),
    });
    const payload = await res.json();
    if (!res.ok) {
      alert(payload.error || 'Failed to create key');
      return;
    }
    setNewKey(payload.key);
    await load();
  }

  async function revokeKey(keyId: string) {
    const res = await fetch('/api/keys/revoke', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ keyId }),
    });
    if (!res.ok) return alert('Failed to revoke key');
    await load();
  }

  async function rotateKey(keyId: string) {
    const res = await fetch('/api/keys/rotate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ keyId, mode }),
    });
    const payload = await res.json();
    if (!res.ok) return alert(payload.error || 'Failed to rotate key');
    setNewKey(payload.key);
    await load();
  }

  async function openBillingPortal() {
    const res = await fetch('/api/billing/portal');
    const payload = await res.json();
    if (!res.ok) return alert(payload.error || 'Unable to open portal');
    window.location.href = payload.url;
  }

  const activeKeys = useMemo(() => data?.keys.filter((key) => !key.revokedAt).length ?? 0, [data]);

  return (
    <main className="settings-shell">
      <header style={{ marginBottom: 28 }}>
        <h1 style={{ margin: 0 }}>Settings</h1>
        <p style={{ marginTop: 8, color: '#93a0be' }}>Manage profile, API keys, billing, usage, and account security.</p>
      </header>

      <section className="settings-grid">
        <aside style={{ border: '1px solid #1f2638', borderRadius: 14, background: '#101523', padding: 12, height: 'fit-content' }}>
          {tabs.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              style={{
                width: '100%',
                textAlign: 'left',
                padding: '12px 14px',
                borderRadius: 10,
                marginBottom: 6,
                border: '1px solid transparent',
                background: activeTab === tab ? '#1a2340' : 'transparent',
                color: activeTab === tab ? '#fff' : '#93a0be',
                cursor: 'pointer',
              }}
            >
              {tab}
            </button>
          ))}
        </aside>

        <div style={{ border: '1px solid #1f2638', borderRadius: 14, background: '#101523', padding: 20 }}>
          {loading && <p>Loading…</p>}
          {error && <p style={{ color: '#ff8fa3' }}>{error}</p>}

          {!loading && data && activeTab === 'Profile' && (
            <section>
              <h2>Profile</h2>
              <p>Email: {data.user.email || '—'}</p>
              <p>Name: {data.user.name || '—'}</p>
            </section>
          )}

          {!loading && data && activeTab === 'Billing' && (
            <section>
              <h2>Billing</h2>
              <p>Current plan: <strong>{data.billing.plan}</strong></p>
              <p>Status: {data.billing.status}</p>
              <p>Renewal: {data.billing.currentPeriodEnd ? new Date(data.billing.currentPeriodEnd).toLocaleDateString() : '—'}</p>
              <p>Cancel at period end: {data.billing.cancelAtPeriodEnd ? 'Yes' : 'No'}</p>
              <p>Usage summary: {data.usage.requestCount} requests · {data.usage.tokensUsed} tokens</p>
              <button onClick={openBillingPortal} style={buttonStyle}>Manage billing</button>
            </section>
          )}

          {!loading && data && activeTab === 'API Keys' && (
            <section>
              <h2>API Keys</h2>
              <p style={{ color: '#93a0be' }}>Active keys: {activeKeys} / {data.billing.plan === 'PRO' ? 10 : 1}</p>

              <div style={{ display: 'flex', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Key name" style={inputStyle} />
                <select value={mode} onChange={(e) => setMode(e.target.value as 'live' | 'test')} style={inputStyle}>
                  <option value="live">Live</option>
                  <option value="test">Test</option>
                </select>
                <button onClick={createKey} style={buttonStyle}>Create key</button>
              </div>

              {newKey && (
                <div style={{ border: '1px solid #2f3d67', background: '#111a31', padding: 12, borderRadius: 10, marginBottom: 14 }}>
                  <strong>Copy this key now — it will only be shown once:</strong>
                  <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{newKey}</pre>
                  <button onClick={() => navigator.clipboard.writeText(newKey)} style={buttonStyle}>Copy key</button>
                </div>
              )}

              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      {['Name', 'Prefix', 'Created', 'Last used', 'Status', 'Actions'].map((h) => (
                        <th key={h} style={{ textAlign: 'left', borderBottom: '1px solid #222b42', padding: '10px 8px' }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.keys.map((key) => (
                      <tr key={key.id}>
                        <td style={tdStyle}>{key.name}</td>
                        <td style={tdStyle}>{key.prefix}</td>
                        <td style={tdStyle}>{new Date(key.createdAt).toLocaleDateString()}</td>
                        <td style={tdStyle}>{key.lastUsedAt ? new Date(key.lastUsedAt).toLocaleString() : 'Never'}</td>
                        <td style={tdStyle}>{key.revokedAt ? 'Revoked' : 'Active'}</td>
                        <td style={tdStyle}>
                          {!key.revokedAt && (
                            <div style={{ display: 'flex', gap: 8 }}>
                              <button onClick={() => revokeKey(key.id)} style={buttonStyle}>Revoke</button>
                              <button onClick={() => rotateKey(key.id)} style={buttonStyle}>Rotate</button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {!loading && data && activeTab === 'Usage' && (
            <section>
              <h2>Usage</h2>
              <p>Total requests: {data.usage.requestCount}</p>
              <p>Total tokens: {data.usage.tokensUsed}</p>
            </section>
          )}

          {!loading && data && activeTab === 'Security' && (
            <section>
              <h2>Security</h2>
              <p>Email: {data.user.email || '—'}</p>
              <p>Sign in method: OAuth (NextAuth)</p>
              <p>Recent sessions: coming soon</p>
              <button style={{ ...buttonStyle, background: '#472132', color: '#ffd3df' }} onClick={() => alert('Delete account flow placeholder')}>
                Delete account
              </button>
            </section>
          )}
        </div>
      </section>
    </main>
  );
}

const buttonStyle: React.CSSProperties = {
  border: '1px solid #303b5c',
  background: '#1a2340',
  color: '#e7eaff',
  padding: '8px 12px',
  borderRadius: 10,
  cursor: 'pointer',
};

const inputStyle: React.CSSProperties = {
  border: '1px solid #303b5c',
  background: '#090d19',
  color: '#e7eaff',
  borderRadius: 10,
  padding: '8px 12px',
};

const tdStyle: React.CSSProperties = {
  borderBottom: '1px solid #1e2640',
  padding: '10px 8px',
};
