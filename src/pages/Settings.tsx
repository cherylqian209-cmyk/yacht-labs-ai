import React, { useState } from 'react';
import { 
  User, 
  CreditCard, 
  ShieldAlert, 
  Trash2, 
  ArrowLeft, 
  Loader2,
  AlertCircle,
  Bell,
  Zap,
  Shield,
  Activity,
  ExternalLink
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { auth, db, doc, updateDoc, serverTimestamp, addDoc, collection, deleteDoc, query, where, limit } from '../firebase';
import { getDocsLimited } from '../lib/firestoreUtils';
import { toast, Toaster } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import { trackUserAction } from '../lib/events';
import { createPortalSession } from '../lib/stripe';
import { useTheme } from '../contexts/ThemeContext';

export default function Settings({ profile }: { profile: any }) {
  const { theme } = useTheme();
  const [activeSegment, setActiveSegment] = useState<'profile' | 'security' | 'billing' | 'notifications'>('profile');
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const handleUpdate = (type: string) => {
    if (!auth.currentUser) return;
    trackUserAction(auth.currentUser.uid, 'settings_updated', `Updated ${type} settings`, 'System');
    toast.success(`${type.charAt(0).toUpperCase() + type.slice(1)} settings updated`);
  };

  const handleManageBilling = async () => {
    if (!auth.currentUser) return;
    const toastId = toast.loading("Accessing billing portal...");
    try {
      await createPortalSession(auth.currentUser.uid);
    } catch (error: any) {
      console.error("Portal error:", error);
      toast.error(error.message || "Failed to open billing portal.", { id: toastId });
    }
  };

  const handleCancelSubscription = async () => {
    // We now prefer the Stripe Portal
    handleManageBilling();
  };

  const [isClearingTele, setIsClearingTele] = useState(false);

  const clearTelemetry = async () => {
    if (!auth.currentUser) return;
    setIsClearingTele(true);
    const toastId = toast.loading("Clearing telemetry logs...");
    try {
      // Note: In production firestore, you can't delete a whole collection from client-side efficiently
      // We'll delete the most recent ones or provide instructions for the console
      const q = query(collection(db, 'acoustics_logs'), where('userId', '==', auth.currentUser.uid), limit(100));
      const snapshot = await getDocsLimited(q);
      const batch = snapshot.docs.map(d => deleteDoc(d.ref));
      await Promise.all(batch);
      
      toast.success("Recent telemetry cleared. Use the Firebase Console for a full purge.", { id: toastId });
    } catch (error: any) {
      toast.error("Failed to clear logs: " + error.message, { id: toastId });
    } finally {
      setIsClearingTele(false);
    }
  };

  const purgeAllData = async () => {
    if (!auth.currentUser) return;
    setIsClearingTele(true);
    const toastId = toast.loading("Purging all mission data...");
    try {
      // Clear mission chatter
      const chatterQ = query(collection(db, 'mission_chatter'), limit(500));
      const chatterSnap = await getDocsLimited(chatterQ);
      const chatterBatch = chatterSnap.docs.map(d => deleteDoc(d.ref));
      
      // Clear acoustics logs
      const logsQ = query(collection(db, 'acoustics_logs'), limit(500));
      const logsSnap = await getDocsLimited(logsQ);
      const logsBatch = logsSnap.docs.map(d => deleteDoc(d.ref));
      
      await Promise.all([...chatterBatch, ...logsBatch]);
      
      toast.success("Bulk purge complete (first 500 records). Repeat if necessary or use Console.", { id: toastId });
    } catch (error: any) {
      toast.error("Purge failed: " + error.message, { id: toastId });
    } finally {
      setIsClearingTele(false);
    }
  };

  const handleDeleteAccount = async () => {
    setIsDeleting(true);
    const toastId = toast.loading("Processing account deletion...");
    try {
      await addDoc(collection(db, 'support_tickets'), {
        uid: auth.currentUser?.uid,
        email: auth.currentUser?.email,
        type: 'account_deletion',
        status: 'pending',
        message: 'User requested permanent account deletion.',
        createdAt: serverTimestamp()
      });
      trackUserAction(auth.currentUser?.uid || '', 'account_delete_requested', `Requested permanent account deletion`, 'System');
      toast.success("Deletion request received. Your account will be purged within 48 hours.", { id: toastId });
      setShowDeleteConfirm(false);
    } catch (error) {
      toast.error("Failed to process request.", { id: toastId });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="flex h-screen bg-bg text-text-primary transition-colors duration-300">
      <Toaster position="top-right" theme={theme} />
      
      {/* Settings Navigation Sidebar */}
      <aside className="w-64 border-r border-border flex flex-col pt-8 bg-bg z-10 shrink-0">
        <div className="px-6 mb-8 flex items-center gap-3">
          <Link 
            to="/studio"
            className="w-8 h-8 rounded-lg bg-surface border border-border flex items-center justify-center text-text-muted hover:text-text-primary transition-all"
          >
            <ArrowLeft size={16} />
          </Link>
          <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-text-muted">Laboratory</span>
        </div>

        <nav className="flex-1 space-y-1 px-3">
          {[
            { id: 'profile', label: 'User Profile', icon: User },
            { id: 'billing', label: 'Capital & Plans', icon: CreditCard },
            { id: 'security', label: 'Shield & Privacy', icon: Shield },
            { id: 'notifications', label: 'Telemetry Alerts', icon: Bell },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveSegment(item.id as any)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all group ${
                activeSegment === item.id 
                  ? 'bg-surface text-text-primary border border-border mt-[1px]' 
                  : 'text-text-muted hover:text-text-secondary hover:bg-surface/50'
              }`}
            >
              <item.icon size={18} className={activeSegment === item.id ? 'text-accent' : 'text-text-muted group-hover:text-text-secondary'} />
              <span className="text-xs font-sans font-medium">{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="p-6 border-t border-border">
          <button 
            onClick={() => setShowDeleteConfirm(true)}
            className="w-full flex items-center gap-3 px-4 py-3 text-red-500 hover:bg-red-500/5 rounded-xl transition-all text-xs font-medium"
          >
            <Trash2 size={16} />
            Purge Data
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 overflow-auto bg-bg">
        <div className="max-w-3xl mx-auto p-12 py-16">
          <header className="mb-12">
            {profile?.isQuotaMode && (
              <div className="mb-8 p-4 bg-red-500/10 border border-red-500/30 rounded-xl flex gap-4">
                <AlertCircle className="text-red-500 shrink-0" size={20} />
                <div className="space-y-1">
                  <p className="text-xs font-mono uppercase font-bold text-red-500">Laboratory Quota Exhausted</p>
                  <p className="text-[11px] text-red-100/70 font-sans leading-relaxed">
                    The underlying Firestore database has reached its daily limit. You are currently in maintenance mode. 
                    Use the <b>Purge</b> tools under <b>Shield & Privacy</b> to reduce your footprint if needed, or wait until midnight UTC for reset.
                  </p>
                </div>
              </div>
            )}
            <h1 className="text-2xl font-sans font-medium text-text-primary mb-2">
              {activeSegment === 'profile' && 'Account Identity'}
              {activeSegment === 'billing' && 'Capital & Distribution'}
              {activeSegment === 'security' && 'Hardening & Privacy'}
              {activeSegment === 'notifications' && 'Telemetry Alerts'}
            </h1>
            <p className="text-sm text-text-muted font-sans">
              Manage your global identity and platform preferences.
            </p>
          </header>

          <div className="space-y-8">
            {activeSegment === 'profile' && (
              <div className="space-y-6">
                <div className="bg-surface border border-border rounded-2xl p-8 space-y-8">
                  <div className="flex items-center gap-6">
                    <div className="w-20 h-20 rounded-2xl bg-bg border border-border flex items-center justify-center relative group">
                      <User size={32} className="text-text-muted" />
                      <button className="absolute inset-0 bg-text-primary/10 backdrop-blur-[2px] opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all rounded-2xl">
                        <span className="text-[9px] font-mono uppercase text-text-primary">Update</span>
                      </button>
                    </div>
                    <div>
                      <h3 className="text-sm font-sans font-medium text-text-primary">{auth.currentUser?.email}</h3>
                      <p className="text-[10px] font-mono text-text-muted uppercase tracking-widest mt-1 italic">
                        UID: {auth.currentUser?.uid.slice(0, 16)}...
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label className="text-[9px] font-mono text-text-muted uppercase tracking-widest">Public Alias</label>
                      <input 
                        type="text" 
                        placeholder={auth.currentUser?.displayName || 'Alpha Builder'}
                        className="w-full bg-bg border border-border rounded-lg px-4 py-3 text-xs text-text-primary focus:border-accent transition-all outline-none"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[9px] font-mono text-text-muted uppercase tracking-widest">Platform Designation</label>
                      <input 
                        type="text" 
                        placeholder="Founder / Architect"
                        className="w-full bg-bg border border-border rounded-lg px-4 py-3 text-xs text-text-primary focus:border-accent transition-all outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button 
                    onClick={() => handleUpdate('profile')}
                    className="px-6 py-3 bg-text-primary text-bg text-[10px] font-mono font-bold uppercase rounded-xl hover:opacity-90 transition-all"
                  >
                    Update Identity
                  </button>
                </div>
              </div>
            )}

            {activeSegment === 'billing' && (
              <div className="space-y-6">
                <div className="bg-surface border border-border rounded-2xl p-8">
                  <div className="flex justify-between items-start mb-12">
                    <div>
                      <h3 className="text-lg font-sans font-medium text-text-primary mb-1">
                        {profile?.isPro ? (profile?.isFounder ? 'Founder Access' : 'Pro Laboratory') : 'Standard Access'}
                      </h3>
                      <p className="text-xs text-text-muted font-sans">
                        {profile?.isPro ? 'Priority bandwidth & unlimited synthesis enabled.' : 'Upgrade for unlimited synthesis and Kinetics engine.'}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                       <span className={`px-3 py-1 text-[9px] font-mono uppercase rounded-full border ${profile?.isPro ? 'bg-green-500/10 text-green-500 border-green-500/30' : 'bg-bg text-text-muted border-border'}`}>
                        {profile?.isPro ? 'Active' : 'Limited'}
                      </span>
                      {profile?.isPro && (
                        <p className="text-[10px] text-text-muted font-mono uppercase">
                          {profile?.isFounder ? '$29 First Month / $99 Regular' : '$99 / Month'}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
                    <div className="p-4 bg-bg border border-border rounded-xl">
                      <p className="text-[9px] font-mono uppercase text-text-muted mb-1">Compute Credits</p>
                      <p className="text-xl font-sans font-medium text-text-primary">{profile?.isPro ? 'Unlimited' : '10 / Month'}</p>
                    </div>
                    <div className="p-4 bg-bg border border-border rounded-xl">
                      <p className="text-[9px] font-mono uppercase text-text-muted mb-1">Active Projects</p>
                      <p className="text-xl font-sans font-medium text-text-primary">{profile?.isPro ? 'Unlimited' : '3 Max'}</p>
                    </div>
                  </div>

                  {profile?.isPro ? (
                    <button 
                      onClick={handleManageBilling}
                      className="w-full py-4 border border-border text-text-muted hover:text-text-primary hover:border-text-secondary rounded-xl text-[10px] font-mono uppercase font-bold transition-all flex items-center justify-center gap-2"
                    >
                      <CreditCard size={14} />
                      Manage Billing & Plan
                    </button>
                  ) : (
                    <Link 
                      to="/studio?upgrade=true"
                      className="w-full py-4 bg-accent text-white flex items-center justify-center gap-2 rounded-xl text-[10px] font-mono uppercase font-bold hover:brightness-110 transition-all"
                    >
                      <Zap size={14} />
                      Ignite Pro Access — $99/mo
                    </Link>
                  )}
                </div>
              </div>
            )}

            {activeSegment === 'security' && (
              <div className="space-y-6">
                <div className="bg-surface border border-border rounded-2xl p-8">
                  <h3 className="text-sm font-sans font-medium text-text-primary mb-6">Laboratory Maintenance</h3>
                  <div className="space-y-4">
                    <div className="p-4 bg-bg border border-border rounded-xl">
                      <div className="flex items-center justify-between mb-4">
                         <div className="flex items-center gap-4">
                          <Activity size={20} className="text-text-muted" />
                          <div>
                            <p className="text-xs font-sans font-medium text-text-primary">ECHO Telemetry Purge</p>
                            <p className="text-[10px] text-text-muted font-sans">Clear interaction logs to reduce Firestore footprint.</p>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <button 
                            onClick={clearTelemetry}
                            disabled={isClearingTele}
                            className="px-4 py-2 bg-surface border border-border text-[10px] font-mono uppercase text-text-muted hover:text-red-500 hover:border-red-500/30 transition-all rounded-lg"
                          >
                            {isClearingTele ? '...' : 'Clear Recent'}
                          </button>
                          <button 
                            onClick={purgeAllData}
                            disabled={isClearingTele}
                            className="px-4 py-2 bg-red-500/10 border border-red-500/20 text-[10px] font-mono uppercase text-red-500 hover:bg-red-500 hover:text-white transition-all rounded-lg"
                          >
                            {isClearingTele ? '...' : 'Bulk Purge'}
                          </button>
                        </div>
                      </div>
                      <div className="pt-4 border-t border-border/50">
                        <p className="text-[9px] font-mono text-text-muted uppercase mb-2">Master Database Operations</p>
                        <a 
                          href="https://console.firebase.google.com/project/gen-lang-client-0420641394/firestore/databases/ai-studio-c7880c17-d4cd-49ec-af62-65c820645dfa/data" 
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center justify-between p-3 bg-bg border border-border rounded-lg group hover:border-accent/40 transition-all"
                        >
                          <span className="text-[10px] text-text-secondary">Open Firebase Console</span>
                          <ExternalLink size={12} className="text-text-muted group-hover:text-accent" />
                        </a>
                      </div>
                    </div>

                    <div className="flex items-center justify-between p-4 bg-bg border border-border rounded-xl opacity-50">
                      <div className="flex items-center gap-4">
                        <ShieldAlert size={20} className="text-text-muted" />
                        <div>
                          <p className="text-xs font-sans font-medium text-text-primary">Two-Factor Authentication</p>
                          <p className="text-[10px] text-text-muted font-sans">Requires a physical device for login approval.</p>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 bg-surface border border-border text-text-muted text-[8px] font-mono uppercase rounded">Locked</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeSegment === 'notifications' && (
              <div className="py-20 text-center bg-surface border border-border rounded-2xl border-dashed">
                <Bell size={32} className="mx-auto text-text-muted/30 mb-4" />
                <p className="text-[10px] font-mono uppercase text-text-muted tracking-widest italic">Alert Engine Disengaged</p>
                <p className="text-xs text-text-secondary font-sans mt-2">Global telemetry alerts are configured via CLI or Discord webhooks.</p>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {showDeleteConfirm && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center px-4">
            <div className="absolute inset-0 bg-bg/90 backdrop-blur-sm" onClick={() => setShowDeleteConfirm(false)} />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative bg-bg border border-border p-12 rounded-3xl max-w-md w-full text-center space-y-8 shadow-2xl"
            >
              <div className="w-20 h-20 bg-red-500/10 rounded-2xl flex items-center justify-center mx-auto text-red-500 border border-red-500/20">
                <AlertCircle size={40} />
              </div>
              <div className="space-y-2">
                <h3 className="text-2xl font-sans font-medium text-text-primary">Purge Laboratory?</h3>
                <p className="text-text-secondary font-light text-sm leading-relaxed">
                  This will send a permanent deletion request to the core team. All your projects, blueprints, and kinetics data will be wiped from existence.
                </p>
              </div>
              <div className="flex flex-col gap-3 pt-4">
                <button
                  onClick={handleDeleteAccount}
                  disabled={isDeleting}
                  className="w-full py-4 bg-red-500 text-white rounded-xl text-xs font-bold uppercase tracking-widest transition-all hover:bg-red-600 disabled:opacity-50"
                >
                  {isDeleting ? 'Processing...' : 'Purge Everything'}
                </button>
                <button 
                  onClick={() => setShowDeleteConfirm(false)}
                  className="w-full py-4 text-text-muted hover:text-text-primary transition-all text-xs font-mono uppercase"
                >
                  Retreat
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
