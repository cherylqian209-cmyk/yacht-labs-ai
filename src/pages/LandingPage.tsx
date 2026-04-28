import React, { useState, useEffect } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { auth, googleProvider, signInWithPopup, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail, db } from '../firebase';
import { collection, query, orderBy, limit, where } from 'firebase/firestore';
import { getDocsLimited } from '../lib/firestoreUtils';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, Github, Mail, Sparkles, Star, Layers, Zap, Palette, Brush, LogIn, UserPlus, Loader2, Anchor, Code2, ExternalLink, Store, ShieldCheck, ChevronDown, Rocket } from 'lucide-react';
import { createCheckoutSession } from '../lib/stripe';
import { toast, Toaster } from 'sonner';
import Hero from '../components/Hero';
import { YachtLogo } from '../components/YachtLogo';
import Navbar from '../components/Navbar';
import SupportForm from '../components/SupportForm';
import { useTheme } from '../contexts/ThemeContext';

export default function LandingPage() {
  const { theme } = useTheme();
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [isSignUp, setIsSignUp] = useState(true);
  const [isResetPassword, setIsResetPassword] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);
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
    if (location.hash) {
      const id = location.hash.replace('#', '');
      const element = document.getElementById(id);
      if (element) {
        setTimeout(() => {
          element.scrollIntoView({ behavior: 'smooth' });
        }, 100);
      }
    }
  }, [location.hash]);

  useEffect(() => {
    const fetchDeployments = async () => {
      try {
        const q = query(
          collection(db, 'deployments'),
          orderBy('deployedAt', 'desc'),
          limit(6)
        );
        const snapshot = await getDocsLimited(q);
        let deps: any[] = snapshot.docs.map(doc => ({ id: doc.id, ...(doc.data() as any) }));
        
        // Fallback to featured deployments if none found in DB
        if (deps.length === 0) {
          deps = [
            { 
              id: 'saas-starter', 
              title: 'SaaS Alpha Engine', 
              description: 'A complete multi-tenant SaaS architecture synthesized in 14 minutes.', 
              status: 'Production', 
              deployedAt: { seconds: Date.now() / 1000 - 86400 },
              coverImageUrl: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&q=80&w=800&h=500'
            },
            { 
              id: 'ecomm-stack', 
              title: 'headless_commerce', 
              description: 'Next-gen commerce synthesis with automated inventory kinetics.', 
              status: 'Live', 
              deployedAt: { seconds: Date.now() / 1000 - 172800 },
              coverImageUrl: 'https://images.unsplash.com/photo-1557821552-17105176677c?auto=format&fit=crop&q=80&w=800&h=500'
            },
            { 
              id: 'ai-dashboard', 
              title: 'Neural Monitor V2', 
              description: 'Real-time inference tracking with acoustics-ready visualizers.', 
              status: 'Online', 
              deployedAt: { seconds: Date.now() / 1000 - 259200 },
              coverImageUrl: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&q=80&w=800&h=500'
            },
            { 
              id: 'social-graph', 
              title: 'Nexus Protocol', 
              description: 'Autonomous social graph with identity synthesis layers.', 
              status: 'Active', 
              deployedAt: { seconds: Date.now() / 1000 - 345600 },
              coverImageUrl: 'https://images.unsplash.com/photo-1558486012-817176f84c6d?auto=format&fit=crop&q=80&w=800&h=500'
            },
            { 
              id: 'fin-bridge', 
              title: 'Liquid Ledger', 
              description: 'High-frequency transaction synthesis and audit logic.', 
              status: 'Live', 
              deployedAt: { seconds: Date.now() / 1000 - 432000 },
              coverImageUrl: 'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&q=80&w=800&h=500'
            },
            { 
              id: 'asset-forge', 
              title: 'Genesis Builder', 
              description: 'The foundation for multi-modal asset synthesis and deployment.', 
              status: 'Ready', 
              deployedAt: { seconds: Date.now() / 1000 - 518400 },
              coverImageUrl: 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&q=80&w=800&h=500'
            },
          ];
        }
        
        setDeployments(deps);
      } catch (err: any) {
        console.error('Error fetching gallery deployments:', err);
        // Fallback to featured on error
        setDeployments([
          { id: 'saas-starter', title: 'SaaS Alpha Engine', description: 'A complete multi-tenant SaaS architecture synthesized in 14 minutes.', status: 'Production', deployedAt: { seconds: Date.now() / 1000 - 86400 } },
          { id: 'ecomm-stack', title: 'headless_commerce', description: 'Next-gen commerce synthesis with automated inventory kinetics.', status: 'Live', deployedAt: { seconds: Date.now() / 1000 - 172800 } },
          { id: 'ai-dashboard', title: 'Neural Monitor V2', description: 'Real-time inference tracking with acoustics-ready visualizers.', status: 'Online', deployedAt: { seconds: Date.now() / 1000 - 259200 } },
        ]);
      } finally {
        setIsLoadingDeployments(false);
      }
    };

    fetchDeployments();
  }, []);

  const handleUpgrade = async (plan: string = 'pro') => {
    if (!auth.currentUser) {
      toast.error('Please sign in to upgrade.');
      return;
    }

    setIsUpgrading(true);
    try {
      await createCheckoutSession('', auth.currentUser.uid, plan);
    } catch (error: any) {
      toast.error('Checkout failed', {
        description: error.message || 'The checkout engine encountered a capacity error.'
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

  const assembleHtml = (mainContent: string, allFiles: any[]) => {
    if (!mainContent || !mainContent.trim().toLowerCase().startsWith('<!doctype html>') && !mainContent.trim().toLowerCase().startsWith('<html')) {
      return mainContent || '';
    }

    let assembed = mainContent;

    if (Array.isArray(allFiles)) {
      // Inline CSS
      allFiles.forEach(file => {
        if (file.name.endsWith('.css')) {
          const linkTag = new RegExp(`<link[^>]*href=["'](?:./)?${file.name}["'][^>]*>`, 'gi');
          if (linkTag.test(assembed)) {
            assembed = assembed.replace(linkTag, `<style>${file.content}</style>`);
          } else {
            assembed = assembed.replace('</head>', `<style>${file.content}</style></head>`);
          }
        }
      });

      // Inline JS
      allFiles.forEach(file => {
        if (file.name.endsWith('.js')) {
          const scriptTag = new RegExp(`<script[^>]*src=["'](?:./)?${file.name}["'][^>]*>\\s*</script>`, 'gi');
          if (scriptTag.test(assembed)) {
            assembed = assembed.replace(scriptTag, `<script>${file.content}</script>`);
          } else {
            assembed = assembed.replace('</body>', `<script>${file.content}</script></body>`);
          }
        }
      });
    }

    return assembed;
  };

  return (
    <div className="min-h-screen bg-bg text-text-primary font-sans selection:bg-accent selection:text-white flex flex-col transition-colors duration-300">
      <Navbar />

      {/* Hero Section */}
      <Hero />

      {/* Social Proof Bar */}
      <section className="px-8 py-12 bg-bg border-y border-border">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-8 opacity-60 grayscale hover:grayscale-0 transition-all">
          <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-text-muted">Architecture trusted by founders at</span>
          <div className="flex flex-wrap justify-center items-center gap-12 md:gap-16">
            <div className="flex items-center gap-2">
              <img src="https://svgl.app/library/vercel.svg" alt="Vercel" className="h-5 w-auto dark:invert" referrerPolicy="no-referrer" />
              <span className="font-mono text-sm font-bold tracking-tighter uppercase whitespace-nowrap text-text-primary">Vercel</span>
            </div>
            <div className="flex items-center gap-2">
              <img src="https://svgl.app/library/stripe.svg" alt="Stripe" className="h-5 w-auto" referrerPolicy="no-referrer" />
              <span className="font-mono text-sm font-bold tracking-tighter uppercase whitespace-nowrap text-text-primary">Stripe</span>
            </div>
            <div className="flex items-center gap-2">
              <img src="https://svgl.app/library/supabase.svg" alt="Supabase" className="h-5 w-auto" referrerPolicy="no-referrer" />
              <span className="font-mono text-sm font-bold tracking-tighter uppercase whitespace-nowrap text-text-primary">Supabase</span>
            </div>
            <div className="flex items-center gap-2">
              <img src="https://svgl.app/library/prisma.svg" alt="Prisma" className="h-5 w-auto dark:invert" referrerPolicy="no-referrer" />
              <span className="font-mono text-sm font-bold tracking-tighter uppercase whitespace-nowrap text-text-primary">Prisma</span>
            </div>
          </div>
        </div>
      </section>

      {/* Community Gallery Section */}
      <section id="gallery" className="px-8 py-32 bg-bg border-y border-border relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_bottom_left,rgba(var(--accent-rgb),0.03),transparent_50%)]" />
        <div className="max-w-6xl mx-auto relative z-10">
          <div className="text-center mb-24">
            <h2 className="text-[10px] font-mono uppercase tracking-[0.4em] text-accent mb-4 font-bold">The Collective</h2>
            <h3 className="text-4xl md:text-5xl font-mono uppercase tracking-tighter text-text-primary">Ship Gallery</h3>
            <p className="text-text-secondary font-light max-w-xl mx-auto mt-6 text-sm leading-relaxed">
              Proprietary architectures synthesized and deployed by the community. Explore the edge of what's possible with Yacht primitives.
            </p>
          </div>
          
          {isLoadingDeployments ? (
            <div className="flex justify-center items-center h-64">
              <div className="w-8 h-8 border-2 border-border border-t-accent rounded-full animate-spin" />
            </div>
          ) : deploymentsError ? (
            <div className="text-center py-16 border border-dashed border-red-500/30 rounded-[32px] bg-red-500/5 mb-16">
              <h3 className="text-lg font-mono uppercase tracking-tight text-red-500 mb-2">Interface Interrupted</h3>
              <p className="text-red-500/70 font-light max-w-md mx-auto text-xs font-mono">{deploymentsError}</p>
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
                  className="group relative bg-surface/30 backdrop-blur-sm border border-border/60 rounded-[32px] overflow-hidden hover:border-accent/40 transition-all flex flex-col hover:shadow-2xl hover:shadow-accent/5"
                >
                  <div className="aspect-[16/10] bg-zinc-950 border-b border-border/40 relative overflow-hidden">
                    {deployment.coverImageUrl ? (
                      <img 
                        src={deployment.coverImageUrl} 
                        alt={deployment.title}
                        className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 opacity-80 group-hover:opacity-100"
                        referrerPolicy="no-referrer"
                      />
                    ) : deployment.content ? (
                       <iframe
                        srcDoc={assembleHtml(deployment.content, deployment.files)}
                        title={deployment.title}
                        className="absolute top-0 left-0 w-[400%] h-[400%] origin-top-left scale-[0.25] pointer-events-none bg-zinc-950 transition-opacity duration-700 opacity-60 group-hover:opacity-100"
                        sandbox="allow-scripts"
                        tabIndex={-1}
                        loading="lazy"
                      />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="absolute inset-0 opacity-10 group-hover:opacity-20 transition-opacity">
                          <div className="absolute inset-0 bg-[linear-gradient(to_right,#4f4f4f2e_1px,transparent_1px),linear-gradient(to_bottom,#4f4f4f2e_1px,transparent_1px)] bg-[size:20px_20px]" />
                        </div>
                        <Code2 className="text-zinc-700 group-hover:text-accent transition-colors z-10" size={32} />
                      </div>
                    )}
                    <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-zinc-950 to-transparent pointer-events-none" />
                  </div>
                  
                  <div className="p-8 flex-1 flex flex-col">
                    <div className="flex items-start justify-between mb-4">
                      <h3 className="text-base font-mono uppercase tracking-tight truncate pr-4 text-text-primary group-hover:text-accent transition-colors">
                        {deployment.title || 'Untitled Build'}
                      </h3>
                      <a 
                        href={`/pub/${deployment.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-text-muted hover:text-text-primary transition-colors shrink-0 z-20 relative"
                      >
                        <ExternalLink size={16} />
                      </a>
                    </div>
                    
                    <p className="text-xs text-text-muted font-light line-clamp-2 mb-8 flex-1 leading-relaxed">
                      {deployment.description || 'No description provided for this build.'}
                    </p>
                    
                    <div className="flex items-center justify-between mt-auto pt-6 border-t border-border/30">
                      <span className="text-[9px] font-mono uppercase tracking-[0.2em] text-text-muted/60">
                        {deployment.deployedAt ? new Date(deployment.deployedAt.seconds * 1000).toLocaleDateString() : 'Unknown Date'}
                      </span>
                      <span className="text-[9px] font-mono uppercase tracking-[0.2em] text-accent/80 font-bold">
                        {deployment.status || 'Live'}
                      </span>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          ) : (
            <div className="text-center py-20 border border-dashed border-zinc-800 rounded-[40px] mb-16 bg-zinc-950/50">
              <Layers className="mx-auto text-zinc-700 mb-6" size={32} />
              <p className="text-zinc-600 font-mono text-xs uppercase tracking-widest">No active deployments found in this sector.</p>
            </div>
          )}

          <div className="text-center mt-8 space-x-4">
            <Link 
              to="/gallery"
              className="inline-flex items-center justify-center gap-2 text-sm font-mono uppercase tracking-widest text-zinc-500 hover:text-white transition-colors"
            >
              View All Published Builds <ArrowRight size={16} />
            </Link>
            <Link 
              to="/marketplace"
              className="inline-flex items-center justify-center gap-2 text-sm font-mono uppercase tracking-widest text-[#0074D9] hover:text-[#3399FF] transition-colors"
            >
              Browse Marketplace <Store size={16} />
            </Link>
          </div>
        </div>
      </section>

      {/* Free Samples Section */}
      <section className="px-8 py-32 bg-zinc-950 border-y border-border relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(var(--accent-rgb),0.02),transparent_70%)]" />
        <div className="max-w-6xl mx-auto relative z-10">
          <div className="mb-24">
            <h2 className="text-[10px] font-mono uppercase tracking-[0.4em] text-accent mb-4 font-bold">Standard Primitives</h2>
            <h3 className="text-4xl md:text-5xl font-mono uppercase tracking-tighter text-text-primary">Synthesis Lead Magnets</h3>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-border/20 rounded-[48px] overflow-hidden border border-border/40">
            <div className="bg-bg p-12 md:p-16 flex flex-col justify-between group hover:bg-zinc-900 transition-all duration-500">
              <div>
                <div className="inline-flex p-4 bg-zinc-900 border border-border rounded-2xl mb-12 group-hover:border-accent/40 group-hover:scale-110 transition-all duration-500">
                  <Layers className="text-accent" size={24} />
                </div>
                <h4 className="text-2xl font-mono uppercase mb-4 text-text-primary tracking-tight">SaaS Landing Page Generator</h4>
                <p className="text-text-muted font-light leading-relaxed mb-12 text-sm max-w-sm">
                  Synthesize high-conversion architecture briefs in seconds. Mapped for speed, optimized for intent.
                </p>
              </div>
              <button 
                onClick={() => setActiveMagnet('SaaS Landing Page Generator')}
                className="flex items-center gap-3 text-accent font-mono uppercase text-[10px] tracking-[0.2em] group-hover:gap-5 transition-all font-bold"
              >
                Access Protocol <ArrowRight size={14} />
              </button>
            </div>

            <div className="bg-bg p-12 md:p-16 flex flex-col justify-between group hover:bg-zinc-900 transition-all duration-500 border-l border-border/20">
              <div>
                <div className="inline-flex p-4 bg-zinc-900 border border-border rounded-2xl mb-12 group-hover:border-accent/40 group-hover:scale-110 transition-all duration-500">
                  <Zap className="text-accent" size={24} />
                </div>
                <h4 className="text-2xl font-mono uppercase mb-4 text-text-primary tracking-tight">Project Scaffolder</h4>
                <p className="text-text-muted font-light leading-relaxed mb-12 text-sm max-w-sm">
                  Instant roadmaps and technical stack orchestration. Bridge the gap between vision and environment.
                </p>
              </div>
              <button 
                onClick={() => setActiveMagnet('Project Scaffolder')}
                className="flex items-center gap-3 text-accent font-mono uppercase text-[10px] tracking-[0.2em] group-hover:gap-5 transition-all font-bold"
              >
                Access Protocol <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Lead Magnet Modal */}
      {activeMagnet && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-bg/90 backdrop-blur-sm" onClick={() => setActiveMagnet(null)} />
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="relative bg-surface border border-border p-12 rounded-[48px] max-w-lg w-full text-center space-y-8 shadow-2xl"
          >
            <div className="w-20 h-20 bg-bg border border-border rounded-3xl flex items-center justify-center mx-auto">
              <Sparkles className="text-accent" size={40} />
            </div>
            <div className="space-y-2">
              <h3 className="text-2xl font-sans font-medium uppercase tracking-tighter text-text-primary">Sign up to use the {activeMagnet}</h3>
              <p className="text-text-muted font-light text-sm">Join Yacht Labs to access our suite of synthesis tools and start building your vision today.</p>
            </div>
            <div className="space-y-4">
              <button
                onClick={handleGoogleLogin}
                className="w-full flex items-center justify-center gap-3 px-8 py-4 bg-accent text-bg rounded-xl text-sm font-bold uppercase tracking-widest transition-all hover:scale-[1.02] shadow-lg shadow-accent/20"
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
      <section className="px-8 py-32 bg-zinc-950 border-b border-border relative">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#4f4f4f0a_1px,transparent_1px),linear-gradient(to_bottom,#4f4f4f0a_1px,transparent_1px)] bg-[size:40px_40px]" />
        <div className="max-w-6xl mx-auto relative z-10">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px bg-border/20 border border-border/40 overflow-hidden rounded-[32px]">
            {[
              { title: 'Think', desc: 'AI-driven mission control. Map your raw concept to architectural primitives before the first line is written.', icon: Sparkles },
              { title: 'Build', desc: 'The Assembler. Turn research documents and intent notes into investor-ready prototypes or core logic systems.', icon: Code2 },
              { title: 'Ship', desc: 'The Engine. Global edge fulfillment. One-click deployment with automated infrastructure kinetics.', icon: Rocket },
              { title: 'Edit', desc: 'The visual canvas. Refine your synthesized UI with surgical precision without breaking the architecture.', icon: Palette },
              { title: 'Identity', desc: 'The System Lab. Architect your system primitives: from typography scales to reactive color theories.', icon: Brush },
              { title: 'Sync', desc: 'Real-time collaborative documentation that actually stays in sync with your codebase deployment.', icon: Layers },
            ].map((f, i) => (
              <div key={i} className="bg-bg p-12 hover:bg-zinc-900 transition-all duration-500 group cursor-default">
                <div className="w-10 h-10 rounded-xl bg-zinc-900 border border-border flex items-center justify-center mb-8 group-hover:border-accent/40 group-hover:scale-110 transition-all">
                  <f.icon className="text-text-muted group-hover:text-accent transition-colors" size={20} />
                </div>
                <h3 className="text-xl font-mono uppercase mb-4 text-text-primary tracking-tight">{f.title}</h3>
                <p className="text-text-muted font-light leading-relaxed text-sm">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="px-8 py-32 bg-black">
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
            <div className="bg-[#0074D9] text-white p-8 md:p-10 rounded-[40px] text-left relative overflow-hidden flex flex-col justify-between shadow-[0_0_50px_rgba(0,116,217,0.2)]">
              <div className="absolute -top-4 -right-4 opacity-10">
                <Anchor size={120} />
              </div>
              <div className="relative z-10">
                <div className="flex items-center gap-2 mb-2">
                  <h4 className="text-lg font-mono uppercase">Founder Batch 01</h4>
                  <span className="px-2 py-0.5 bg-white/20 rounded text-[8px] font-mono uppercase tracking-widest font-bold">42 Seats Left</span>
                </div>
                <p className="text-3xl font-mono mb-2">$3 <span className="text-sm opacity-60">/ month</span></p>
                <p className="text-[10px] font-mono uppercase tracking-widest text-white/60 mb-6">Join the inner circle. Elite primitives and architectural priority.</p>
                <ul className="space-y-3 mb-8 text-xs font-medium">
                  <li className="flex items-center gap-2"><ArrowRight size={10} /> Unlimited MVP Synthesis</li>
                  <li className="flex items-center gap-2"><ArrowRight size={10} /> Early Access to Architecture Engine</li>
                  <li className="flex items-center gap-2"><ArrowRight size={10} /> Custom Founder Certificate (.svg)</li>
                  <li className="flex items-center gap-2"><ArrowRight size={10} /> Discord Captains Lounge Access</li>
                </ul>
              </div>
              <div className="space-y-4 relative z-10">
                <button 
                  onClick={() => {
                    if (!auth.currentUser) handleGoogleLogin();
                    else handleUpgrade('founder');
                  }}
                  disabled={isUpgrading}
                  className="w-full py-4 bg-white text-[#0074D9] rounded-xl font-mono uppercase text-[10px] tracking-widest font-bold hover:bg-zinc-100 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isUpgrading ? <Loader2 className="animate-spin" size={14} /> : 'Secure My Entry'}
                </button>
                <div className="flex items-center justify-center gap-2 opacity-60">
                   <ShieldCheck size={10} />
                   <span className="text-[8px] font-mono uppercase tracking-widest">7-Day Refund Policy / Secure via Stripe</span>
                </div>
              </div>
            </div>

            {/* Pro Tier */}
            <div className="bg-zinc-100 text-black p-8 md:p-10 rounded-[40px] text-left relative overflow-hidden flex flex-col justify-between border-4 border-[#0074D9]/20">
              <div>
                <div className="flex justify-between items-start mb-2">
                  <h4 className="text-lg font-mono uppercase">Pro Lab</h4>
                  <span className="bg-[#0074D9] text-white text-[8px] font-mono px-2 py-1 rounded">MOST POPULAR</span>
                </div>
                <p className="text-3xl font-mono mb-6">$9 <span className="text-sm opacity-50">/ month</span></p>
                <ul className="space-y-3 mb-8 text-xs font-medium">
                  <li className="flex items-center gap-2 font-bold"><ArrowRight size={10} className="text-[#0074D9]" /> UNLIMITED Projects & Hosting</li>
                  <li className="flex items-center gap-2"><ArrowRight size={10} className="text-[#0074D9]" /> 1,000 AI Synthesis Builds /mo</li>
                  <li className="flex items-center gap-2"><ArrowRight size={10} className="text-[#0074D9]" /> 5,000 Visual Logic Edits /mo</li>
                  <li className="flex items-center gap-2 font-bold"><ArrowRight size={10} className="text-[#0074D9]" /> ALL Marketplace Assets FREE</li>
                  <li className="flex items-center gap-2"><ArrowRight size={10} className="text-[#0074D9]" /> Advanced Autopilot Engine</li>
                  <li className="flex items-center gap-2"><ArrowRight size={10} className="text-[#0074D9]" /> Real-time Mission Control</li>
                </ul>
              </div>
              <button 
                onClick={() => {
                  if (!auth.currentUser) handleGoogleLogin();
                  else handleUpgrade('pro');
                }}
                disabled={isUpgrading}
                className="w-full py-4 bg-[#0074D9] text-white rounded-xl font-mono uppercase text-[10px] tracking-widest font-bold hover:bg-[#0074D9]/90 transition-all shadow-lg flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isUpgrading ? <Loader2 className="animate-spin" size={14} /> : 'Scale to Pro'}
              </button>
            </div>
          </div>
          
          {/* Trust Assets */}
          <div className="mt-16 pt-16 border-t border-zinc-900 grid grid-cols-1 md:grid-cols-3 gap-12">
            <div className="flex flex-col items-center gap-4">
              <div className="w-12 h-12 rounded-full border border-zinc-900 flex items-center justify-center text-[#0074D9]">
                <Zap size={20} />
              </div>
              <h5 className="text-[10px] font-mono uppercase tracking-widest">Instant Fulfillment</h5>
              <p className="text-[9px] text-zinc-500 uppercase tracking-widest leading-relaxed">Synthesis begins immediately upon authentication.</p>
            </div>
            <div className="flex flex-col items-center gap-4">
              <div className="w-12 h-12 rounded-full border border-zinc-900 flex items-center justify-center text-[#0074D9]">
                <ShieldCheck size={20} />
              </div>
              <h5 className="text-[10px] font-mono uppercase tracking-widest">Founder Guarantee</h5>
              <p className="text-[9px] text-zinc-500 uppercase tracking-widest leading-relaxed">Not impressed? 100% refund within 7 days. No questions.</p>
            </div>
            <div className="flex flex-col items-center gap-4">
              <div className="w-12 h-12 rounded-full border border-zinc-900 flex items-center justify-center text-[#0074D9]">
                <Layers size={20} />
              </div>
              <h5 className="text-[10px] font-mono uppercase tracking-widest">Clean Architecture</h5>
              <p className="text-[9px] text-zinc-500 uppercase tracking-widest leading-relaxed">Your data is yours. Export full source code anytime.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Testimonials Section */}
      <section className="px-8 py-32 bg-bg border-y border-border relative overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent/20 to-transparent" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(var(--accent-rgb),0.05),transparent_50%)]" />
        <div className="max-w-6xl mx-auto relative z-10">
          <div className="text-center mb-24">
            <h2 className="text-[10px] font-mono uppercase tracking-[0.4em] text-accent mb-4 font-bold">The Verdict</h2>
            <h3 className="text-4xl md:text-5xl font-mono uppercase tracking-tighter text-text-primary">Validated by Builders</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {[
              {
                quote: "I pasted my raw research notes into the Assembler and had a working React dashboard with Firebase logic by lunch. It's documented, typed, and actually clean. This is architectural synthesis, not just coding.",
                author: "Marcus Chen",
                role: "Founder, Vertex AI",
                image: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&q=80&w=200&h=200"
              },
              {
                quote: "Most 'no-code' tools hit a wall at 80% completion. Yacht Labs starts at 100%. The synthesis engine understands product kinetics—it didn't just build a UI; it scaffolded the entire state machine.",
                author: "Sarah Jenkins",
                role: "Indie Hacker",
                image: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=200&h=200"
              },
              {
                quote: "The Identity Lab is a masterpiece. We moved our entire design system into Yacht primitives and now our engineering team ships features without ever asking for a Figma update.",
                author: "David Rossi",
                role: "Lead Designer, Aura",
                image: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=200&h=200"
              },
              {
                quote: "Scaling internal tools was a nightmare before Yacht. We can now synthesize custom CRM modules and inventory trackers in minutes. The built-in Firebase integration means our data is live and secure.",
                author: "Elena Petrova",
                role: "CTO, Bloom Logistics",
                image: "https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&q=80&w=200&h=200"
              },
              {
                quote: "The visual editor paired with code generation is the perfect balance. I can nudge the design while Yacht handles the heavy arithmetic. It respects my craft as much as my technical needs.",
                author: "James Wilson",
                role: "Front-end Architect",
                image: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=200&h=200"
              },
              {
                quote: "Yacht Labs changed how we approach MVPs. Instead of months of back-and-forth, we have a functional prototype in 48 hours. The velocity we've achieved is unmatched in the industry.",
                author: "Amina Al-Sayed",
                role: "Product Lead, Nexus",
                image: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200&h=200"
              }
            ].map((t, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: i * 0.1 }}
                className="bg-surface/30 backdrop-blur-sm border border-border/60 p-10 rounded-[40px] flex flex-col justify-between hover:border-accent/40 transition-all group hover:shadow-xl hover:shadow-accent/5"
              >
                <div className="mb-10">
                  <div className="flex gap-1 mb-8">
                    {[1, 2, 3, 4, 5].map(s => (
                      <Star key={s} size={10} className="text-accent fill-accent" />
                    ))}
                  </div>
                  <p className="text-text-primary text-base font-light leading-relaxed tracking-tight">
                    "{t.quote}"
                  </p>
                </div>
                <div className="flex items-center gap-4 pt-8 border-t border-border/30">
                  <div className="w-10 h-10 rounded-full overflow-hidden border border-border/60 grayscale group-hover:grayscale-0 transition-all">
                    <img src={t.image} alt={t.author} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  </div>
                  <div>
                    <h4 className="text-xs font-mono uppercase tracking-widest text-text-primary">{t.author}</h4>
                    <p className="text-[9px] font-mono uppercase tracking-[0.3em] text-text-muted mt-1">{t.role}</p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Vision Section / About */}
      <section id="vision" className="px-8 py-40 bg-zinc-950 border-t border-border relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(var(--accent-rgb),0.03),transparent_70%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#4f4f4f05_1px,transparent_1px),linear-gradient(to_bottom,#4f4f4f05_1px,transparent_1px)] bg-[size:60px_60px]" />
        
        <div className="max-w-4xl mx-auto flex flex-col items-center text-center relative z-10">
          <h2 className="text-[10px] font-mono uppercase tracking-[0.6em] text-accent font-bold mb-16">The Bridge</h2>
          
          <div className="relative mb-16">
            <div className="absolute -inset-4 bg-accent/20 rounded-full blur-2xl opacity-50" />
            <div className="w-28 h-28 rounded-full overflow-hidden border border-accent/40 bg-zinc-900 p-1 relative z-10">
              <div className="w-full h-full rounded-full overflow-hidden grayscale hover:grayscale-0 transition-all duration-1000 group">
                <img 
                  src="https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=800&h=800" 
                  alt="Cheryl Qian" 
                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-1000"
                  referrerPolicy="no-referrer"
                />
              </div>
            </div>
          </div>

          <h3 className="text-4xl md:text-5xl font-mono uppercase tracking-tighter mb-12 text-text-primary max-w-2xl leading-[1.1]">
            Architecting for <br />the Builders
          </h3>
          
          <div className="relative max-w-2xl">
            <div className="absolute -left-8 -top-8 text-6xl font-serif text-accent/10">"</div>
            <p className="text-text-muted font-light leading-relaxed text-xl mb-16 italic tracking-tight">
              Software creation shouldn't be a privilege of the few or a friction-filled journey for the many. Yacht Labs exists to democratize dangerous developer capability—shortening the loop from intent to existence until there's no friction left.
            </p>
            <div className="absolute -right-8 -bottom-8 text-6xl font-serif text-accent/10 rotate-180">"</div>
          </div>

          <div className="flex flex-col items-center">
            <div className="w-12 h-px bg-border mb-6" />
            <span className="font-mono text-xs uppercase tracking-[0.4em] font-bold text-text-primary">Cheryl Qian</span>
            <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-accent mt-3">Founder & Architect</span>
          </div>
        </div>
      </section>

      {/* Blog Section */}
      <section className="px-8 py-32 bg-bg border-t border-border">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-24">
            <h2 className="text-[10px] font-mono uppercase tracking-[0.4em] text-accent mb-4 font-bold">The Journal</h2>
            <h3 className="text-4xl md:text-5xl font-mono uppercase tracking-tighter text-text-primary mb-6">
              Tactical Theory
            </h3>
            <p className="text-text-secondary font-light max-w-xl mx-auto text-sm leading-relaxed">
              Synthesized insights for high-velocity building. Case studies, architectural breakdowns, and product kinetics.
            </p>
          </div>

          {/* Featured Post */}
          <div className="mb-12">
            <Link to="/blog/build-saas-in-2-hours" className="group block relative bg-surface/30 backdrop-blur-sm border border-border/60 rounded-[48px] overflow-hidden hover:border-accent/40 transition-all hover:shadow-2xl hover:shadow-accent/5">
              <div className="absolute inset-0 bg-gradient-to-t from-bg via-transparent to-transparent z-10" />
              <img 
                src="https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&q=80&w=1200&h=600" 
                alt="Code on a screen" 
                className="w-full h-[450px] object-cover group-hover:scale-105 transition-transform duration-1000 opacity-60 group-hover:opacity-80"
                referrerPolicy="no-referrer"
              />
              <div className="absolute bottom-0 left-0 right-0 p-12 md:p-16 z-20">
                <div className="flex items-center gap-6 mb-6">
                  <span className="px-4 py-1.5 bg-accent/10 text-accent border border-accent/20 rounded-full text-[9px] font-mono uppercase tracking-[0.2em] font-bold">
                    Case Study
                  </span>
                  <span className="text-[10px] font-mono text-text-muted uppercase tracking-widest">4 min synthesis</span>
                </div>
                <h4 className="text-3xl md:text-4xl font-mono uppercase tracking-tighter text-text-primary mb-6 group-hover:text-accent transition-colors">
                  Synthesizing SaaS in 120 Minutes
                </h4>
                <p className="text-text-muted font-light max-w-xl mb-8 text-base leading-relaxed">
                  Most founders spend months in architectural deadlock. We bypassed the friction. This is the blueprint for high-velocity existence.
                </p>
                <div className="inline-flex items-center gap-3 text-[10px] font-mono uppercase tracking-[0.2em] text-text-primary group-hover:gap-5 transition-all font-bold">
                  Analyze Protocol <ArrowRight size={14} />
                </div>
              </div>
            </Link>
          </div>

          {/* Blog Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mb-24">
            {/* Post 2 */}
            <Link to="/blog/idea-to-product-fast" className="group bg-surface/30 backdrop-blur-sm border border-border/60 rounded-[40px] overflow-hidden hover:border-accent/40 transition-all flex flex-col hover:shadow-xl hover:shadow-accent/5">
              <div className="h-56 overflow-hidden relative">
                <div className="absolute inset-0 bg-bg/40 group-hover:bg-transparent transition-colors z-10" />
                <img 
                  src="https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&q=80&w=800&h=400" 
                  alt="Analytics dashboard" 
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 opacity-80 group-hover:opacity-100"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="p-10 flex-1 flex flex-col">
                <div className="flex items-center gap-4 mb-6">
                  <span className="px-3 py-1 bg-zinc-900 border border-border rounded text-[9px] font-mono uppercase tracking-[0.2em] text-text-muted font-bold">
                    Theory
                  </span>
                  <span className="text-[9px] font-mono text-text-muted/60 uppercase tracking-widest">3 min read</span>
                </div>
                <h4 className="text-xl font-mono uppercase tracking-tight text-text-primary mb-4 group-hover:text-accent transition-colors">
                  Zero Friction Existence
                </h4>
                <p className="text-text-muted font-light text-sm mb-8 flex-1 leading-relaxed">
                  Most projects die in the transition from contemplation to execution. Here's how to skip the friction entirely.
                </p>
                <div className="inline-flex items-center gap-3 text-[9px] font-mono uppercase tracking-[0.2em] text-text-muted group-hover:text-text-primary transition-all mt-auto font-bold">
                  Read Protocol <ArrowRight size={14} />
                </div>
              </div>
            </Link>

            {/* Post 3 */}
            <Link to="/blog/validate-startup-fast" className="group bg-surface/30 backdrop-blur-sm border border-border/60 rounded-[40px] overflow-hidden hover:border-accent/40 transition-all flex flex-col hover:shadow-xl hover:shadow-accent/5">
              <div className="h-56 overflow-hidden relative">
                <div className="absolute inset-0 bg-bg/40 group-hover:bg-transparent transition-colors z-10" />
                <img 
                  src="https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&q=80&w=800&h=400" 
                  alt="Data visualization" 
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 opacity-80 group-hover:opacity-100"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="p-10 flex-1 flex flex-col">
                <div className="flex items-center gap-4 mb-6">
                  <span className="px-3 py-1 bg-zinc-900 border border-border rounded text-[9px] font-mono uppercase tracking-[0.2em] text-text-muted font-bold">
                    Dynamics
                  </span>
                  <span className="text-[9px] font-mono text-text-muted/60 uppercase tracking-widest">5 min read</span>
                </div>
                <h4 className="text-xl font-mono uppercase tracking-tight text-text-primary mb-4 group-hover:text-accent transition-colors">
                  The Velocity Manifesto
                </h4>
                <p className="text-text-muted font-light text-sm mb-8 flex-1 leading-relaxed">
                  Validation is a contact sport. We architected Yacht for maximum exposure to reality at relativistic speeds.
                </p>
                <div className="inline-flex items-center gap-3 text-[9px] font-mono uppercase tracking-[0.2em] text-text-muted group-hover:text-text-primary transition-all mt-auto font-bold">
                  Read Protocol <ArrowRight size={14} />
                </div>
              </div>
            </Link>

            {/* Post 4 */}
            <Link to="/blog/why-builders-never-ship" className="group bg-surface/30 backdrop-blur-sm border border-border/60 rounded-[40px] overflow-hidden hover:border-accent/40 transition-all flex flex-col hover:shadow-xl hover:shadow-accent/5">
              <div className="h-56 overflow-hidden relative">
                <div className="absolute inset-0 bg-bg/40 group-hover:bg-transparent transition-colors z-10" />
                <img 
                  src="https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&q=80&w=800&h=400" 
                  alt="Laptop" 
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 opacity-80 group-hover:opacity-100"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="p-10 flex-1 flex flex-col">
                <div className="flex items-center gap-4 mb-6">
                  <span className="px-3 py-1 bg-zinc-900 border border-border rounded text-[9px] font-mono uppercase tracking-[0.2em] text-text-muted font-bold">
                    Critika
                  </span>
                  <span className="text-[9px] font-mono text-text-muted/60 uppercase tracking-widest">3 min read</span>
                </div>
                <h4 className="text-xl font-mono uppercase tracking-tight text-text-primary mb-4 group-hover:text-accent transition-colors">
                  Against Architectural Delay
                </h4>
                <p className="text-text-muted font-light text-sm mb-8 flex-1 leading-relaxed">
                  The real reason you haven't shipped anything isn't competence. It's your relationship with the production loop.
                </p>
                <div className="inline-flex items-center gap-3 text-[9px] font-mono uppercase tracking-[0.2em] text-text-muted group-hover:text-text-primary transition-all mt-auto font-bold">
                  Read Protocol <ArrowRight size={14} />
                </div>
              </div>
            </Link>
          </div>

          {/* CTA Footer */}
          <div className="text-center bg-bg border border-border/60 rounded-[48px] p-16 md:p-24 relative overflow-hidden shadow-2xl">
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(var(--accent-rgb),0.05),transparent_70%)]" />
            <div className="relative z-10">
              <h4 className="text-4xl md:text-6xl font-mono uppercase tracking-tighter text-text-primary mb-10 leading-[0.9]">Stop reading.<br /><span className="text-accent underline decoration-accent/20 underline-offset-[12px] decoration-1">Start shipping.</span></h4>
              <Link 
                to="/signup"
                className="px-10 py-5 bg-accent text-bg rounded-2xl font-mono uppercase text-sm tracking-[0.2em] font-bold hover:scale-[1.05] transition-all inline-flex items-center gap-3 shadow-2xl shadow-accent/20 active:scale-95"
              >
                Access Accelerator <ArrowRight size={18} />
              </Link>
            </div>
          </div>

        </div>
      </section>

      {/* Support Section */}
      <section id="support" className="px-8 py-32 bg-bg transition-colors duration-300">
        <div className="max-w-6xl mx-auto">
          <SupportForm />
        </div>
      </section>

      {/* Footer */}
      <footer className="p-12 border-t border-border bg-bg">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row justify-between items-start gap-12">
          <div className="space-y-6 max-w-xs">
            <div className="flex items-center gap-3 cursor-pointer" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
              <YachtLogo className="w-6 h-6" />
              <span className="font-mono text-lg uppercase tracking-widest text-text-primary">Yacht Labs</span>
            </div>
            <p className="text-[10px] font-mono text-text-muted uppercase tracking-widest leading-relaxed">
              Synthesizing the future of digital architecture. Build fast. Ship faster.
            </p>
            <div className="flex gap-4">
              <a href="https://github.com" target="_blank" rel="noopener noreferrer" className="p-2 border border-border rounded-lg text-text-muted hover:text-accent hover:border-accent/50 transition-all">
                <Github size={16} />
              </a>
              <a href="mailto:hello@yacht-labs.com" className="p-2 border border-border rounded-lg text-text-muted hover:text-accent hover:border-accent/50 transition-all">
                <Mail size={16} />
              </a>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-12 text-text-primary">
            <div className="space-y-4">
              <h5 className="text-[10px] font-mono uppercase tracking-[0.2em] text-text-primary font-bold">Product</h5>
              <div className="flex flex-col gap-2">
                <Link to="/product" className="text-[10px] font-mono text-text-muted hover:text-text-primary transition-colors">Synthesis Engine</Link>
                <Link to="/use-cases" className="text-[10px] font-mono text-text-muted hover:text-text-primary transition-colors">Use Cases</Link>
                <Link to="/solutions" className="text-[10px] font-mono text-text-muted hover:text-text-primary transition-colors">Solutions</Link>
                <Link to="/pricing" className="text-[10px] font-mono text-text-muted hover:text-text-primary transition-colors">Pricing</Link>
              </div>
            </div>
            <div className="space-y-4">
              <h5 className="text-[10px] font-mono uppercase tracking-[0.2em] text-text-primary font-bold">Resources</h5>
              <div className="flex flex-col gap-2">
                <Link to="/resources" className="text-[10px] font-mono text-text-muted hover:text-text-primary transition-colors">Resources Hub</Link>
                <Link to="/gallery" className="text-[10px] font-mono text-text-muted hover:text-text-primary transition-colors">Gallery</Link>
                <Link to="/documentation" className="text-[10px] font-mono text-text-muted hover:text-text-primary transition-colors">Documentation</Link>
                <Link to="/blog" className="text-[10px] font-mono text-text-muted hover:text-text-primary transition-colors">The Logbook</Link>
              </div>
            </div>
            <div className="space-y-4">
              <h5 className="text-[10px] font-mono uppercase tracking-[0.2em] text-text-primary font-bold">Company</h5>
              <div className="flex flex-col gap-2">
                <Link to="/about" className="text-[10px] font-mono text-text-muted hover:text-text-primary transition-colors">About Us</Link>
                <Link to="/privacy" className="text-[10px] font-mono text-text-muted hover:text-text-primary transition-colors">Privacy</Link>
                <Link to="/terms" className="text-[10px] font-mono text-text-muted hover:text-text-primary transition-colors">Terms</Link>
              </div>
            </div>
          </div>
        </div>
        <div className="max-w-6xl mx-auto mt-16 pt-8 border-t border-border flex justify-between items-center text-[10px] font-mono uppercase tracking-widest text-text-muted/50">
          <span>© {new Date().getFullYear()} Yacht Labs Inc. / All Rights Reserved.</span>
          <span>Status: Nominal</span>
        </div>
      </footer>
    </div>

  );
}
