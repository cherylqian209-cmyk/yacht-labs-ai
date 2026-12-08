import React, { useState } from 'react';
import { useNavigate, useSearchParams, Link, useLocation } from 'react-router-dom';
import { auth, googleProvider, signInWithPopup, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail, handleGoogleLogin } from '../firebase';
import { YachtLogo } from '../components/YachtLogo';
import { motion, AnimatePresence } from 'framer-motion';
import { Mail, Lock, ArrowRight, Github, Sparkles, AlertCircle, Loader2 } from 'lucide-react';
import { toast, Toaster } from 'sonner';
import { useTheme } from '../contexts/ThemeContext';

export default function AuthPage() {
  const { theme } = useTheme();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const isSignUp = searchParams.get('mode') === 'signup' || location.pathname === '/signup';
  
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      if (isSignUp) {
        await createUserWithEmailAndPassword(auth, email, password);
        toast.success("Account created successfully!");
      } else {
        await signInWithEmailAndPassword(auth, email, password);
        toast.success("Logged in successfully!");
      }
      navigate('/studio');
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Authentication failed");
      toast.error(err.message || "Authentication failed");
    } finally {
      setIsLoading(false);
    }
  };

  const onGoogleLogin = async () => {
    try {
      await handleGoogleLogin();
      navigate('/studio');
    } catch (err: any) {
      toast.error("Google login failed");
    }
  };

  return (
    <div className="min-h-screen bg-bg text-text-primary flex flex-col items-center justify-center p-6 relative overflow-hidden transition-colors duration-300">
      <Toaster position="top-right" theme={theme} />
      
      {/* Background Decor */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-accent/5 rounded-full blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-accent/5 rounded-full blur-[120px]" />
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md relative z-10"
      >
        <div className="flex flex-col items-center mb-12">
          <Link to="/" className="flex items-center gap-3 mb-8">
            <YachtLogo className="w-8 h-8" />
            <span className="font-mono text-2xl tracking-tighter uppercase text-text-primary">Yacht Labs</span>
          </Link>
          <h1 className="text-4xl font-sans font-bold tracking-tight text-center mb-2">
            {isSignUp ? "Build the future." : "Welcome back."}
          </h1>
          <p className="text-text-muted font-mono text-[10px] uppercase tracking-[.2em]">
            {isSignUp ? "Mission Control Acquisition" : "Authentication Required"}
          </p>
        </div>

        <div className="bg-surface border border-border rounded-3xl p-8 shadow-2xl backdrop-blur-xl">
          <form onSubmit={handleEmailAuth} className="space-y-6">
            <div className="space-y-2">
              <label className="text-[10px] font-mono uppercase tracking-widest text-text-muted ml-1">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-text-muted" size={16} />
                <input 
                  type="email" 
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-bg border border-border rounded-xl py-4 pl-12 pr-6 text-sm focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-all text-text-primary"
                  placeholder="name@company.com"
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between items-center ml-1">
                <label className="text-[10px] font-mono uppercase tracking-widest text-text-muted">Password</label>
                {!isSignUp && (
                  <button 
                    type="button"
                    onClick={() => {
                        if(!email) { toast.error("Enter your email first"); return; }
                        sendPasswordResetEmail(auth, email).then(() => toast.success("Reset link sent!"));
                    }}
                    className="text-[10px] font-mono uppercase tracking-widest text-accent hover:underline"
                  >
                    Forgot?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-text-muted" size={16} />
                <input 
                  type="password" 
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-bg border border-border rounded-xl py-4 pl-12 pr-6 text-sm focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-all text-text-primary"
                  placeholder="••••••••"
                  required
                  minLength={6}
                />
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2 p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-500 text-xs animate-shake">
                <AlertCircle size={14} />
                <span>{error}</span>
              </div>
            )}

            <button 
              type="submit"
              disabled={isLoading}
              className="w-full py-4 bg-text-primary text-bg font-mono uppercase tracking-widest text-xs font-bold rounded-xl hover:opacity-90 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isLoading ? <Loader2 className="animate-spin" size={16} /> : (
                <>
                  {isSignUp ? "Initialize Account" : "Access Studio"}
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>

          <div className="mt-8 relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center text-[10px] uppercase font-mono tracking-widest">
              <span className="bg-surface px-4 text-text-muted">Or continue with</span>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-4">
            <button 
              onClick={onGoogleLogin}
              className="flex items-center justify-center gap-3 py-3 bg-bg border border-border rounded-xl hover:bg-surface-hover transition-all text-xs font-mono uppercase tracking-widest text-text-primary"
            >
              <img src="https://svgl.app/library/google.svg" alt="Google" className="h-4 w-auto" />
              Google
            </button>
            <button 
              className="flex items-center justify-center gap-3 py-3 bg-bg border border-border rounded-xl hover:bg-surface-hover transition-all text-xs font-mono uppercase tracking-widest opacity-50 cursor-not-allowed text-text-secondary"
              disabled
            >
              <Github size={16} />
              GitHub
            </button>
          </div>
        </div>

        <p className="mt-8 text-center text-text-muted text-[10px] font-mono uppercase tracking-widest">
          {isSignUp ? "Already have an account?" : "Don't have an account?"} {' '}
          <Link to={isSignUp ? "/login" : "/signup"} className="text-text-primary hover:underline">
            {isSignUp ? "Log In" : "Sign Up Free"}
          </Link>
        </p>
      </motion.div>

      {/* Footer Meta */}
      <div className="mt-20 flex items-center gap-8 text-[9px] font-mono uppercase tracking-widest text-text-muted">
        <Link to="/terms" className="hover:text-text-primary">Terms of Service</Link>
        <Link to="/privacy" className="hover:text-text-primary">Privacy Policy</Link>
        <span className="flex items-center gap-2">
          <Sparkles size={10} />
          AI Powered Studio
        </span>
      </div>
    </div>
  );
}
