import React, { useEffect } from 'react';
import {
  User,
  CreditCard,
  ShieldAlert,
  ArrowLeft,
  AlertCircle
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { auth, db, serverTimestamp, addDoc, collection } from '../firebase';
import { toast, Toaster } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import { DEFAULT_SETTINGS_SECTION, resolveSettingsSection, SETTINGS_SECTIONS, type SettingsSection } from '../lib/settingsSections';

export default function Settings({ profile }: { profile: any }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = React.useState(false);

  const activeSection = resolveSettingsSection(searchParams.get('section'));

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

  const handleSectionChange = (section: SettingsSection) => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      next.set('section', section);
      return next;
    });
  };

  const handleCancelSubscription = async () => {
    const toastId = toast.loading('Processing request...');
    try {
      await addDoc(collection(db, 'support_tickets'), {
        uid: auth.currentUser?.uid,
        email: auth.currentUser?.email,
        type: 'cancellation',
        status: 'pending',
        message: 'User requested subscription cancellation.',
        createdAt: serverTimestamp(),
      });
      toast.success('Cancellation request sent. Our team will process it within 24 hours.', { id: toastId });
    } catch (error) {
      toast.error('Failed to send request. Please try again.', { id: toastId });
    }
  };

  const handleDeleteAccount = async () => {
    setIsDeleting(true);
    const toastId = toast.loading('Processing account deletion...');
    try {
      await addDoc(collection(db, 'support_tickets'), {
        uid: auth.currentUser?.uid,
        email: auth.currentUser?.email,
        type: 'account_deletion',
        status: 'pending',
        message: 'User requested permanent account deletion.',
        createdAt: serverTimestamp(),
      });

      toast.success('Deletion request received. Your account will be purged within 48 hours.', { id: toastId });
      setShowDeleteConfirm(false);
    } catch (error) {
      toast.error('Failed to process request.', { id: toastId });
    } finally {
      setIsDeleting(false);
    }
  };

  const navItems: Array<{ id: SettingsSection; label: string; icon: React.ReactNode }> = [
    { id: 'profile', label: 'Account Profile', icon: <User size={16} /> },
    { id: 'billing', label: 'Billing & Plan', icon: <CreditCard size={16} /> },
    { id: 'security', label: 'Security', icon: <ShieldAlert size={16} /> },
  ];

  return (
    <div className="min-h-screen bg-[#050505] text-white font-sans p-8">
      <Toaster position="top-right" theme="dark" />
      <div className="max-w-4xl mx-auto space-y-12">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-6">
            <Link
              to="/studio"
              className="w-10 h-10 bg-[#111111] border border-[#222222] rounded-lg flex items-center justify-center text-[#888888] hover:text-white hover:bg-[#1A1A1A] transition-all"
            >
              <ArrowLeft size={18} />
            </Link>
            <div>
              <h1 className="tech-label text-white text-2xl">Laboratory Settings</h1>
              <p className="text-xs text-[#555555] font-mono uppercase tracking-widest">Manage your berth and credentials</p>
            </div>
          </div>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
          <nav className="space-y-2 relative z-10 pointer-events-auto" aria-label="Settings sections">
            {navItems.map(item => {
              const isActive = activeSection === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSectionChange(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded text-xs font-mono uppercase tracking-widest transition-all border ${
                    isActive
                      ? 'bg-[#111111] border-[#222222] text-white'
                      : 'border-transparent text-[#555555] hover:text-white hover:bg-[#111111]'
                  }`}
                >
                  {item.icon}
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="md:col-span-2 space-y-12 relative z-0">
            {activeSection === 'profile' && (
              <section className="space-y-6" role="region" aria-label="Account Profile section">
                <h3 className="text-[10px] font-mono uppercase tracking-[0.3em] text-[#555555]">Account Profile</h3>
                <div className="tech-panel p-8 space-y-6">
                  <div className="flex items-center gap-6">
                    <div className="w-16 h-16 bg-[#111111] border border-[#222222] rounded-lg flex items-center justify-center text-[#555555]">
                      <User size={32} />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-white">{auth.currentUser?.email}</p>
                      <p className="text-[10px] font-mono text-[#555555] uppercase tracking-widest mt-1">UID: {auth.currentUser?.uid.slice(0, 12)}...</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 bg-[#050505] border border-[#222222] rounded">
                      <p className="text-[8px] font-mono uppercase text-[#555555] mb-1">Current Plan</p>
                      <p className="text-xs font-mono text-white uppercase tracking-widest">
                        {profile?.isPro ? (profile?.plan === 'founder' ? 'Founder (Lifetime)' : 'Pro Lab') : 'Free Tier'}
                      </p>
                    </div>
                    <div className="p-4 bg-[#050505] border border-[#222222] rounded">
                      <p className="text-[8px] font-mono uppercase text-[#555555] mb-1">Status</p>
                      <p className="text-xs font-mono text-[#2ECC40] uppercase tracking-widest">Active</p>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {activeSection === 'billing' && (
              <section className="space-y-6" role="region" aria-label="Billing & Plan section">
                <h3 className="text-[10px] font-mono uppercase tracking-[0.3em] text-[#555555]">Billing & Plan</h3>
                <div className="tech-panel p-8 space-y-8">
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="tech-label text-white mb-2">Subscription Control</h4>
                      <p className="text-xs text-[#888888] leading-relaxed max-w-sm">
                        Manage your access level. Founders and Pro members can request cancellation here.
                      </p>
                    </div>
                    {profile?.isPro && (
                      <button
                        onClick={handleCancelSubscription}
                        className="px-4 py-2 border border-[#222222] text-[#555555] rounded text-[10px] font-mono uppercase tracking-widest hover:text-[#FF4444] hover:bg-[#FF4444]/5 hover:border-[#FF4444]/20 transition-all"
                      >
                        Cancel Plan
                      </button>
                    )}
                  </div>

                  {!profile?.isPro && (
                    <div className="p-6 bg-[#001F3F] border border-[#0074D9]/30 rounded flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 bg-[#0074D9]/10 rounded flex items-center justify-center text-[#0074D9]">
                          <CreditCard size={20} />
                        </div>
                        <div>
                          <p className="text-xs font-mono uppercase text-white">Upgrade to Pro</p>
                          <p className="text-[10px] text-[#0074D9]">Unlock full synthesis and kinetics engines.</p>
                        </div>
                      </div>
                      <Link to="/studio?upgrade=true" className="tech-button px-6 py-2">
                        Upgrade
                      </Link>
                    </div>
                  )}
                </div>
              </section>
            )}

            {activeSection === 'security' && (
              <section className="space-y-6" role="region" aria-label="Security section">
                <h3 className="text-[10px] font-mono uppercase tracking-[0.3em] text-[#FF4444]/50">Danger Zone</h3>
                <div className="bg-[#FF4444]/5 border border-[#FF4444]/10 rounded p-8">
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="tech-label text-[#FF4444] mb-2">Delete Account</h4>
                      <p className="text-xs text-[#888888] leading-relaxed max-w-sm">
                        Permanently remove your laboratory data and credentials. This action is irreversible.
                      </p>
                    </div>
                    <button
                      onClick={() => setShowDeleteConfirm(true)}
                      className="px-4 py-2 bg-[#FF4444]/10 text-[#FF4444] border border-[#FF4444]/20 rounded text-[10px] font-mono uppercase tracking-widest hover:bg-[#FF4444] hover:text-white transition-all"
                    >
                      Delete Account
                    </button>
                  </div>
                </div>
              </section>
            )}
          </div>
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
              className="relative bg-[#050505] border border-[#222222] p-12 rounded max-w-md w-full text-center space-y-8"
            >
              <div className="w-20 h-20 bg-[#FF4444]/10 rounded-lg flex items-center justify-center mx-auto text-[#FF4444]">
                <AlertCircle size={40} />
              </div>
              <div className="space-y-2">
                <h3 className="tech-label text-white text-2xl">Are you absolutely sure?</h3>
                <p className="text-[#888888] font-light text-sm">
                  This will send a permanent deletion request to our team. All your projects, builds, and data will be purged.
                </p>
              </div>
              <div className="flex flex-col gap-3">
                <button
                  onClick={handleDeleteAccount}
                  disabled={isDeleting}
                  className="w-full py-4 bg-[#FF4444] text-white rounded text-xs font-bold uppercase tracking-widest transition-all hover:bg-[#CC0000] disabled:opacity-50"
                >
                  {isDeleting ? 'Processing...' : 'Yes, Delete My Account'}
                </button>
                <button onClick={() => setShowDeleteConfirm(false)} className="tech-button-secondary w-full py-4">
                  Cancel
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
