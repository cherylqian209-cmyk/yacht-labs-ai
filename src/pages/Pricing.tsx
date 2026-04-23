import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { YachtLogo } from '../components/YachtLogo';
import { Check, ArrowRight, Github, Mail, ShieldCheck, Zap, Layers, Loader2, X } from 'lucide-react';
import { auth, handleGoogleLogin } from '../firebase';
import { createCheckoutSession } from '../lib/stripe';
import { toast } from 'sonner';

import Navbar from '../components/Navbar';

export default function Pricing() {
  const [isUpgrading, setIsUpgrading] = useState(false);

  const handleUpgrade = async (tier: string) => {
    if (!auth.currentUser) {
      handleGoogleLogin();
      return;
    }
    
    setIsUpgrading(true);
    const toastId = toast.loading("Connecting to Stripe secure checkout...");
    try {
      const priceId = tier === 'founder' ? 'price_founder_token' : 'price_pro_lab'; 
      await createCheckoutSession(auth.currentUser.uid, priceId);
    } catch (error) {
      console.error("Payment failed:", error);
      toast.error("Bridge connection failed. Please try again.");
    } finally {
      setIsUpgrading(false);
      toast.dismiss(toastId);
    }
  };

  return (
    <div className="min-h-screen bg-bg text-text-primary font-sans selection:bg-accent selection:text-white flex flex-col transition-colors duration-300">
      <Navbar />

      <main className="flex-1 pt-48 pb-32 px-8">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-24">
             <motion.h1 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-7xl md:text-8xl font-mono uppercase tracking-tighter mb-8"
            >
              Ship your first app today.
            </motion.h1>
            <p className="text-text-secondary text-xl font-light max-w-2xl mx-auto leading-relaxed">
              From idea to live product in one session. Choose your level of leverage.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-stretch">
            {/* Free Tier */}
            <div className="p-10 border border-border bg-surface/50 rounded-[40px] flex flex-col hover:border-text-muted transition-all">
              <div className="flex-1">
                <h3 className="tech-label text-text-muted mb-6">Free</h3>
                <div className="flex items-baseline gap-2 mb-8">
                  <span className="text-5xl font-mono text-text-primary">$0</span>
                </div>
                <p className="text-text-secondary font-light text-sm leading-relaxed mb-10">Essential synthesis for curious builders and personal exploration.</p>
                <ul className="space-y-4 mb-12">
                  <li className="flex items-center gap-3 text-[10px] font-mono uppercase tracking-widest text-text-secondary"><Check size={12} className="text-accent" /> 1 Active Project</li>
                  <li className="flex items-center gap-3 text-[10px] font-mono uppercase tracking-widest text-text-secondary"><Check size={12} className="text-accent" /> 5 AI Generations</li>
                  <li className="flex items-center gap-3 text-[10px] font-mono uppercase tracking-widest text-text-muted"><X size={12} className="text-text-muted" /> No Deployment</li>
                  <li className="flex items-center gap-3 text-[10px] font-mono uppercase tracking-widest text-text-secondary"><Check size={12} className="text-accent" /> Session-only history</li>
                </ul>
              </div>
              <Link to="/studio" className="w-full py-4 bg-surface-hover text-text-secondary rounded-2xl font-mono uppercase text-[10px] tracking-widest font-bold hover:text-text-primary transition-all text-center border border-border">
                Start building
              </Link>
            </div>

            {/* Founder Tier */}
            <div className="p-10 border-2 border-accent bg-accent/5 rounded-[40px] flex flex-col relative scale-[1.02] shadow-[0_0_80px_rgba(0,116,217,0.1)]">
              <div className="absolute -top-4 left-1/2 -translate-x-1/2 px-4 py-1.5 bg-accent text-white text-[10px] font-mono uppercase tracking-[0.2em] font-bold rounded-full border-4 border-bg">Most builders start here</div>
              <div className="flex-1">
                <h3 className="tech-label text-accent mb-6">Founder</h3>
                <div className="flex items-baseline gap-2 mb-8">
                  <span className="text-5xl font-mono text-text-primary">$29</span>
                  <span className="text-text-muted font-mono text-[10px] uppercase tracking-widest">/ first month</span>
                </div>
                <p className="text-text-secondary font-light text-sm leading-relaxed mb-10">Best for shipping your first real app. Unlimited generations, zero friction.</p>
                <ul className="space-y-4 mb-12">
                  <li className="flex items-center gap-3 text-[10px] font-mono uppercase tracking-widest text-text-primary font-bold"><Check size={12} className="text-accent" /> Unlimited generations</li>
                  <li className="flex items-center gap-3 text-[10px] font-mono uppercase tracking-widest text-text-primary font-bold"><Check size={12} className="text-accent" /> up to 3 Active Projects</li>
                  <li className="flex items-center gap-3 text-[10px] font-mono uppercase tracking-widest text-text-primary font-bold"><Check size={12} className="text-accent" /> Deploy apps live</li>
                  <li className="flex items-center gap-3 text-[10px] font-mono uppercase tracking-widest text-text-primary font-bold"><Check size={12} className="text-accent" /> Yacht Labs badge included</li>
                </ul>
              </div>
              <button 
                onClick={() => handleUpgrade('founder')}
                disabled={isUpgrading}
                className="w-full py-5 bg-text-primary text-bg rounded-2xl font-mono uppercase text-xs tracking-[0.2em] font-bold hover:opacity-90 transition-all flex items-center justify-center gap-2"
              >
                {isUpgrading ? <Loader2 className="animate-spin" size={14} /> : 'Finish your first app'}
              </button>
              <p className="mt-4 text-center text-[10px] font-mono uppercase text-text-muted">Price increases after first build</p>
            </div>

            {/* Pro Tier */}
            <div className="p-10 border border-border bg-surface/50 rounded-[40px] flex flex-col hover:border-text-muted transition-all">
              <div className="flex-1">
                <h3 className="tech-label text-text-primary mb-6">Pro</h3>
                <div className="flex items-baseline gap-2 mb-8">
                  <span className="text-5xl font-mono text-text-primary">$99</span>
                  <span className="text-text-muted font-mono text-[10px] uppercase tracking-widest">/ month</span>
                </div>
                <p className="text-text-secondary font-light text-sm leading-relaxed mb-10">Advanced capabilities for serious builders and scaling teams.</p>
                <ul className="space-y-4 mb-12">
                  <li className="flex items-center gap-3 text-[10px] font-mono uppercase tracking-widest text-text-secondary"><Check size={12} className="text-accent" /> Unlimited Everything</li>
                  <li className="flex items-center gap-3 text-[10px] font-mono uppercase tracking-widest text-text-secondary"><Check size={12} className="text-accent" /> No Yacht Labs Branding</li>
                  <li className="flex items-center gap-3 text-[10px] font-mono uppercase tracking-widest text-text-secondary"><Check size={12} className="text-accent" /> Priority build speed</li>
                  <li className="flex items-center gap-3 text-[10px] font-mono uppercase tracking-widest text-text-secondary"><Check size={12} className="text-accent" /> Advanced engine features</li>
                </ul>
              </div>
              <button 
                onClick={() => handleUpgrade('pro')}
                disabled={isUpgrading}
                className="w-full py-4 bg-surface border border-border text-text-primary rounded-2xl font-mono uppercase text-[10px] tracking-widest font-bold hover:bg-surface-hover transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isUpgrading ? <Loader2 className="animate-spin" size={14} /> : 'Remove all limits'}
              </button>
            </div>
          </div>

          <div className="mt-32 pt-16 border-t border-border grid grid-cols-1 md:grid-cols-3 gap-12">
            <div className="flex flex-col items-center text-center gap-4">
              <div className="w-12 h-12 rounded-full border border-border flex items-center justify-center text-accent">
                <ShieldCheck size={20} />
              </div>
              <h5 className="text-[10px] font-mono uppercase tracking-widest text-text-primary">Founder Guarantee</h5>
              <p className="text-[9px] text-text-muted uppercase tracking-widest leading-relaxed">Not impressed? 100% refund within 7 days. No questions.</p>
            </div>
            <div className="flex flex-col items-center text-center gap-4">
              <div className="w-12 h-12 rounded-full border border-border flex items-center justify-center text-accent">
                <Zap size={20} />
              </div>
              <h5 className="text-[10px] font-mono uppercase tracking-widest text-text-primary">Safe & Secure</h5>
              <p className="text-[9px] text-text-muted uppercase tracking-widest leading-relaxed">Payments processed securely via Stripe. Data encrypted at rest.</p>
            </div>
            <div className="flex flex-col items-center text-center gap-4">
              <div className="w-12 h-12 rounded-full border border-border flex items-center justify-center text-accent">
                <Layers size={20} />
              </div>
              <h5 className="text-[10px] font-mono uppercase tracking-widest text-text-primary">Clean Architecture</h5>
              <p className="text-[9px] text-text-muted uppercase tracking-widest leading-relaxed">Your data is yours. Export full source code anytime. Zero lock-in.</p>
            </div>
          </div>
        </div>
      </main>

      <footer className="p-24 border-t border-border bg-bg transition-colors">
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-24">
          <div className="col-span-2 space-y-8">
            <Link to="/" className="flex items-center gap-4">
              <YachtLogo className="w-8 h-8" />
              <span className="font-mono text-2xl uppercase tracking-widest text-text-primary">Yacht Labs</span>
            </Link>
            <p className="text-text-secondary font-light leading-relaxed max-w-sm">
              Synthesizing the future of digital architecture. Empowering founders to bridge the gap between intent and existence.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
