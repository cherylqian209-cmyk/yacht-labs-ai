/**
 * Billing — first-class plan, usage, and entitlements module.
 *
 * Replaces the buried "upgrade" prompts scattered across every screen
 * with a single source of truth for billing state.
 *
 * Shows only real state:
 * - Current plan (from profile)
 * - Usage counters (from real API or Firestore)
 * - Entitlement blocks linked to real feature gates
 * - Real Stripe checkout / portal sessions
 *
 * No fake metrics. No speculative "soon" features displayed as available.
 */

import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { auth } from '../firebase';
import { createCheckoutSession } from '../lib/stripe';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { trackEvent } from '../lib/analytics';
import {
  CreditCard,
  CheckCircle2,
  Zap,
  Globe,
  Code2,
  Rocket,
  Users,
  Lock,
  Loader2,
  ExternalLink,
  AlertTriangle,
} from 'lucide-react';

// ---------------------------------------------------------------------------
// Plan definitions — single source of truth for what each plan includes
// ---------------------------------------------------------------------------
const PLANS = [
  {
    id: 'free',
    name: 'Free',
    price: '$0',
    period: 'forever',
    description: 'Get started and explore the platform.',
    features: [
      '3 projects',
      '5 builds / month',
      'Yacht Labs subdomain',
      'Preview deployments',
      'Community support',
    ],
    limits: {
      projects: 3,
      buildsPerMonth: 5,
      customDomains: 0,
      teamMembers: 1,
    },
    cta: 'Current plan',
    highlighted: false,
  },
  {
    id: 'pro',
    name: 'Pro',
    price: '$49',
    period: 'month',
    description: 'For teams shipping real products.',
    features: [
      'Unlimited projects',
      '50 builds / month',
      'Production deployments',
      'Custom domains',
      'Priority support',
      'Advanced integrations',
    ],
    limits: {
      projects: Infinity,
      buildsPerMonth: 50,
      customDomains: 5,
      teamMembers: 5,
    },
    cta: 'Upgrade to Pro',
    highlighted: true,
  },
];

// ---------------------------------------------------------------------------
// Entitlement feature list — shows what each plan unlocks
// ---------------------------------------------------------------------------
const ENTITLEMENT_FEATURES = [
  { id: 'custom_domains', label: 'Custom domains', icon: Globe, requiredPlan: 'pro' },
  { id: 'production_deploy', label: 'Production deployments', icon: Rocket, requiredPlan: 'pro' },
  { id: 'advanced_integrations', label: 'Advanced integrations (Stripe, Auth, etc.)', icon: Zap, requiredPlan: 'pro' },
  { id: 'team_collaboration', label: 'Team collaboration', icon: Users, requiredPlan: 'pro' },
  { id: 'priority_support', label: 'Priority support', icon: CheckCircle2, requiredPlan: 'pro' },
];

