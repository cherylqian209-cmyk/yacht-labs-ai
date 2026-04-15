import React, { useState, useEffect } from 'react';
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  useLocation,
  useNavigate,
  Link
} from 'react-router-dom';
import { auth, onAuthStateChanged, signOut, db, doc, onSnapshot, collection, query, where, getDocs, getRedirectResult } from './firebase';
import { ErrorBoundary } from './components/ErrorBoundary';
import LandingPage from './views/LandingPage';
import Playground from './views/Playground';
import Studio from './views/Studio';
import Success from './views/Success';
import Inference from './views/Inference';
import Synthesis from './views/Synthesis';
import Kinetics from './views/Kinetics';
import Acoustics from './views/Acoustics';
import Automation from './views/Automation';
import Onboarding from './views/Onboarding';
import OutreachTracker from './views/OutreachTracker';
import Settings from './views/Settings';
import ImportUpgrade from './views/Import';
import PublicView from './views/PublicView';
import Terms from './views/Terms';
import Privacy from './views/Privacy';
import Gallery from './views/Gallery';
import Marketplace from './views/Marketplace';
import Blog from './views/Blog';
import BlogPost from './views/BlogPost';
import { Documentation } from './views/Documentation';
import { useParams } from 'react-router-dom';
import UITour from './components/UITour';
import FeedbackButton from './components/FeedbackButton';
import SentimentSurvey from './components/SentimentSurvey';
import { trackEvent } from './lib/analytics';
import { Toaster } from 'sonner';
import {
  LayoutDashboard,
  Sparkles,
  Layers,
  Zap,
  Waves,
  Repeat,
  LogOut,
  Menu,
  X,
  Settings as SettingsIcon,
  Store,
  ArrowDownToLine,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const Sidebar = ({ user }: { user: any }) => {
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(true);

  const navItems = [
    { name: 'Dashboard', path: '/studio', icon: LayoutDashboard },
    { name: 'Playground', path: '/playground', icon: Layers },
    { name: 'Think', path: '/studio/think', icon: Sparkles },
    { name: 'Build', path: '/studio/build', icon: Layers },
    { name: 'Ship', path: '/studio/ship', icon: Zap },
    { name: 'Listen', path: '/studio/listen', icon: Waves },
    { name: 'Repeat', path: '/studio/repeat', icon: Repeat },
    { name: 'Import', path: '/studio/import', icon: ArrowDownToLine },
    { name: 'Marketplace', path: '/studio/marketplace', icon: Store },
    { name: 'Settings', path: '/studio/settings', icon: SettingsIcon },
  ];

  return (
    <div 
      id="sidebar-nav"
      className={`h-screen bg-[#050505] border-r border-[#222222] flex flex-col transition-all duration-300 ${isOpen ? 'w-64' : 'w-20'}`}
    >
      <div className="p-6 flex items-center justify-between border-b border-[#222222]">
        {isOpen && (
          <div className="flex items-center gap-3">
            <div className="grid grid-cols-3 gap-0.5 w-5 h-5">
              {[...Array(9)].map((_, i) => (
                <div key={i} className={`w-full h-full ${i % 2 === 0 ? 'bg-white' : 'bg-[#333333]'}`} />
              ))}
            </div>
            <span className="font-mono text-xl tracking-tighter uppercase text-white">Yacht Labs</span>
          </div>
        )}
        <button onClick={() => setIsOpen(!isOpen)} className="text-[#888888] hover:text-white transition-colors">
          {isOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      <nav className="flex-1 px-4 space-y-1 mt-6">
        {navItems.map((item) => {
          const isActive = location.pathname === item.path;
          const projectId = new URLSearchParams(location.search).get('project');
          const pathWithProject = projectId ? `${item.path}?project=${projectId}` : item.path;
          
          return (
            <Link
              key={item.path}
              to={pathWithProject}
              className={`flex items-center p-3 rounded-lg transition-colors ${
                isActive ? 'bg-[#111111] text-white border border-[#333333]' : 'text-[#888888] hover:bg-[#111111] hover:text-white border border-transparent'
              }`}
            >
              <item.icon size={18} className={isActive ? 'text-[#0074D9]' : ''} />
              {isOpen && <span className="ml-4 font-mono text-xs uppercase tracking-widest font-semibold">{item.name}</span>}
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-[#222222] bg-[#0A0A0A]">
        <div className="flex items-center mb-4 px-2">
          <img src={user?.photoURL || ''} alt="" className="w-8 h-8 rounded-full border border-[#333333]" />
          {isOpen && (
            <div className="ml-3 overflow-hidden">
              <p className="font-mono text-xs text-white truncate">{user?.displayName}</p>
              <p className="font-mono text-[10px] text-[#888888] truncate">{user?.email}</p>
            </div>
          )}
        </div>
        <button 
          onClick={() => signOut(auth)}
          className="w-full flex items-center p-3 text-[#888888] hover:text-[#FF4444] hover:bg-[#FF4444]/10 rounded-lg transition-colors border border-transparent hover:border-[#FF4444]/20"
        >
          <LogOut size={18} />
          {isOpen && <span className="ml-4 font-mono text-xs uppercase tracking-widest font-semibold">Sign Out</span>}
        </button>
      </div>
    </div>
  );
};

const ThreadRedirect = () => {
  const { id } = useParams();
  return <Navigate to={`/studio/outreach?lead=${id}`} replace />;
};

export default function App() {
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [pendingSurvey, setPendingSurvey] = useState<{ id: string, projectId: string } | null>(null);
  const AUTH_BOOT_TIMEOUT_MS = 8000;
  const PROFILE_BOOT_TIMEOUT_MS = 10000;
  const PROFILE_CACHE_KEY_PREFIX = 'yl_profile_cache';

  const getCachedProfile = (uid: string) => {
    try {
      const raw = localStorage.getItem(`${PROFILE_CACHE_KEY_PREFIX}:${uid}`);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  };

  const setCachedProfile = (uid: string, nextProfile: any) => {
    try {
      localStorage.setItem(`${PROFILE_CACHE_KEY_PREFIX}:${uid}`, JSON.stringify(nextProfile));
    } catch {
      // Ignore storage failures.
    }
  };

  useEffect(() => {
    // Process any pending redirect sign-in result, then subscribe to auth state.
    // getRedirectResult resolves quickly when there is no pending result (null),
    // so this does not meaningfully delay the initial render.
    getRedirectResult(auth).catch((err: any) => {
      if (err.code !== 'auth/no-current-user') {
        console.error('Redirect sign-in error:', err);
      }
    });

    const authBootTimeout = setTimeout(() => {
      // Avoid infinite splash-screen if auth bootstrap gets stuck.
      setLoading(false);
    }, AUTH_BOOT_TIMEOUT_MS);

    const unsubscribeAuth = onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (!u) {
        setProfile(null);
        setLoading(false);
      }
      clearTimeout(authBootTimeout);
    });
    return () => {
      clearTimeout(authBootTimeout);
      unsubscribeAuth();
    };
  }, []);

  // Check for pending surveys (deployments > 24h old)
  useEffect(() => {
    if (!user) return;

    const checkSurveys = async () => {
      try {
        const q = query(
          collection(db, 'deployments'),
          where('surveyCompleted', '!=', true)
        );
        
        const querySnapshot = await getDocs(q);
        const now = new Date().getTime();
        const oneDayInMs = 24 * 60 * 60 * 1000;

        const overdueDeployment = querySnapshot.docs.find(doc => {
          const data = doc.data();
          const deployedAt = data.deployedAt?.seconds * 1000;
          // Only show survey if it's been 24 hours since deployment
          return deployedAt && (now - deployedAt) > oneDayInMs;
        });

        if (overdueDeployment) {
          setPendingSurvey({
            id: overdueDeployment.id,
            projectId: overdueDeployment.data().projectId
          });
        }
      } catch (error) {
        console.error("Error checking surveys:", error);
      }
    };

    checkSurveys();
  }, [user]);

  useEffect(() => {
    if (user) {
      const profileBootTimeout = setTimeout(() => {
        console.warn('Profile fetch timeout: continuing with onboarding-safe defaults.');
        setProfile((prev: any) => prev || getCachedProfile(user.uid) || { onboarded: false });
        setLoading(false);
      }, PROFILE_BOOT_TIMEOUT_MS);

      const unsubscribeProfile = onSnapshot(
        doc(db, 'users', user.uid),
        (snap) => {
          const nextProfile = snap.exists() ? snap.data() : { onboarded: false };
          setProfile(nextProfile);
          if (snap.exists()) {
            setCachedProfile(user.uid, nextProfile);
          }
          setLoading(false);
          clearTimeout(profileBootTimeout);
        },
        (err) => {
          // Firestore error (e.g. permission denied) — still unblock the UI.
          console.error('Profile fetch error:', err);
          setProfile((prev: any) => prev || getCachedProfile(user.uid) || { onboarded: false });
          setLoading(false);
          clearTimeout(profileBootTimeout);
        }
      );
      return () => {
        clearTimeout(profileBootTimeout);
        unsubscribeProfile();
      };
    }
  }, [user]);

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <motion.div 
          animate={{ rotate: 360 }}
          transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
          className="w-8 h-8 border-2 border-zinc-800 border-t-zinc-100 rounded-full"
        />
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <Router>
        <AppContent 
          user={user} 
          profile={profile} 
          pendingSurvey={pendingSurvey} 
          setPendingSurvey={setPendingSurvey} 
        />
      </Router>
    </ErrorBoundary>
  );
}

function AppContent({ user, profile, pendingSurvey, setPendingSurvey }: any) {
  const location = useLocation();
  const navigate = useNavigate();
  const [lastBuild, setLastBuild] = useState<{ brief: string | null, files: { name: string, content: string }[], docId: string | null } | null>(null);
  const hasOnboardingSessionBypass = sessionStorage.getItem('onboardingComplete') === 'true';

  // After a redirect sign-in, honour the destination that was saved before the redirect.
  useEffect(() => {
    if (user) {
      const redirectTo = sessionStorage.getItem('authRedirectTo');
      if (redirectTo) {
        sessionStorage.removeItem('authRedirectTo');
        navigate(redirectTo, { replace: true });
      }
    }
  }, [user]);

  // Track page views
  useEffect(() => {
    trackEvent('page_view', { path: location.pathname });
  }, [location.pathname]);

  return (
    <>
      <Toaster position="top-right" theme="dark" />
      <FeedbackButton user={user} />
      {pendingSurvey && (
        <SentimentSurvey 
          deploymentId={pendingSurvey.id} 
          projectId={pendingSurvey.projectId} 
          onClose={() => setPendingSurvey(null)} 
        />
      )}
      <Routes>
        <Route path="/" element={user ? <Navigate to="/studio" /> : <LandingPage />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/gallery" element={<Gallery />} />
        <Route path="/marketplace" element={<Marketplace />} />
        <Route path="/blog" element={<Blog />} />
        <Route path="/blog/:slug" element={<BlogPost />} />
        <Route path="/docs" element={<Documentation />} />
        <Route path="/pub/:id" element={<PublicView />} />
        <Route path="/thread/:id" element={<ThreadRedirect />} />
        <Route path="/playground" element={<Playground />} />
        <Route 
          path="/studio/*" 
          element={
            user ? (
              (profile?.onboarded || hasOnboardingSessionBypass) ? (
                <div className="flex bg-[#050505] min-h-screen">
                  <Sidebar user={user} />
                  <main id="main-canvas" className="flex-1 overflow-auto relative bg-[#050505]">
                    <UITour />
                    <Routes>
                      <Route index element={<Studio profile={profile} />} />
                      <Route path="success" element={<Success />} />
                      <Route path="think" element={<Inference profile={profile} />} />
                      <Route path="build" element={<Synthesis profile={profile} lastBuild={lastBuild} setLastBuild={setLastBuild} />} />
                      <Route path="ship" element={<Kinetics profile={profile} />} />
                      <Route path="listen" element={<Acoustics profile={profile} />} />
                      <Route path="outreach" element={<OutreachTracker profile={profile} />} />
                      <Route path="repeat" element={<Automation profile={profile} />} />
                      <Route path="import" element={<ImportUpgrade profile={profile} />} />
                      <Route path="marketplace" element={<Marketplace profile={profile} />} />
                      <Route path="settings" element={<Settings profile={profile} />} />
                    </Routes>
                  </main>
                </div>
              ) : (
                <Onboarding />
              )
            ) : (
              <Navigate to="/" />
            )
          } 
        />
      </Routes>
    </>
  );
}
