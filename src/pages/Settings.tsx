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
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isSendingTicket, setIsSendingTicket] = useState(false);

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
    <div className="min-h-screen bg-[#050505] text-white font-sans p-8">
      <Toaster position="top-right" theme="dark" />
      <div className="max-w-4xl mx-auto space-y-12">
        {/* Header */}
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
          {/* Navigation Sidebar */}
          <div className="space-y-2">
            <button className="w-full flex items-center gap-3 px-4 py-3 bg-[#111111] border border-[#222222] rounded text-xs font-mono uppercase tracking-widest text-white">
              <User size={16} className="text-[#0074D9]" /> Account Profile
            </button>
            <button className="w-full flex items-center gap-3 px-4 py-3 text-[#555555] hover:text-white hover:bg-[#111111] rounded text-xs font-mono uppercase tracking-widest transition-all">
              <CreditCard size={16} /> Billing & Plan
            </button>
            <button className="w-full flex items-center gap-3 px-4 py-3 text-[#555555] hover:text-white hover:bg-[#111111] rounded text-xs font-mono uppercase tracking-widest transition-all">
              <ShieldAlert size={16} /> Security
            </button>
          </div>

          {/* Main Settings Area */}
          <div className="md:col-span-2 space-y-12">
            {/* Account Info */}
            <section className="space-y-6">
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

            {/* Subscription Management */}
            <section className="space-y-6">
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
                    <Link 
                      to="/studio?upgrade=true"
                      className="tech-button px-6 py-2"
                    >
                      Upgrade
                    </Link>
                  </div>
                )}
              </div>
            </section>

            {/* Danger Zone */}
            <section className="space-y-6">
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
                <button 
                  onClick={() => setShowDeleteConfirm(false)}
                  className="tech-button-secondary w-full py-4"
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