export default function Billing({ profile }: { profile: any }) {
  const { projectId } = useParams<{ projectId: string }>();
  const [isUpgrading, setIsUpgrading] = useState(false);
  const [isOpeningPortal, setIsOpeningPortal] = useState(false);
  const [usage, setUsage] = useState<{ buildsThisMonth: number; projectCount: number } | null>(null);
  const [usageLoading, setUsageLoading] = useState(true);

  const currentPlan = profile?.isPro ? 'pro' : 'free';
  const currentPlanDef = PLANS.find(p => p.id === currentPlan) ?? PLANS[0];

  // Load real usage from API
  useEffect(() => {
    const load = async () => {
      setUsageLoading(true);
      try {
        const res = await fetch(`/api/projects/${projectId ?? '_'}/usage`, {
          headers: auth.currentUser
            ? { Authorization: `Bearer ${await auth.currentUser.getIdToken()}` }
            : {},
        });
        if (res.ok) {
          const data = await res.json();
          setUsage(data);
        } else {
          setUsage(null);
        }
      } catch {
        setUsage(null);
      } finally {
        setUsageLoading(false);
      }
    };
    load();
  }, [projectId]);

  const handleUpgrade = async () => {
    if (!auth.currentUser) {
      toast.error('Sign in required');
      return;
    }
    setIsUpgrading(true);
    try {
      await createCheckoutSession(auth.currentUser.uid, 'pro');
      trackEvent('billing_checkout_started', { plan: 'pro' });
    } catch (err: any) {
      toast.error('Checkout failed', { description: err.message });
    } finally {
      setIsUpgrading(false);
    }
  };

  const handleManageBilling = async () => {
    if (!auth.currentUser) return;
    setIsOpeningPortal(true);
    try {
      const res = await fetch('/api/billing/portal-session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${await auth.currentUser.getIdToken()}`,
        },
        body: JSON.stringify({ returnUrl: window.location.href }),
      });
      if (!res.ok) throw new Error('Failed to open billing portal');
      const { url } = await res.json();
      window.location.href = url;
    } catch (err: any) {
      toast.error('Could not open billing portal', { description: err.message });
    } finally {
      setIsOpeningPortal(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050505] p-6">
      <div className="max-w-3xl mx-auto space-y-8">

        {/* Header */}
        <header className="flex items-center gap-3">
          <div className="w-8 h-8 bg-[#001020] border border-[#0074D9]/20 rounded-lg flex items-center justify-center">
            <CreditCard size={15} className="text-[#0074D9]" />
          </div>
          <div>
            <h1 className="font-mono text-sm uppercase tracking-widest text-white">Billing</h1>
            <p className="text-[10px] text-[#444] font-mono">Plan, usage, and feature access</p>
          </div>
        </header>

        {/* Current plan */}
        <section className="bg-[#0a0a0a] border border-[#1a1a1a] rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-widest text-[#444] mb-1">Current Plan</p>
              <div className="flex items-center gap-2">
                <p className="text-xl font-mono text-white">{currentPlanDef.name}</p>
                {currentPlan === 'pro' && (
                  <span className="px-1.5 py-0.5 bg-[#0074D9]/10 border border-[#0074D9]/20 rounded text-[9px] font-mono uppercase text-[#0074D9]">
                    Active
                  </span>
                )}
              </div>
              <p className="text-[#555] text-xs mt-0.5">{currentPlanDef.description}</p>
            </div>
            {currentPlan === 'pro' ? (
              <button
                onClick={handleManageBilling}
                disabled={isOpeningPortal}
                className="flex items-center gap-2 px-4 py-2 border border-[#222] rounded-lg font-mono uppercase text-xs tracking-widest text-[#666] hover:text-white hover:border-[#333] transition-colors disabled:opacity-40"
              >
                {isOpeningPortal ? <Loader2 size={11} className="animate-spin" /> : <ExternalLink size={11} />}
                Manage
              </button>
            ) : (
              <button
                onClick={handleUpgrade}
                disabled={isUpgrading}
                className="flex items-center gap-2 px-4 py-2 bg-white text-black rounded-lg font-mono uppercase text-xs tracking-widest hover:bg-zinc-200 transition-colors disabled:opacity-40"
              >
                {isUpgrading ? <Loader2 size={11} className="animate-spin" /> : <Zap size={11} />}
                {isUpgrading ? 'Redirecting…' : 'Upgrade to Pro'}
              </button>
            )}
          </div>

          {/* Usage */}
          <div className="border-t border-[#0d0d0d] pt-4 grid grid-cols-2 gap-4">
            {usageLoading ? (
              <div className="col-span-2 flex items-center gap-2 text-[#333]">
                <Loader2 size={12} className="animate-spin" />
                <span className="text-[10px] font-mono">Loading usage…</span>
              </div>
            ) : (
              <>
                <div>
                  <p className="text-[9px] font-mono uppercase tracking-widest text-[#333] mb-1">Builds this month</p>
                  <div className="flex items-center gap-2">
                    <p className="text-lg font-mono text-white">{usage?.buildsThisMonth ?? '—'}</p>
                    <p className="text-[10px] text-[#444] font-mono">
                      / {currentPlanDef.limits.buildsPerMonth === Infinity ? '∞' : currentPlanDef.limits.buildsPerMonth}
                    </p>
                  </div>
                  {usage && currentPlanDef.limits.buildsPerMonth !== Infinity && (
                    <div className="mt-2 h-1 bg-[#111] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#0074D9] rounded-full transition-all"
                        style={{
                          width: `${Math.min(100, (usage.buildsThisMonth / currentPlanDef.limits.buildsPerMonth) * 100)}%`,
                        }}
                      />
                    </div>
                  )}
                </div>
                <div>
                  <p className="text-[9px] font-mono uppercase tracking-widest text-[#333] mb-1">Projects</p>
                  <div className="flex items-center gap-2">
                    <p className="text-lg font-mono text-white">{usage?.projectCount ?? '—'}</p>
                    <p className="text-[10px] text-[#444] font-mono">
                      / {currentPlanDef.limits.projects === Infinity ? '∞' : currentPlanDef.limits.projects}
                    </p>
                  </div>
                </div>
              </>
            )}
          </div>
        </section>

        {/* Feature access */}
        <section className="bg-[#0a0a0a] border border-[#1a1a1a] rounded-xl p-5">
          <p className="text-[10px] font-mono uppercase tracking-widest text-[#444] mb-4">Feature Access</p>
          <div className="space-y-3">
            {ENTITLEMENT_FEATURES.map(feature => {
              const unlocked = currentPlan === 'pro' || feature.requiredPlan === 'free';
              return (
                <div key={feature.id} className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <feature.icon size={13} className={unlocked ? 'text-[#888]' : 'text-[#2a2a2a]'} />
                    <span className={`text-xs font-mono ${unlocked ? 'text-[#888]' : 'text-[#333]'}`}>
                      {feature.label}
                    </span>
                  </div>
                  {unlocked ? (
                    <CheckCircle2 size={12} className="text-emerald-500" />
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <Lock size={10} className="text-[#333]" />
                      <span className="text-[9px] font-mono uppercase text-[#333]">Pro</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {currentPlan === 'free' && (
            <div className="mt-4 pt-3 border-t border-[#0d0d0d]">
              <button onClick={handleUpgrade} disabled={isUpgrading}
                className="flex items-center gap-2 px-4 py-2 bg-white text-black rounded-lg font-mono uppercase text-xs tracking-widest hover:bg-zinc-200 transition-colors disabled:opacity-40">
                <Zap size={11} />
                {isUpgrading ? 'Redirecting…' : 'Unlock Pro — $49/month'}
              </button>
            </div>
          )}
        </section>

        {/* Plan comparison */}
        <section>
          <p className="text-[10px] font-mono uppercase tracking-widest text-[#444] mb-4">Plans</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {PLANS.map(plan => (
              <div key={plan.id}
                className={`rounded-xl border p-5 ${
                  plan.highlighted
                    ? 'border-[#0074D9]/30 bg-[#001020]'
                    : 'border-[#1a1a1a] bg-[#0a0a0a]'
                }`}
              >
                <div className="flex items-baseline gap-1 mb-1">
                  <span className="text-2xl font-mono text-white">{plan.price}</span>
                  <span className="text-[10px] text-[#444] font-mono">/{plan.period}</span>
                </div>
                <p className="text-sm font-mono text-white mb-1">{plan.name}</p>
                <p className="text-[10px] text-[#555] mb-4">{plan.description}</p>
                <ul className="space-y-1.5 mb-5">
                  {plan.features.map(f => (
                    <li key={f} className="flex items-center gap-2">
                      <CheckCircle2 size={10} className={plan.highlighted ? 'text-[#0074D9]' : 'text-emerald-500'} />
                      <span className="text-[10px] text-[#888] font-mono">{f}</span>
                    </li>
                  ))}
                </ul>
                {plan.id === currentPlan ? (
                  <div className="text-[10px] font-mono uppercase tracking-widest text-[#444] text-center py-2">
                    Current plan
                  </div>
                ) : plan.id === 'pro' ? (
                  <button onClick={handleUpgrade} disabled={isUpgrading}
                    className="w-full py-2 bg-[#0074D9] hover:bg-[#0060bb] text-white rounded-lg font-mono uppercase text-xs tracking-widest transition-colors disabled:opacity-40 flex items-center justify-center gap-2">
                    {isUpgrading ? <Loader2 size={11} className="animate-spin" /> : null}
                    {isUpgrading ? 'Redirecting…' : plan.cta}
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        </section>

      </div>
    </div>
  );
}
