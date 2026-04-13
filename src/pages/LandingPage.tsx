import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, ExternalLink, Loader2, Lock, PlayCircle, Sparkles, Store, TrendingUp, Users2 } from 'lucide-react';
import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore';
import { toast, Toaster } from 'sonner';
import {
  auth,
  createUserWithEmailAndPassword,
  db,
  googleProvider,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
} from '../firebase';
import { createCheckoutSession } from '../lib/stripe';
import { createPreviewSrcDoc } from '../lib/previewRuntime';

export default function LandingPage() {
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [isSignUp, setIsSignUp] = useState(true);
  const [isResetPassword, setIsResetPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isUpgrading, setIsUpgrading] = useState(false);
  const [deployments, setDeployments] = useState<any[]>([]);
  const [isLoadingDeployments, setIsLoadingDeployments] = useState(true);
  const [deploymentsError, setDeploymentsError] = useState<string | null>(null);
  const location = useLocation();

  useEffect(() => {
    if (location.hash === '#auth') {
      const element = document.getElementById('auth');
      if (element) element.scrollIntoView({ behavior: 'smooth' });
    }
  }, [location]);

  useEffect(() => {
    const fetchDeployments = async () => {
      try {
        const q = query(collection(db, 'deployments'), orderBy('deployedAt', 'desc'), limit(3));
        const snapshot = await getDocs(q);
        setDeployments(snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })));
      } catch (err: any) {
        setDeploymentsError(err.message || 'Failed to fetch deployments');
      } finally {
        setIsLoadingDeployments(false);
      }
    };

    fetchDeployments();
  }, []);

  const handleUpgrade = async () => {
    if (!auth.currentUser) {
      toast.error('Please sign in to upgrade.');
      return;
    }

    setIsUpgrading(true);
    try {
      await createCheckoutSession('', auth.currentUser.uid, 'pro');
    } catch (error: any) {
      toast.error('Checkout failed', {
        description: error.message || 'Please ensure STRIPE_SECRET_KEY and STRIPE_PRICE_ID_PRO are set in secrets.',
      });
    } finally {
      setIsUpgrading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setLoginError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error: any) {
      if (error.code === 'auth/popup-closed-by-user') return;
      if (error.code === 'auth/popup-blocked') {
        await signInWithRedirect(auth, googleProvider);
        return;
      }
      if (error.code === 'auth/unauthorized-domain') {
        setLoginError('Domain not authorized. Please add your domain in Firebase Auth settings.');
      } else {
        setLoginError('Login failed. Please check your connection or try again.');
      }
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setIsLoading(true);

    if (!email) {
      setLoginError('Please enter your email address.');
      setIsLoading(false);
      return;
    }

    try {
      await sendPasswordResetEmail(auth, email);
      toast.success('Password reset email sent. Please check your inbox.');
      setIsResetPassword(false);
    } catch (error: any) {
      setLoginError(error.message || 'Failed to send password reset email.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setIsLoading(true);

    if (!email || !password) {
      setLoginError('Please enter both email and password.');
      setIsLoading(false);
      return;
    }

    try {
      if (isSignUp) await createUserWithEmailAndPassword(auth, email, password);
      else await signInWithEmailAndPassword(auth, email, password);
    } catch (error: any) {
      switch (error.code) {
        case 'auth/email-already-in-use':
          setLoginError('This email is already in use. Try signing in instead.');
          break;
        case 'auth/invalid-email':
          setLoginError('Invalid email address.');
          break;
        case 'auth/weak-password':
          setLoginError('Password should be at least 6 characters.');
          break;
        default:
          setLoginError('Authentication failed. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const primaryBtn =
    'inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-400 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950';
  const secondaryBtn =
    'inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/5 px-5 py-3 text-sm font-medium text-white transition hover:border-white/40 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950';

  const metrics = useMemo(
    () => [
      { label: 'Activation uplift', value: '+34%', note: 'after onboarding flows replaced static docs' },
      { label: 'CS handoffs reduced', value: '-41%', note: 'via signal-based triage queues' },
      { label: 'Ops response time', value: '6 min', note: 'median for launch-critical incidents' },
    ],
    [],
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Toaster position="top-right" theme="dark" />

      <nav className="sticky top-0 z-40 border-b border-white/10 bg-slate-950/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4 lg:px-10">
          <div className="flex items-center gap-3">
            <div className="grid h-8 w-8 grid-cols-2 gap-1 rounded-lg border border-white/15 p-1">
              <div className="rounded-sm bg-cyan-300" />
              <div className="rounded-sm bg-blue-500" />
              <div className="rounded-sm bg-white/80" />
              <div className="rounded-sm bg-purple-500" />
            </div>
            <p className="text-base font-semibold tracking-tight">Yacht Labs Orbit</p>
          </div>
          <div className="hidden items-center gap-6 text-sm text-slate-300 md:flex">
            <a href="#platform" className="hover:text-white">Platform</a>
            <a href="#workflow" className="hover:text-white">Workflow</a>
            <Link to="/gallery" className="hover:text-white">Showcase</Link>
            <Link to="/marketplace" className="hover:text-white">Marketplace</Link>
          </div>
          <button onClick={handleGoogleLogin} className={secondaryBtn}>Sign in</button>
        </div>
      </nav>

      <main>
        <section className="relative overflow-hidden border-b border-white/10">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(34,211,238,0.22),transparent_45%),radial-gradient(circle_at_80%_10%,rgba(168,85,247,0.2),transparent_42%)]" />
          <div className="relative mx-auto grid max-w-7xl gap-10 px-6 py-16 lg:grid-cols-[1.1fr_1fr] lg:px-10 lg:py-24">
            <div className="space-y-8">
              <span className="inline-flex items-center gap-2 rounded-full border border-cyan-300/30 bg-cyan-300/10 px-4 py-1 text-xs font-medium text-cyan-200">
                <Sparkles size={14} /> Built for post-launch product teams
              </span>
              <div className="space-y-5">
                <h1 className="max-w-xl text-4xl font-semibold tracking-tight text-white sm:text-5xl">
                  Run launch operations from one command surface.
                </h1>
                <p className="max-w-xl text-lg leading-8 text-slate-300">
                  Yacht Labs Orbit unifies onboarding drop-offs, support escalations, and deployment telemetry into a single workflow board so growth, product, and engineering ship as one team.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <button onClick={handleGoogleLogin} className={primaryBtn}>
                  Start 14-day pilot <ArrowRight size={16} />
                </button>
                <Link to="/docs" className={secondaryBtn}>
                  <PlayCircle size={16} /> See implementation guide
                </Link>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                {metrics.map((metric) => (
                  <div key={metric.label} className="rounded-2xl border border-white/10 bg-white/5 p-4 shadow-[0_10px_40px_rgba(5,10,30,0.35)]">
                    <p className="text-2xl font-semibold text-white">{metric.value}</p>
                    <p className="mt-2 text-xs uppercase tracking-[0.12em] text-slate-400">{metric.label}</p>
                    <p className="mt-2 text-xs text-slate-300">{metric.note}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-3xl border border-white/15 bg-slate-900/70 p-4 shadow-2xl shadow-cyan-950/20 backdrop-blur">
              <div className="rounded-2xl border border-white/10 bg-slate-950 p-4">
                <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
                  <p className="text-sm font-medium text-slate-200">Launch Control Board</p>
                  <span className="rounded-full bg-emerald-500/15 px-2 py-1 text-xs text-emerald-300">Live sync</span>
                </div>
                <div className="space-y-3">
                  {[
                    { label: 'Onboarding friction > 18%', owner: 'Growth', state: 'Investigating' },
                    { label: 'Stripe webhook retries rising', owner: 'Platform', state: 'Mitigating' },
                    { label: 'Trial-to-paid copy experiment', owner: 'Lifecycle', state: 'Shipping today' },
                  ].map((item) => (
                    <div key={item.label} className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-sm text-slate-100">{item.label}</p>
                        <span className="rounded-md bg-slate-800 px-2 py-1 text-[11px] text-slate-300">{item.state}</span>
                      </div>
                      <p className="mt-2 text-xs text-slate-400">Owner · {item.owner}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="workflow" className="mx-auto max-w-7xl px-6 py-20 lg:px-10">
          <div className="grid gap-6 lg:grid-cols-3">
            {[
              { icon: Users2, title: 'Signal intake', text: 'Route app events, support conversations, and revenue anomalies into one triage queue with role-based ownership.' },
              { icon: TrendingUp, title: 'Decision context', text: 'Every alert includes cohort impact, latest deploy metadata, and historical baseline so teams avoid guesswork.' },
              { icon: CheckCircle2, title: 'Execution loop', text: 'Turn decisions into assigned runs, launch checklists, and postmortems with completion tracking by squad.' },
            ].map((step) => (
              <article key={step.title} className="rounded-2xl border border-white/10 bg-slate-900/40 p-6">
                <step.icon className="text-cyan-300" size={22} />
                <h3 className="mt-4 text-xl font-semibold text-white">{step.title}</h3>
                <p className="mt-3 text-sm leading-7 text-slate-300">{step.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="platform" className="border-y border-white/10 bg-slate-900/40 px-6 py-20 lg:px-10">
          <div className="mx-auto max-w-7xl">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="text-3xl font-semibold text-white">Analytics + execution in one view</h2>
                <p className="mt-3 max-w-2xl text-slate-300">Replace disconnected dashboards with operational context that links metrics to active work.</p>
              </div>
              <button
                onClick={() => {
                  if (!auth.currentUser) handleGoogleLogin();
                  else handleUpgrade();
                }}
                disabled={isUpgrading}
                className={primaryBtn}
              >
                {isUpgrading ? <Loader2 size={16} className="animate-spin" /> : 'Upgrade to Orbit Pro'}
              </button>
            </div>
            <div className="overflow-hidden rounded-3xl border border-white/10">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-900 text-slate-300">
                  <tr>
                    <th className="px-5 py-3 font-medium">Initiative</th>
                    <th className="px-5 py-3 font-medium">Impact score</th>
                    <th className="px-5 py-3 font-medium">Squad</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 bg-slate-950/80">
                  {[
                    ['Pricing page onboarding test', '+12.4% activation', 'Lifecycle', 'In review'],
                    ['Invoice recovery workflow', '$28.2k MRR retained', 'Revenue Ops', 'Shipped'],
                    ['Failed job triage autopilot', '-39% incidents', 'Platform', 'Deploying'],
                  ].map((row) => (
                    <tr key={row[0]} className="hover:bg-white/[0.03]">
                      {row.map((cell) => (
                        <td key={cell} className="px-5 py-4 text-slate-200">{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-6 py-20 lg:px-10">
          <div className="mb-8 flex items-center justify-between">
            <h2 className="text-2xl font-semibold text-white">Recent community deployments</h2>
            <Link to="/gallery" className="inline-flex items-center gap-2 text-sm text-cyan-300 hover:text-cyan-200">Browse gallery <ExternalLink size={14} /></Link>
          </div>
          {isLoadingDeployments ? (
            <p className="rounded-2xl border border-white/10 bg-slate-900/50 p-8 text-slate-400">Loading latest deployments…</p>
          ) : deploymentsError ? (
            <p className="rounded-2xl border border-red-500/30 bg-red-500/10 p-8 text-red-200">{deploymentsError}</p>
          ) : (
            <div className="grid gap-6 md:grid-cols-3">
              {deployments.map((deployment, index) => (
                <motion.article
                  key={deployment.id}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.4, delay: index * 0.06 }}
                  className="overflow-hidden rounded-2xl border border-white/10 bg-slate-900/50"
                >
                  <div className="relative aspect-video overflow-hidden border-b border-white/10 bg-white">
                    {deployment.content ? (
                      <iframe
                        srcDoc={createPreviewSrcDoc(deployment.content || '')}
                        title={deployment.title}
                        className="pointer-events-none absolute left-0 top-0 h-[400%] w-[400%] origin-top-left scale-[0.25]"
                        sandbox="allow-scripts"
                        loading="lazy"
                      />
                    ) : (
                      <div className="grid h-full place-items-center bg-slate-950 text-slate-500">Preview unavailable</div>
                    )}
                  </div>
                  <div className="space-y-3 p-4">
                    <h3 className="truncate text-sm font-medium text-slate-100">{deployment.title || 'Untitled Build'}</h3>
                    <p className="line-clamp-2 text-xs text-slate-400">{deployment.description || 'No description provided.'}</p>
                    <a className="inline-flex items-center gap-1 text-xs text-cyan-300 hover:text-cyan-200" href={`/pub/${deployment.id}`} target="_blank" rel="noreferrer">
                      Open public build <ArrowRight size={13} />
                    </a>
                  </div>
                </motion.article>
              ))}
            </div>
          )}
        </section>

        <section id="auth" className="border-t border-white/10 bg-slate-900/50 px-6 py-20 lg:px-10">
          <div className="mx-auto grid max-w-5xl gap-8 rounded-3xl border border-white/10 bg-slate-950/70 p-8 lg:grid-cols-[1.2fr_1fr]">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-white/15 px-3 py-1 text-xs text-slate-300"><Lock size={12} /> SOC2-ready controls</p>
              <h2 className="mt-4 text-3xl font-semibold text-white">Start with your production workflow, not a blank canvas.</h2>
              <p className="mt-4 text-slate-300">Connect your stack, import your incident queues, and launch your first orchestration within the same week.</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <button onClick={handleGoogleLogin} className={primaryBtn}>Continue with Google</button>
                <Link to="/marketplace" className={secondaryBtn}><Store size={16} /> Explore templates</Link>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-5">
              {!showEmailForm ? (
                <button onClick={() => setShowEmailForm(true)} className="w-full rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm text-slate-100 hover:bg-white/10">Use work email instead</button>
              ) : isResetPassword ? (
                <form className="space-y-3" onSubmit={handleResetPassword}>
                  <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="name@company.com" className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-300 focus:outline-none" />
                  <button disabled={isLoading} className={`${primaryBtn} w-full`}>{isLoading ? 'Sending…' : 'Send reset link'}</button>
                </form>
              ) : (
                <form className="space-y-3" onSubmit={handleEmailAuth}>
                  <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="name@company.com" className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-300 focus:outline-none" />
                  <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" placeholder="Password" className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-300 focus:outline-none" />
                  <button disabled={isLoading} className={`${primaryBtn} w-full`}>{isLoading ? 'Working…' : isSignUp ? 'Create account' : 'Sign in'}</button>
                </form>
              )}

              <div className="mt-4 space-y-2 text-xs text-slate-400">
                {!isResetPassword && (
                  <button onClick={() => setIsSignUp(!isSignUp)} className="hover:text-slate-200">{isSignUp ? 'Already have an account? Sign in.' : 'Need an account? Create one.'}</button>
                )}
                <button onClick={() => setIsResetPassword(!isResetPassword)} className="block hover:text-slate-200">{isResetPassword ? 'Back to sign in' : 'Forgot your password?'}</button>
                {loginError ? <p className="text-red-300">{loginError}</p> : null}
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
