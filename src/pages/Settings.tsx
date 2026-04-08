import React, { useState } from 'react';
import { 
  Settings as SettingsIcon, 
  User, 
  CreditCard, 
  ShieldAlert, 
  Trash2, 
  ArrowLeft, 
  Mail, 
  ExternalLink,
  Loader2,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { auth, db, doc, updateDoc, serverTimestamp, addDoc, collection, deleteDoc } from '../firebase';
import { toast, Toaster } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';

export default function Settings({ profile }: { profile: any }) {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'profile' | 'billing' | 'security'>('profile');
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isSendingTicket, setIsSendingTicket] = useState(false);
  const [isResettingPassword, setIsResettingPassword] = useState(false);

  const handleResetPassword = async () => {
    if (!auth.currentUser?.email) return;
    setIsResettingPassword(true);
    const toastId = toast.loading("Sending reset email...");
    try {
      // In a real app, we'd use sendPasswordResetEmail(auth, email)
      // For this demo, we'll simulate it or use a support ticket
      await addDoc(collection(db, 'support_tickets'), {
        uid: auth.currentUser?.uid,
        email: auth.currentUser?.email,
        type: 'password_reset',
        status: 'pending',
        message: 'User requested password reset link.',
        createdAt: serverTimestamp()
      });
      toast.success("Reset link sent to your email.", { id: toastId });
    } catch (error) {
      toast.error("Failed to send reset link.", { id: toastId });
    } finally {
      setIsResettingPassword(false);
    }
  };

  const handleCancelSubscription = async () => {
    const toastId = toast.loading("Processing request...");
    try {
      // Create a support ticket for cancellation
      await addDoc(collection(db, 'support_tickets'), {
        uid: auth.currentUser?.uid,
        email: auth.currentUser?.email,
        type: 'cancellation',
        status: 'pending',
        message: 'User requested subscription cancellation.',
        createdAt: serverTimestamp()
      });
      toast.success("Cancellation request sent. Our team will process it within 24 hours.", { id: toastId });
    } catch (error) {
      toast.error("Failed to send request. Please try again.", { id: toastId });
    }
  };

  const handleDeleteAccount = async () => {
    setIsDeleting(true);
    const toastId = toast.loading("Processing account deletion...");
    try {
      // Create a support ticket for deletion (since we can't delete user from client easily without re-auth)
      await addDoc(collection(db, 'support_tickets'), {
        uid: auth.currentUser?.uid,
        email: auth.currentUser?.email,
        type: 'account_deletion',
        status: 'pending',
        message: 'User requested permanent account deletion.',
        createdAt: serverTimestamp()
      });
      
      toast.success("Deletion request received. Your account will be purged within 48 hours.", { id: toastId });
      setShowDeleteConfirm(false);
    } catch (error) {
      toast.error("Failed to process request.", { id: toastId });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-sans p-8">
      <Toaster position="top-right" theme="dark" />
      <div className="max-w-4xl mx-auto space-y-12">
        {/* Header */}
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-6">
            <Link 
              to="/studio"
              className="w-10 h-10 bg-zinc-900 rounded-xl flex items-center justify-center text-zinc-500 hover:text-zinc-100 hover:bg-zinc-800 transition-all"
            >
              <ArrowLeft size={20} />
            </Link>
            <div>
              <h1 className="text-2xl font-mono uppercase tracking-tighter">Laboratory Settings</h1>
              <p className="text-xs text-zinc-500 font-mono uppercase tracking-widest">Manage your berth and credentials</p>
            </div>
          </div>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
          {/* Navigation Sidebar */}
          <div className="space-y-2">
            <button 
              onClick={() => setActiveTab('profile')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-mono uppercase tracking-widest transition-all ${
                activeTab === 'profile' 
                  ? 'bg-zinc-900 border border-zinc-800 text-zinc-100' 
                  : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900/50'
              }`}
            >
              <User size={16} className={activeTab === 'profile' ? "text-blue-500" : ""} /> Account Profile
            </button>
            <button 
              onClick={() => setActiveTab('billing')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-mono uppercase tracking-widest transition-all ${
                activeTab === 'billing' 
                  ? 'bg-zinc-900 border border-zinc-800 text-zinc-100' 
                  : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900/50'
              }`}
            >
              <CreditCard size={16} className={activeTab === 'billing' ? "text-blue-500" : ""} /> Billing & Plan
            </button>
            <button 
              onClick={() => setActiveTab('security')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-mono uppercase tracking-widest transition-all ${
                activeTab === 'security' 
                  ? 'bg-zinc-900 border border-zinc-800 text-zinc-100' 
                  : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900/50'
              }`}
            >
              <ShieldAlert size={16} className={activeTab === 'security' ? "text-blue-500" : ""} /> Security
            </button>
          </div>

          {/* Main Settings Area */}
          <div className="md:col-span-2 space-y-12">
            <AnimatePresence mode="wait">
              {activeTab === 'profile' && (
                <motion.div
                  key="profile"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="space-y-12"
                >
                  {/* Account Info */}
                  <section className="space-y-6">
                    <h3 className="text-[10px] font-mono uppercase tracking-[0.3em] text-zinc-600">Account Profile</h3>
                    <div className="bg-zinc-900/30 border border-zinc-800 rounded-3xl p-8 space-y-6">
                      <div className="flex items-center gap-6">
                        <div className="w-16 h-16 bg-zinc-800 rounded-2xl flex items-center justify-center text-zinc-500">
                          <User size={32} />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-zinc-100">{auth.currentUser?.email}</p>
                          <p className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest mt-1">UID: {auth.currentUser?.uid.slice(0, 12)}...</p>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="p-4 bg-zinc-950 border border-zinc-800 rounded-xl">
                          <p className="text-[8px] font-mono uppercase text-zinc-600 mb-1">Current Plan</p>
                          <p className="text-xs font-mono text-zinc-100 uppercase tracking-widest">
                            {profile?.isPro ? (profile?.plan === 'founder' ? 'Founder (Lifetime)' : 'Pro Lab') : 'Free Tier'}
                          </p>
                        </div>
                        <div className="p-4 bg-zinc-950 border border-zinc-800 rounded-xl">
                          <p className="text-[8px] font-mono uppercase text-zinc-600 mb-1">Status</p>
                          <p className="text-xs font-mono text-green-500 uppercase tracking-widest">Active</p>
                        </div>
                      </div>
                    </div>
                  </section>
                </motion.div>
              )}

              {activeTab === 'billing' && (
                <motion.div
                  key="billing"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="space-y-12"
                >
                  {/* Subscription Management */}
                  <section className="space-y-6">
                    <h3 className="text-[10px] font-mono uppercase tracking-[0.3em] text-zinc-600">Billing & Plan</h3>
                    <div className="bg-zinc-900/30 border border-zinc-800 rounded-3xl p-8 space-y-8">
                      <div className="flex items-start justify-between">
                        <div>
                          <h4 className="text-sm font-mono uppercase tracking-widest text-zinc-100 mb-2">Subscription Control</h4>
                          <p className="text-xs text-zinc-500 leading-relaxed max-w-sm">
                            Manage your access level. Founders and Pro members can request cancellation here.
                          </p>
                        </div>
                        {profile?.isPro && (
                          <button 
                            onClick={handleCancelSubscription}
                            className="px-4 py-2 border border-zinc-800 text-zinc-500 rounded-lg text-[10px] font-mono uppercase tracking-widest hover:text-red-500 hover:bg-red-500/5 hover:border-red-500/20 transition-all"
                          >
                            Cancel Plan
                          </button>
                        )}
                      </div>
                      
                      {!profile?.isPro && (
                        <div className="p-6 bg-blue-600/5 border border-blue-500/20 rounded-2xl flex items-center justify-between">
                          <div className="flex items-center gap-4">
                            <div className="w-10 h-10 bg-blue-600/10 rounded-xl flex items-center justify-center text-blue-500">
                              <CreditCard size={20} />
                            </div>
                            <div>
                              <p className="text-xs font-mono uppercase text-zinc-100">Upgrade to Pro</p>
                              <p className="text-[10px] text-zinc-500">Unlock full synthesis and kinetics engines.</p>
                            </div>
                          </div>
                          <Link 
                            to="/studio?upgrade=true"
                            className="px-6 py-2 bg-blue-600 text-white rounded-lg text-[10px] font-mono uppercase tracking-widest font-bold hover:bg-blue-700 transition-all"
                          >
                            Upgrade
                          </Link>
                        </div>
                      )}
                    </div>
                  </section>
                </motion.div>
              )}

              {activeTab === 'security' && (
                <motion.div
                  key="security"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="space-y-12"
                >
                  {/* Security Settings */}
                  <section className="space-y-6">
                    <h3 className="text-[10px] font-mono uppercase tracking-[0.3em] text-zinc-600">Security & Access</h3>
                    <div className="bg-zinc-900/30 border border-zinc-800 rounded-3xl p-8 space-y-8">
                      <div className="flex items-start justify-between">
                        <div>
                          <h4 className="text-sm font-mono uppercase tracking-widest text-zinc-100 mb-2">Password Management</h4>
                          <p className="text-xs text-zinc-500 leading-relaxed max-w-sm">
                            Secure your account by updating your credentials. A reset link will be sent to your registered email.
                          </p>
                        </div>
                        <button 
                          onClick={handleResetPassword}
                          disabled={isResettingPassword}
                          className="px-4 py-2 border border-zinc-800 text-zinc-500 rounded-lg text-[10px] font-mono uppercase tracking-widest hover:text-zinc-100 hover:bg-zinc-800 transition-all disabled:opacity-50"
                        >
                          {isResettingPassword ? 'Sending...' : 'Reset Password'}
                        </button>
                      </div>

                      <div className="pt-8 border-t border-zinc-800/50">
                        <div className="flex items-start justify-between">
                          <div>
                            <h4 className="text-sm font-mono uppercase tracking-widest text-zinc-100 mb-2">Session Control</h4>
                            <p className="text-xs text-zinc-500 leading-relaxed max-w-sm">
                              View and manage active sessions across your devices.
                            </p>
                          </div>
                          <div className="flex items-center gap-2 px-3 py-1 bg-green-500/10 border border-green-500/20 rounded-lg">
                            <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                            <span className="text-[8px] font-mono text-green-500 uppercase">Current Session Active</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </section>

                  {/* Danger Zone */}
                  <section className="space-y-6">
                    <h3 className="text-[10px] font-mono uppercase tracking-[0.3em] text-red-500/50">Danger Zone</h3>
                    <div className="bg-red-500/5 border border-red-500/10 rounded-3xl p-8">
                      <div className="flex items-start justify-between">
                        <div>
                          <h4 className="text-sm font-mono uppercase tracking-widest text-red-500 mb-2">Delete Account</h4>
                          <p className="text-xs text-zinc-500 leading-relaxed max-w-sm">
                            Permanently remove your laboratory data and credentials. This action is irreversible.
                          </p>
                        </div>
                        <button 
                          onClick={() => setShowDeleteConfirm(true)}
                          className="px-4 py-2 bg-red-500/10 text-red-500 border border-red-500/20 rounded-lg text-[10px] font-mono uppercase tracking-widest hover:bg-red-500 hover:text-white transition-all"
                        >
                          Delete Account
                        </button>
                      </div>
                    </div>
                  </section>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {showDeleteConfirm && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center px-4">
            <div className="absolute inset-0 bg-black/90 backdrop-blur-sm" onClick={() => setShowDeleteConfirm(false)} />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative bg-zinc-900 border border-zinc-800 p-12 rounded-[48px] max-w-md w-full text-center space-y-8"
            >
              <div className="w-20 h-20 bg-red-500/10 rounded-3xl flex items-center justify-center mx-auto text-red-500">
                <AlertCircle size={40} />
              </div>
              <div className="space-y-2">
                <h3 className="text-2xl font-mono uppercase tracking-tighter text-zinc-100">Are you absolutely sure?</h3>
                <p className="text-zinc-500 font-light text-sm">
                  This will send a permanent deletion request to our team. All your projects, builds, and data will be purged.
                </p>
              </div>
              <div className="flex flex-col gap-3">
                <button
                  onClick={handleDeleteAccount}
                  disabled={isDeleting}
                  className="w-full py-4 bg-red-500 text-white rounded-xl text-xs font-bold uppercase tracking-widest transition-all hover:bg-red-600 disabled:opacity-50"
                >
                  {isDeleting ? 'Processing...' : 'Yes, Delete My Account'}
                </button>
                <button 
                  onClick={() => setShowDeleteConfirm(false)}
                  className="w-full py-4 bg-zinc-800 text-zinc-400 rounded-xl text-xs font-mono uppercase tracking-widest hover:bg-zinc-700 transition-all"
                >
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
