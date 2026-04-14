import React, { useEffect, useMemo, useState } from 'react';
import {
  User,
  CreditCard,
  ShieldAlert,
  ArrowLeft,
  AlertCircle,
  KeyRound,
  Activity,
  Plus,
  Copy,
  RotateCw,
  Trash2,
  Loader2,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { auth } from '../firebase';
import { toast, Toaster } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import { DEFAULT_SETTINGS_SECTION, resolveSettingsSection, SETTINGS_SECTIONS, type SettingsSection } from '../lib/settingsSections';
import {
  cancelSubscription,
  createAccountDeletionRequest,
  createApiKey,
  createBillingPortalSession,
  fetchUsageSummary,
  listApiKeys,
  revokeApiKey,
  rotateApiKey,
  type ApiKeyRecord,
  type UsageSummary,
} from '../lib/settingsApi';

type AsyncState = 'idle' | 'loading' | 'success' | 'error';

const formatDate = (value: string | null) => (value ? new Date(value).toLocaleString() : '—');

export default function Settings({ profile }: { profile: any }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const [billingState, setBillingState] = useState<AsyncState>('idle');
  const [cancelState, setCancelState] = useState<AsyncState>('idle');

  const [usageState, setUsageState] = useState<AsyncState>('idle');
  const [usageError, setUsageError] = useState<string | null>(null);
  const [usage, setUsage] = useState<UsageSummary | null>(null);

  const [keysState, setKeysState] = useState<AsyncState>('idle');
  const [keysError, setKeysError] = useState<string | null>(null);
  const [keys, setKeys] = useState<ApiKeyRecord[]>([]);
  const [keyLabel, setKeyLabel] = useState('Primary key');
  const [newKeySecret, setNewKeySecret] = useState<string | null>(null);
  const [activeActionId, setActiveActionId] = useState<string | null>(null);

  const activeSection = resolveSettingsSection(searchParams.get('section'));
  const userId = auth.currentUser?.uid;
  const userEmail = auth.currentUser?.email || 'Unknown email';

  useEffect(() => {
    const currentSection = searchParams.get('section');
    if (!currentSection || !SETTINGS_SECTIONS.includes(currentSection as SettingsSection)) {
      setSearchParams(prev => {
        const next = new URLSearchParams(prev);
        next.set('section', DEFAULT_SETTINGS_SECTION);
        return next;
      }, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    if (!userId) return;
    if (activeSection === 'usage' && usageState === 'idle') {
      void loadUsage();
    }
    if (activeSection === 'api-keys' && keysState === 'idle') {
      void loadKeys();
    }
  }, [activeSection, userId]);

  const planLabel = useMemo(() => {
    if (profile?.plan === 'founder') return 'Founder (Lifetime)';
    if (profile?.isPro) return 'Pro Lab';
    return 'Free Tier';
  }, [profile]);

  const handleSectionChange = (section: SettingsSection) => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      next.set('section', section);
      return next;
    });
  };

  const loadUsage = async () => {
    if (!userId) return;
    setUsageState('loading');
    setUsageError(null);
    try {
      const nextUsage = await fetchUsageSummary(userId);
      setUsage(nextUsage);
      setUsageState('success');
    } catch (error: any) {
      setUsageState('error');
      setUsageError(error?.message || 'Failed to load usage data');
    }
  };

  const loadKeys = async () => {
    if (!userId) return;
    setKeysState('loading');
    setKeysError(null);
    try {
      const data = await listApiKeys(userId);
      setKeys(data);
      setKeysState('success');
    } catch (error: any) {
      setKeysState('error');
      setKeysError(error?.message || 'Failed to load API keys');
    }
  };

  const handleManageBilling = async () => {
    if (!userId) return;
    setBillingState('loading');
    try {
      const result = await createBillingPortalSession(userId);
      setBillingState('success');
      window.location.href = result.url;
    } catch (error: any) {
      setBillingState('error');
      toast.error(error?.message || 'Unable to open billing portal');
    }
  };

  const handleCancelSubscription = async () => {
    if (!userId) return;
    setCancelState('loading');
    try {
      const result = await cancelSubscription(userId);
      setCancelState('success');
      toast.success(result.message);
    } catch (error: any) {
      setCancelState('error');
      toast.error(error?.message || 'Unable to cancel subscription');
    }
  };

  const handleCreateApiKey = async () => {
    if (!userId || !keyLabel.trim()) return;
    setActiveActionId('create');
    try {
      const result = await createApiKey(userId, keyLabel.trim());
      setNewKeySecret(result.key);
      toast.success('API key generated. Copy it now — it will only be shown once.');
      await loadKeys();
    } catch (error: any) {
      toast.error(error?.message || 'Failed to create API key');
    } finally {
      setActiveActionId(null);
    }
  };

  const handleCopySecret = async () => {
    if (!newKeySecret) return;
    try {
      await navigator.clipboard.writeText(newKeySecret);
      toast.success('API key copied to clipboard');
    } catch {
      toast.error('Clipboard access failed. Please copy manually.');
    }
  };

  const handleRevoke = async (keyId: string) => {
    if (!userId) return;
    setActiveActionId(`revoke-${keyId}`);
    try {
      await revokeApiKey(userId, keyId);
      toast.success('API key revoked');
      await loadKeys();
    } catch (error: any) {
      toast.error(error?.message || 'Failed to revoke key');
    } finally {
      setActiveActionId(null);
    }
  };

  const handleRotate = async (item: ApiKeyRecord) => {
    if (!userId) return;
    setActiveActionId(`rotate-${item.id}`);
    try {
      const result = await rotateApiKey(userId, item.id, `${item.label} (rotated)`);
      setNewKeySecret(result.key);
      toast.success('API key rotated. Copy the new key now.');
      await loadKeys();
    } catch (error: any) {
      toast.error(error?.message || 'Failed to rotate key');
    } finally {
      setActiveActionId(null);
    }
  };

  const handleDeleteAccount = async () => {
    if (!userId) return;
    setIsDeleting(true);
    try {
      const result = await createAccountDeletionRequest(userId, auth.currentUser?.email);
      toast.success(result.message);
      setShowDeleteConfirm(false);
    } catch (error: any) {
      toast.error(error?.message || 'Failed to submit deletion request');
    } finally {
      setIsDeleting(false);
    }
  };

  const navItems: Array<{ id: SettingsSection; label: string; icon: React.ReactNode; description: string }> = [
    { id: 'profile', label: 'Profile', icon: <User size={16} />, description: 'Identity and account metadata' },
    { id: 'billing', label: 'Billing', icon: <CreditCard size={16} />, description: 'Plan, invoices, cancellation' },
    { id: 'api-keys', label: 'API Keys', icon: <KeyRound size={16} />, description: 'Provision and revoke access tokens' },
    { id: 'usage', label: 'Usage', icon: <Activity size={16} />, description: 'Consumption and activity totals' },
    { id: 'security', label: 'Security', icon: <ShieldAlert size={16} />, description: 'Account safety and destructive actions' },
  ];

  return (
    <div className="min-h-screen bg-[#050505] text-white font-sans px-4 md:px-6 py-6 md:py-8">
      <Toaster position="top-right" theme="dark" />
      <div className="max-w-7xl mx-auto space-y-8">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link
              to="/studio"
              className="w-10 h-10 bg-[#111111] border border-[#222222] rounded-lg flex items-center justify-center text-[#888888] hover:text-white hover:bg-[#1A1A1A] transition-all"
            >
              <ArrowLeft size={18} />
            </Link>
            <div>
              <h1 className="tech-label text-white text-2xl">Settings</h1>
              <p className="text-xs text-[#555555] font-mono uppercase tracking-widest">Yacht Labs workspace controls</p>
            </div>
          </div>
        </header>

        <div className="grid grid-cols-1 xl:grid-cols-[280px_minmax(0,1fr)] gap-6 items-start">
          <aside className="xl:sticky xl:top-6">
            <nav className="tech-panel p-3 space-y-1" aria-label="Settings sections">
              {navItems.map(item => {
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSectionChange(item.id)}
                    className={`w-full text-left p-3 rounded-lg border transition-all ${
                      isActive
                        ? 'bg-[#111111] border-[#2c2c2c] text-white'
                        : 'border-transparent hover:bg-[#0D0D0D] text-[#AAAAAA] hover:text-white'
                    }`}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <div className="flex items-center gap-3 text-xs font-mono uppercase tracking-widest">
                      {item.icon}
                      {item.label}
                    </div>
                    <p className="text-[11px] text-[#666666] mt-2 leading-relaxed">{item.description}</p>
                  </button>
                );
              })}
            </nav>
          </aside>

          <section className="space-y-6">
            {activeSection === 'profile' && (
              <div className="tech-panel p-6 md:p-8 space-y-6" role="region" aria-label="Profile settings">
                <h3 className="text-[10px] font-mono uppercase tracking-[0.3em] text-[#555555]">Profile</h3>
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="p-5 bg-[#080808] border border-[#222222] rounded-lg">
                    <p className="text-[10px] uppercase tracking-widest text-[#555555] font-mono">Email</p>
                    <p className="mt-2 text-sm text-white break-all">{userEmail}</p>
                  </div>
                  <div className="p-5 bg-[#080808] border border-[#222222] rounded-lg">
                    <p className="text-[10px] uppercase tracking-widest text-[#555555] font-mono">User ID</p>
                    <p className="mt-2 text-sm text-white break-all">{userId || 'Unavailable'}</p>
                  </div>
                  <div className="p-5 bg-[#080808] border border-[#222222] rounded-lg">
                    <p className="text-[10px] uppercase tracking-widest text-[#555555] font-mono">Plan</p>
                    <p className="mt-2 text-sm text-white">{planLabel}</p>
                  </div>
                  <div className="p-5 bg-[#080808] border border-[#222222] rounded-lg">
                    <p className="text-[10px] uppercase tracking-widest text-[#555555] font-mono">Account Status</p>
                    <p className="mt-2 text-sm text-[#2ECC40]">Active</p>
                  </div>
                </div>
              </div>
            )}

            {activeSection === 'billing' && (
              <div className="tech-panel p-6 md:p-8 space-y-6" role="region" aria-label="Billing settings">
                <h3 className="text-[10px] font-mono uppercase tracking-[0.3em] text-[#555555]">Billing</h3>
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="p-5 bg-[#080808] border border-[#222222] rounded-lg">
                    <p className="text-[10px] uppercase tracking-widest text-[#555555] font-mono">Current Plan</p>
                    <p className="mt-2 text-sm text-white">{planLabel}</p>
                    <p className="text-xs text-[#777777] mt-2">Manage billing details, payment methods, and invoices via Stripe portal.</p>
                  </div>
                  <div className="p-5 bg-[#080808] border border-[#222222] rounded-lg space-y-3">
                    <button
                      onClick={handleManageBilling}
                      disabled={!userId || billingState === 'loading'}
                      className="w-full px-4 py-2 bg-[#111111] border border-[#2a2a2a] rounded text-xs font-mono uppercase tracking-widest hover:bg-[#1B1B1B] disabled:opacity-50"
                    >
                      {billingState === 'loading' ? 'Loading portal…' : 'Manage Billing'}
                    </button>
                    <button
                      onClick={handleCancelSubscription}
                      disabled={!profile?.isPro || cancelState === 'loading'}
                      className="w-full px-4 py-2 bg-[#1a0b0b] border border-[#3d1616] text-[#ff7777] rounded text-xs font-mono uppercase tracking-widest hover:bg-[#2a1111] disabled:opacity-50"
                    >
                      {cancelState === 'loading' ? 'Cancelling…' : 'Cancel at Period End'}
                    </button>
                    {!profile?.isPro && <p className="text-xs text-[#666666]">Cancellation is available after upgrading to a paid plan.</p>}
                    {cancelState === 'success' && <p className="text-xs text-[#2ECC40]">Cancellation scheduled successfully.</p>}
                    {cancelState === 'error' && <p className="text-xs text-[#FF5555]">Cancellation failed. Please retry.</p>}
                  </div>
                </div>
              </div>
            )}

            {activeSection === 'api-keys' && (
              <div className="tech-panel p-6 md:p-8 space-y-6" role="region" aria-label="API key settings">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-[10px] font-mono uppercase tracking-[0.3em] text-[#555555]">API Keys</h3>
                    <p className="text-xs text-[#777777] mt-2">Create service keys for programmatic access. Secrets are shown once only.</p>
                  </div>
                  <button
                    onClick={loadKeys}
                    className="px-3 py-2 text-xs border border-[#2a2a2a] rounded bg-[#111111] hover:bg-[#1A1A1A]"
                  >
                    Refresh
                  </button>
                </div>

                <div className="p-4 bg-[#080808] border border-[#222222] rounded-lg grid md:grid-cols-[1fr_auto] gap-3">
                  <input
                    value={keyLabel}
                    onChange={e => setKeyLabel(e.target.value)}
                    placeholder="Key label"
                    className="bg-[#050505] border border-[#222222] rounded px-3 py-2 text-sm focus:outline-none focus:border-[#0074D9]"
                  />
                  <button
                    onClick={handleCreateApiKey}
                    disabled={!userId || !keyLabel.trim() || activeActionId === 'create'}
                    className="px-4 py-2 text-xs font-mono uppercase tracking-widest bg-[#111111] border border-[#2a2a2a] rounded hover:bg-[#1B1B1B] disabled:opacity-50 inline-flex items-center gap-2"
                  >
                    {activeActionId === 'create' ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} Create Key
                  </button>
                </div>

                {newKeySecret && (
                  <div className="p-4 bg-[#001327] border border-[#114477] rounded-lg">
                    <p className="text-[10px] font-mono uppercase tracking-widest text-[#7fb8ff]">New API key (copy now)</p>
                    <div className="mt-2 flex flex-col md:flex-row gap-2 md:items-center">
                      <code className="flex-1 text-xs break-all bg-[#020c16] border border-[#184a77] rounded px-3 py-2">{newKeySecret}</code>
                      <button onClick={handleCopySecret} className="px-3 py-2 text-xs border border-[#184a77] rounded inline-flex items-center gap-2 hover:bg-[#0a1a2b]"><Copy size={14} />Copy</button>
                    </div>
                  </div>
                )}

                {keysState === 'loading' && <p className="text-xs text-[#999999]">Loading API keys…</p>}
                {keysState === 'error' && (
                  <div className="p-4 border border-[#522] bg-[#190b0b] rounded text-xs text-[#ff9999] inline-flex items-center gap-2">
                    <XCircle size={14} /> {keysError || 'Failed to load API keys'}
                  </div>
                )}
                {keysState === 'success' && keys.length === 0 && (
                  <div className="p-4 border border-[#222222] bg-[#080808] rounded text-xs text-[#777777]">No API keys yet. Create your first key to enable API access.</div>
                )}

                {keys.length > 0 && (
                  <div className="space-y-3">
                    {keys.map(item => (
                      <div key={item.id} className="p-4 bg-[#080808] border border-[#222222] rounded-lg flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                        <div>
                          <p className="text-sm text-white">{item.label}</p>
                          <p className="text-xs text-[#777777] mt-1">{item.prefix}•••••••• • Created {formatDate(item.createdAt)} • Last used {formatDate(item.lastUsedAt)}</p>
                          <p className={`text-[10px] font-mono uppercase tracking-widest mt-2 ${item.status === 'active' ? 'text-[#2ECC40]' : 'text-[#FF7777]'}`}>
                            {item.status}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleRotate(item)}
                            disabled={item.status !== 'active' || !!activeActionId}
                            className="px-3 py-2 text-xs border border-[#2a2a2a] rounded hover:bg-[#121212] disabled:opacity-50 inline-flex items-center gap-2"
                          >
                            <RotateCw size={14} /> Rotate
                          </button>
                          <button
                            onClick={() => handleRevoke(item.id)}
                            disabled={item.status !== 'active' || !!activeActionId}
                            className="px-3 py-2 text-xs border border-[#3d1616] text-[#ff7777] rounded hover:bg-[#220f0f] disabled:opacity-50 inline-flex items-center gap-2"
                          >
                            <Trash2 size={14} /> Revoke
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeSection === 'usage' && (
              <div className="tech-panel p-6 md:p-8 space-y-6" role="region" aria-label="Usage settings">
                <div className="flex items-start justify-between">
                  <h3 className="text-[10px] font-mono uppercase tracking-[0.3em] text-[#555555]">Usage</h3>
                  <button onClick={loadUsage} className="px-3 py-2 text-xs border border-[#2a2a2a] rounded bg-[#111111] hover:bg-[#1A1A1A]">Refresh</button>
                </div>
                {usageState === 'loading' && <p className="text-xs text-[#999999]">Loading usage metrics…</p>}
                {usageState === 'error' && (
                  <div className="p-4 border border-[#522] bg-[#190b0b] rounded text-xs text-[#ff9999] inline-flex items-center gap-2">
                    <XCircle size={14} /> {usageError || 'Failed to load usage'}
                  </div>
                )}
                {usageState === 'success' && usage && (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {Object.entries({
                      Projects: usage.projects,
                      Deployments: usage.deployments,
                      'Acoustics Events': usage.acousticsEvents,
                      'Support Tickets': usage.supportTickets,
                    }).map(([label, value]) => (
                      <div key={label} className="p-4 bg-[#080808] border border-[#222222] rounded-lg">
                        <p className="text-[10px] uppercase tracking-widest text-[#555555] font-mono">{label}</p>
                        <p className="text-2xl mt-2 text-white">{value}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeSection === 'security' && (
              <div className="tech-panel p-6 md:p-8 space-y-6" role="region" aria-label="Security settings">
                <h3 className="text-[10px] font-mono uppercase tracking-[0.3em] text-[#FF7777]">Security</h3>
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="p-5 bg-[#080808] border border-[#222222] rounded-lg">
                    <p className="text-[10px] uppercase tracking-widest text-[#555555] font-mono">Session</p>
                    <p className="mt-2 text-sm text-[#CCCCCC]">Authenticated as <span className="text-white">{userEmail}</span>.</p>
                    <p className="mt-2 text-xs text-[#777777]">Use the left sidebar Sign Out to end this session across this browser profile.</p>
                  </div>
                  <div className="p-5 bg-[#180a0a] border border-[#3d1616] rounded-lg">
                    <p className="text-[10px] uppercase tracking-widest text-[#ff9b9b] font-mono">Danger Zone</p>
                    <p className="mt-2 text-xs text-[#ffb9b9]">Permanent deletion request for this account and all associated Yacht Labs data.</p>
                    <button
                      onClick={() => setShowDeleteConfirm(true)}
                      className="mt-4 px-4 py-2 bg-[#2b1111] border border-[#6b2222] text-[#ff8c8c] rounded text-xs font-mono uppercase tracking-widest hover:bg-[#3a1515]"
                    >
                      Request Account Deletion
                    </button>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>

      <AnimatePresence>
        {showDeleteConfirm && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center px-4">
            <div className="absolute inset-0 bg-black/90 backdrop-blur-sm" onClick={() => setShowDeleteConfirm(false)} />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative bg-[#050505] border border-[#222222] p-8 rounded-lg max-w-md w-full text-center space-y-6"
            >
              <div className="w-16 h-16 bg-[#FF4444]/10 rounded-lg flex items-center justify-center mx-auto text-[#FF4444]">
                <AlertCircle size={32} />
              </div>
              <div className="space-y-2">
                <h3 className="tech-label text-white text-xl">Delete this account?</h3>
                <p className="text-[#888888] text-sm">This sends a deletion request to support for manual verification and permanent purge.</p>
              </div>
              <div className="space-y-3">
                <button
                  onClick={handleDeleteAccount}
                  disabled={isDeleting}
                  className="w-full py-3 bg-[#FF4444] text-white rounded text-xs font-bold uppercase tracking-widest hover:bg-[#DD2222] disabled:opacity-50 inline-flex justify-center items-center gap-2"
                >
                  {isDeleting ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
                  {isDeleting ? 'Submitting…' : 'Yes, submit deletion request'}
                </button>
                <button onClick={() => setShowDeleteConfirm(false)} className="w-full py-3 bg-[#101010] border border-[#2a2a2a] rounded text-xs font-mono uppercase tracking-widest">
                  Keep Account
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
