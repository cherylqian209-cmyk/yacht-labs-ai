import React, { useState, useEffect } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { auth, googleProvider, signInWithPopup, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail, db } from '../firebase';
import { collection, query, orderBy, limit, getDocs } from 'firebase/firestore';
import { motion } from 'framer-motion';
import { ArrowRight, Github, Mail, Sparkles, Layers, Zap, Waves, Repeat, LogIn, UserPlus, Loader2, Anchor, Code2, ExternalLink } from 'lucide-react';
import { createCheckoutSession } from '../lib/stripe';
import { toast, Toaster } from 'sonner';

export default function LandingPage() {
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [isSignUp, setIsSignUp] = useState(true);
  const [isResetPassword, setIsResetPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [activeMagnet, setActiveMagnet] = useState<string | null>(null);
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
      if (element) {
        element.scrollIntoView({ behavior: 'smooth' });
      }
    }
  }, [location]);

  useEffect(() => {
    const fetchDeployments = async () => {
      try {
        const q = query(
          collection(db, 'deployments'),
          orderBy('deployedAt', 'desc'),
          limit(6)
        );
        const snapshot = await getDocs(q);
        const deps = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setDeployments(deps);
      } catch (err: any) {
        console.error('Error fetching gallery deployments:', err);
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
        description: error.message || 'Please ensure STRIPE_SECRET_KEY and STRIPE_PRICE_ID_PRO are set in secrets.'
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
      if (error.code === 'auth/popup-closed-by-user') {
        console.log('Login popup closed by user');
        return;
      }
      console.error('Login failed:', error);
      if (error.code === 'auth/unauthorized-domain') {
        setLoginError('Domain not authorized. Please add yacht-labs.com to "Authorized domains" in Firebase Console > Authentication > Settings.');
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
      console.error('Password reset failed:', error);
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
      if (isSignUp) {
        await createUserWithEmailAndPassword(auth, email, password);
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
    } catch (error: any) {
      console.error('Email auth failed:', error);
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
        case 'auth/user-not-found':
        case 'auth/wrong-password':
        case 'auth/invalid-credential':
          setLoginError('Invalid email or password.');
          break;
        default:
          setLoginError('Authentication failed. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-black text-white font-sans selection:bg-zinc-100 selection:text-black flex flex-col">
      {/* Navigation */}
      <Toaster position="top-right" theme="dark" />
      <nav className="fixed top-0 w-full z-50 px-8 py-6 flex justify-between items-center mix-blend-difference">
        <div className="flex items-center gap-4">
          <div className="grid grid-cols-3 gap-0.5 w-6 h-6">
            {[...Array(9)].map((_, i) => (
              <div key={i} className={`w-full h-full ${i % 2 === 0 ? 'bg-white' : 'bg-zinc-800'}`} />
            ))}
          </div>
          <span className="font-mono text-2xl tracking-tighter uppercase">Yacht Labs</span>
        </div>
        <div className="flex items-center gap-6">
          <a href="/docs" className="text-xs font-mono uppercase tracking-widest text-zinc-400 hover:text-white transition-colors">
            Docs
          </a>
        </div>
      </nav>

      {/* Hero Section */}
      <section id="auth" className="min-h-screen relative flex flex-col items-center justify-center px-8 overflow-hidden">
        <div className="absolute inset-0 z-0">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[120vw] h-[120vh] bg-[radial-gradient(circle_at_center,_rgba(255,255,255,0.05)_0%,_transparent_70%)]" />
        </div>

        <div className="z-10 text-center max-w-3xl">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
          >
            <h1 className="text-6xl md:text-8xl font-mono leading-[0.9] tracking-tighter uppercase mb-6">
              Build it.<br />Ship it. Done.
            </h1>
          </motion.div>

          <motion.p 
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.6 }}
            transition={{ delay: 0.3, duration: 0.8 }}
            className="text-lg md:text-xl font-light max-w-xl mx-auto mb-12 leading-relaxed text-zinc-400"
          >
            Stop pushing pixels and start onboarding users. Yacht Labs is the workbench for your next big move.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.5 }}
            className="flex flex-col gap-4 w-full max-w-sm mx-auto"
          >
            <button
              onClick={handleGoogleLogin}
              className="group flex items-center justify-center gap-3 px-8 py-4 bg-white text-black rounded-xl text-sm font-medium transition-all hover:scale-[1.02] active:scale-95"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
              Continue with Google
            </button>

            {loginError && (
              <motion.div 
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-[11px] text-red-400 font-mono uppercase tracking-wider"
              >
                {loginError}
              </motion.div>
            )}

            <button
              onClick={() => {
                setShowEmailForm(!showEmailForm);
                setLoginError(null);
              }}
              className="flex items-center justify-center gap-3 px-8 py-4 bg-zinc-900 text-zinc-400 border border-zinc-800 rounded-xl text-sm font-medium transition-all hover:bg-zinc-800 hover:text-zinc-100"
            >
              <Mail size={20} />
              {showEmailForm ? 'Hide email options' : 'Continue with email'}
            </button>

            {showEmailForm && (
              <motion.form 
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                onSubmit={handleEmailAuth}
                className="space-y-3 mt-2"
              >
                <div className="flex bg-zinc-900/50 p-1 rounded-xl border border-zinc-800 mb-2">
                  <button
                    type="button"
                    onClick={() => { setIsSignUp(true); setIsResetPassword(false); }}
                    className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-[10px] font-mono uppercase tracking-widest transition-all ${isSignUp && !isResetPassword ? 'bg-zinc-800 text-white shadow-lg' : 'text-zinc-500 hover:text-zinc-300'}`}
                  >
                    <UserPlus size={12} /> Sign Up
                  </button>
                  <button
                    type="button"
                    onClick={() => { setIsSignUp(false); setIsResetPassword(false); }}
                    className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-[10px] font-mono uppercase tracking-widest transition-all ${!isSignUp && !isResetPassword ? 'bg-zinc-800 text-white shadow-lg' : 'text-zinc-500 hover:text-zinc-300'}`}
                  >
                    <LogIn size={12} /> Sign In
                  </button>
                </div>

                {isResetPassword ? (
                  <>
                    <input 
                      type="email" 
                      placeholder="Email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-4 text-sm text-zinc-100 focus:outline-none focus:border-zinc-600"
                      required
                    />
                    <button 
                      type="button"
                      onClick={handleResetPassword}
                      disabled={isLoading}
                      className="w-full py-4 bg-zinc-100 text-black rounded-xl text-sm font-bold uppercase tracking-widest disabled:opacity-50 disabled:cursor-not-allowed transition-all hover:bg-white"
                    >
                      {isLoading ? (
                        <div className="flex items-center justify-center gap-2">
                          <div className="w-4 h-4 border-2 border-black/20 border-t-black rounded-full animate-spin" />
                          Sending...
                        </div>
                      ) : (
                        'Send Reset Link'
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsResetPassword(false)}
                      className="w-full py-2 text-[10px] font-mono uppercase tracking-widest text-zinc-500 hover:text-zinc-300 transition-colors"
                    >
                      Back to Sign In
                    </button>
                  </>
                ) : (
                  <>
                    <input 
                      type="email" 
                      placeholder="Email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-4 text-sm text-zinc-100 focus:outline-none focus:border-zinc-600"
                      required
                    />
                    <input 
                      type="password" 
                      placeholder="Password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-4 text-sm text-zinc-100 focus:outline-none focus:border-zinc-600"
                      required
                    />
                    {!isSignUp && (
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => setIsResetPassword(true)}
                          className="text-[10px] font-mono uppercase tracking-widest text-zinc-500 hover:text-zinc-300 transition-colors"
                        >
                          Forgot Password?
                        </button>
                      </div>
                    )}
                    <button 
                      type="submit"
                      disabled={isLoading}
                      className="w-full py-4 bg-zinc-100 text-black rounded-xl text-sm font-bold uppercase tracking-widest disabled:opacity-50 disabled:cursor-not-allowed transition-all hover:bg-white"
                    >
                      {isLoading ? (
                        <div className="flex items-center justify-center gap-2">
                          <div className="w-4 h-4 border-2 border-black/20 border-t-black rounded-full animate-spin" />
                          Processing...
                        </div>
                      ) : (
                        isSignUp ? 'Create Account' : 'Sign In'
                      )}
                    </button>
                  </>
                )}
              </motion.form>
            )}
          </motion.div>
        </div>
      </section>

      {/* Community Gallery Section */}
      <section className="px-8 py-32 bg-zinc-950 border-y border-zinc-900">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-xs font-mono uppercase tracking-[0.3em] text-zinc-500 mb-4">Community</h2>
            <h3 className="text-4xl font-mono uppercase tracking-tighter">Ship Gallery</h3>
            <p className="text-zinc-400 font-light max-w-2xl mx-auto mt-6">
              Explore the latest synthesized applications and components deployed by the Yacht Labs community.
            </p>
          </div>
          
          {isLoadingDeployments ? (
            <div className="flex justify-center items-center h-64">
              <div className="w-8 h-8 border-2 border-zinc-800 border-t-zinc-400 rounded-full animate-spin" />
            </div>
          ) : deploymentsError ? (
            <div className="text-center py-16 border border-dashed border-red-900/50 rounded-3xl bg-red-950/20 mb-16">
              <h3 className="text-xl font-mono uppercase tracking-tight text-red-400 mb-2">Error Loading Builds</h3>
              <p className="text-red-500/70 font-light max-w-md mx-auto">{deploymentsError}</p>
            </div>
          ) : deployments.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mb-16">
              {deployments.map((deployment, index) => (
                <motion.div
                  key={deployment.id}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5, delay: index * 0.05 }}
                  className="group relative bg-zinc-900/30 border border-zinc-800 rounded-2xl overflow-hidden hover:border-zinc-600 transition-all flex flex-col"
                >
                  <div className="aspect-video bg-zinc-950 border-b border-zinc-800 relative overflow-hidden">
                    {deployment.content ? (
                      <iframe
                        srcDoc={deployment.content}
                        title={deployment.title}
                        className="absolute top-0 left-0 w-[400%] h-[400%] origin-top-left scale-[0.25] pointer-events-none bg-white"
                        sandbox="allow-scripts"
                        tabIndex={-1}
                        loading="lazy"
                      />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="absolute inset-0 opacity-20 group-hover:opacity-40 transition-opacity">
                          <div className="absolute inset-0 bg-[linear-gradient(to_right,#4f4f4f2e_1px,transparent_1px),linear-gradient(to_bottom,#4f4f4f2e_1px,transparent_1px)] bg-[size:14px_24px]" />
                        </div>
                        <Code2 className="text-zinc-800 group-hover:text-zinc-600 transition-colors z-10" size={48} />
                      </div>
                    )}
                    <div className="absolute inset-0 z-10" />
                  </div>
                  
                  <div className="p-6 flex-1 flex flex-col">
                    <div className="flex items-start justify-between mb-4">
                      <h3 className="text-lg font-mono uppercase tracking-tight truncate pr-4 text-white">
                        {deployment.title || 'Untitled Build'}
                      </h3>
                      <a 
                        href={`/pub/${deployment.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-zinc-500 hover:text-white transition-colors shrink-0 z-20 relative"
                      >
                        <ExternalLink size={18} />
                      </a>
                    </div>
                    
                    <p className="text-sm text-zinc-500 font-light line-clamp-2 mb-6 flex-1">
                      {deployment.description || 'No description provided for this build.'}
                    </p>
                    
                    <div className="flex items-center justify-between mt-auto pt-4 border-t border-zinc-800/50">
                      <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-600">
                        {deployment.deployedAt ? new Date(deployment.deployedAt.seconds * 1000).toLocaleDateString() : 'Unknown Date'}
                      </span>
                      <span className="text-[10px] font-mono uppercase tracking-widest text-emerald-500/70 bg-emerald-500/10 px-2 py-1 rounded-full">
                        {deployment.status || 'Live'}
                      </span>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          ) : (
            <div className="text-center py-16 border border-dashed border-zinc-800 rounded-3xl mb-16">
              <Layers className="mx-auto text-zinc-600 mb-4" size={32} />
              <p className="text-zinc-600 font-light">No published builds found.</p>
            </div>
          )}

          <div className="text-center mt-8">
            <Link 
              to="/gallery"
              className="inline-flex items-center justify-center gap-2 text-sm font-mono uppercase tracking-widest text-zinc-500 hover:text-white transition-colors"
            >
              View All Published Builds <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      {/* Free Samples Section */}
      <section className="px-8 py-32 bg-zinc-950 border-y border-zinc-900">
        <div className="max-w-6xl mx-auto">
          <div className="mb-16">
            <h2 className="text-xs font-mono uppercase tracking-[0.3em] text-zinc-500 mb-4">Free Samples</h2>
            <h3 className="text-4xl font-mono uppercase tracking-tighter">Synthesis Lead Magnets</h3>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="bg-zinc-900/30 border border-zinc-800 p-12 rounded-[48px] flex flex-col justify-between group hover:border-zinc-700 transition-all">
              <div>
                <div className="w-16 h-16 bg-zinc-800 rounded-2xl flex items-center justify-center mb-8 group-hover:bg-zinc-700 transition-colors">
                  <Layers className="text-zinc-400" size={32} />
                </div>
                <h4 className="text-2xl font-mono uppercase mb-4">SaaS Landing Page Generator</h4>
                <p className="text-zinc-500 font-light leading-relaxed mb-8">
                  Generate a high-conversion landing page brief and structure for your next SaaS idea in seconds.
                </p>
              </div>
              <button 
                onClick={() => setActiveMagnet('SaaS Landing Page Generator')}
                className="flex items-center gap-2 text-zinc-100 font-mono uppercase text-xs tracking-widest group-hover:gap-4 transition-all"
              >
                Access Tool <ArrowRight size={16} />
              </button>
            </div>

            <div className="bg-zinc-900/30 border border-zinc-800 p-12 rounded-[48px] flex flex-col justify-between group hover:border-zinc-700 transition-all">
              <div>
                <div className="w-16 h-16 bg-zinc-800 rounded-2xl flex items-center justify-center mb-8 group-hover:bg-zinc-700 transition-colors">
                  <Zap className="text-zinc-400" size={32} />
                </div>
                <h4 className="text-2xl font-mono uppercase mb-4">Project Scaffolder</h4>
                <p className="text-zinc-500 font-light leading-relaxed mb-8">
                  Instantly generate a project roadmap, tech stack recommendation, and initial task list.
                </p>
              </div>
              <button 
                onClick={() => setActiveMagnet('Project Scaffolder')}
                className="flex items-center gap-2 text-zinc-100 font-mono uppercase text-xs tracking-widest group-hover:gap-4 transition-all"
              >
                Access Tool <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Lead Magnet Modal */}
      {activeMagnet && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-black/90 backdrop-blur-sm" onClick={() => setActiveMagnet(null)} />
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="relative bg-zinc-900 border border-zinc-800 p-12 rounded-[48px] max-w-lg w-full text-center space-y-8"
          >
            <div className="w-20 h-20 bg-zinc-800 rounded-3xl flex items-center justify-center mx-auto">
              <Sparkles className="text-zinc-100" size={40} />
            </div>
            <div className="space-y-2">
              <h3 className="text-2xl font-mono uppercase tracking-tighter">Sign up to use the {activeMagnet}</h3>
              <p className="text-zinc-500 font-light text-sm">Join Yacht Labs to access our suite of synthesis tools and start building your vision today.</p>
            </div>
            <div className="space-y-4">
              <button
                onClick={handleGoogleLogin}
                className="w-full flex items-center justify-center gap-3 px-8 py-4 bg-white text-black rounded-xl text-sm font-bold uppercase tracking-widest transition-all hover:scale-[1.02]"
              >
                Continue with Google
              </button>
              {loginError && (
                <p className="text-[10px] text-red-500 font-mono uppercase tracking-wider">{loginError}</p>
              )}
              <button 
                onClick={() => {
                  setActiveMagnet(null);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="text-zinc-500 font-mono uppercase text-[10px] tracking-widest hover:text-zinc-300 transition-colors"
              >
                Maybe later
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Features Grid */}
      <section className="px-8 py-32 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px bg-zinc-900 border-b border-zinc-800">
        {[
          { title: 'Think', desc: 'AI-driven task management and document synthesis. Plan your next move with intelligence.', icon: Sparkles },
          { title: 'Build', desc: 'The Assembler. Turn raw, messy research into investor decks or landing pages.', icon: Layers },
          { title: 'Ship', desc: 'The Engine. Automation and deployment layer. Ideas are static, Ship makes them move.', icon: Zap },
          { title: 'Listen', desc: 'Vibe & Feedback. Sentiment analysis and social listening to de-risk your launch.', icon: Waves },
          { title: 'Repeat', desc: 'Ecosystem Integrations. Automate recurring workflows and feedback loops.', icon: Repeat },
          { title: 'Documentation', desc: 'Real-time collaborative documentation and planning.', icon: ArrowRight },
        ].map((f, i) => (
          <div key={i} className="bg-black p-12 hover:bg-zinc-950 transition-colors group cursor-default">
            <f.icon className="mb-8 opacity-40 group-hover:opacity-100 transition-opacity" size={32} />
            <h3 className="text-2xl font-mono uppercase mb-4">{f.title}</h3>
            <p className="text-zinc-500 font-light leading-relaxed">{f.desc}</p>
          </div>
        ))}
      </section>

      {/* Pricing Section */}
      <section className="px-8 py-32 bg-black">
        <div className="max-w-6xl mx-auto text-center">
          <h2 className="text-xs font-mono uppercase tracking-[0.3em] text-zinc-500 mb-4">The Lab Access</h2>
          <h3 className="text-5xl font-mono uppercase tracking-tighter mb-16">Choose Your Velocity</h3>
          
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 max-w-6xl mx-auto">
            {/* Free Tier */}
            <div className="bg-zinc-900/30 border border-zinc-800 p-8 md:p-10 rounded-[40px] text-left flex flex-col justify-between">
              <div>
                <h4 className="text-lg font-mono uppercase mb-2">Free Tier</h4>
                <p className="text-3xl font-mono mb-6">$0 <span className="text-sm text-zinc-600">/ forever</span></p>
                <ul className="space-y-3 mb-8 text-xs text-zinc-400 font-light">
                  <li className="flex items-center gap-2"><ArrowRight size={10} className="text-zinc-600" /> 1 Active Project</li>
                  <li className="flex items-center gap-2"><ArrowRight size={10} className="text-zinc-600" /> Basic Synthesis</li>
                  <li className="flex items-center gap-2"><ArrowRight size={10} className="text-zinc-600" /> Manual Kinetics (Ship)</li>
                  <li className="flex items-center gap-2 text-zinc-700 line-through"><ArrowRight size={10} /> Real-time Mission Control</li>
                </ul>
              </div>
              <button 
                onClick={handleGoogleLogin}
                className="w-full py-3.5 border border-zinc-800 rounded-xl font-mono uppercase text-[10px] tracking-widest hover:bg-zinc-800 transition-colors"
              >
                Get Started
              </button>
            </div>

            {/* Founder Access (Limited) */}
            <div className="bg-blue-600 text-white p-8 md:p-10 rounded-[40px] text-left relative overflow-hidden flex flex-col justify-between shadow-[0_0_50px_rgba(37,99,235,0.2)]">
              <div className="absolute -top-4 -right-4 opacity-10">
                <Anchor size={120} />
              </div>
              <div className="relative z-10">
                <div className="flex items-center gap-2 mb-2">
                  <h4 className="text-lg font-mono uppercase">Founder Access</h4>
                  <span className="px-2 py-0.5 bg-white/20 rounded text-[8px] font-mono uppercase tracking-widest">Limited</span>
                </div>
                <p className="text-3xl font-mono mb-6">$29 <span className="text-sm opacity-60">/ lifetime</span></p>
                <ul className="space-y-3 mb-8 text-xs font-medium">
                  <li className="flex items-center gap-2"><ArrowRight size={10} /> All Pro Features</li>
                  <li className="flex items-center gap-2"><ArrowRight size={10} /> Early Access to Repeat Lab</li>
                  <li className="flex items-center gap-2"><ArrowRight size={10} /> Custom Founder Certificate</li>
                  <li className="flex items-center gap-2"><ArrowRight size={10} /> Use Code: <span className="font-mono bg-white/20 px-1.5 rounded">YACHT29</span></li>
                </ul>
              </div>
              <button 
                onClick={() => {
                  if (!auth.currentUser) handleGoogleLogin();
                  else handleUpgrade();
                }}
                disabled={isUpgrading}
                className="w-full py-3.5 bg-white text-blue-600 rounded-xl font-mono uppercase text-[10px] tracking-widest font-bold hover:bg-zinc-100 transition-all disabled:opacity-50 flex items-center justify-center gap-2 relative z-10"
              >
                {isUpgrading ? <Loader2 className="animate-spin" size={14} /> : 'Claim Berth'}
              </button>
            </div>

            {/* Pro Tier */}
            <div className="bg-zinc-100 text-black p-8 md:p-10 rounded-[40px] text-left relative overflow-hidden flex flex-col justify-between">
              <div>
                <h4 className="text-lg font-mono uppercase mb-2">Pro Lab</h4>
                <p className="text-3xl font-mono mb-6">$99 <span className="text-sm opacity-50">/ month</span></p>
                <ul className="space-y-3 mb-8 text-xs font-medium">
                  <li className="flex items-center gap-2"><ArrowRight size={10} /> Unlimited Projects</li>
                  <li className="flex items-center gap-2"><ArrowRight size={10} /> Advanced Synthesis</li>
                  <li className="flex items-center gap-2"><ArrowRight size={10} /> Real-time Mission Control</li>
                  <li className="flex items-center gap-2"><ArrowRight size={10} /> Autopilot Growth Engine</li>
                </ul>
              </div>
              <button 
                onClick={() => {
                  if (!auth.currentUser) handleGoogleLogin();
                  else handleUpgrade();
                }}
                disabled={isUpgrading}
                className="w-full py-3.5 bg-black text-white rounded-xl font-mono uppercase text-[10px] tracking-widest hover:bg-zinc-800 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isUpgrading ? <Loader2 className="animate-spin" size={14} /> : 'Go Pro'}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="p-12 border-t border-zinc-900 flex flex-col md:flex-row justify-between items-center gap-8">
        <span className="font-mono text-sm opacity-30 uppercase tracking-widest">© 2026 Yacht Labs / Creative Intelligence</span>
        <div className="flex gap-8">
          <a href="/docs" className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500 hover:text-zinc-300 transition-colors">Docs</a>
          <a href="/terms" className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500 hover:text-zinc-300 transition-colors">Terms</a>
          <a href="/privacy" className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500 hover:text-zinc-300 transition-colors">Privacy</a>
        </div>
      </footer>
    </div>

  );
}
