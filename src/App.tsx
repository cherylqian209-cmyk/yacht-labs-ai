import React, { useState, useEffect } from 'react';
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  useLocation,
  useNavigate,
  useParams,
  Link,
} from 'react-router-dom';
import {
  auth,
  onAuthStateChanged,
  signOut,
  db,
  doc,
  onSnapshot,
  getRedirectResult,
} from './firebase';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppStateProvider } from './context/AppStateContext';

// Views
import LandingPage from './views/LandingPage';
import Onboarding from './views/Onboarding';
import Home from './views/Home';
import Builder from './views/Builder';
import Plan from './views/Plan';
import Playground from './views/Playground';
import Build from './views/Build';
import Deploy from './views/Deploy';
import Billing from './views/Billing';
import Settings from './views/Settings';
import Success from './views/Success';
import PublicView from './views/PublicView';
import Terms from './views/Terms';
import Privacy from './views/Privacy';
import Gallery from './views/Gallery';
import Marketplace from './views/Marketplace';
import Blog from './views/Blog';
import BlogPost from './views/BlogPost';
import { Documentation } from './views/Documentation';

import FeedbackButton from './components/FeedbackButton';
import { trackEvent } from './lib/analytics';
import { Toaster } from 'sonner';
import {
  Sparkles,
  CreditCard,
  Settings as SettingsIcon,
  LogOut,
  ChevronLeft,
  Menu,
  X,
} from 'lucide-react';
import { motion } from 'framer-motion';

// ---------------------------------------------------------------------------
// Project sidebar — shown for /studio/:projectId/* routes
// ---------------------------------------------------------------------------
function ProjectSidebar({ user, projectId }: { user: any; projectId: string }) {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);

  const base = `/studio/${projectId}`;
  const navItems = [
    { name: 'Home', path: base, icon: Sparkles, exact: true },
    { name: 'Plan', path: `${base}/plan`, icon: Sparkles },
    { name: 'Playground', path: `${base}/playground`, icon: Sparkles },
    { name: 'Build', path: `${base}/build`, icon: Sparkles },
    { name: 'Deploy', path: `${base}/deploy`, icon: Sparkles },
    { name: 'Billing', path: `${base}/billing`, icon: CreditCard },
    { name: 'Settings', path: `${base}/settings`, icon: SettingsIcon },
  ];

  return (
    <div
      id="sidebar-nav"
      className={`bg-[#050505] border-r border-[#222222] flex flex-col flex-shrink-0 transition-all duration-200 ${
        collapsed ? 'w-[60px]' : 'w-56'
      }`}
    >
      {/* Logo + collapse */}
      <div className="p-4 flex items-center justify-between border-b border-[#222222] min-h-[56px]">
        {!collapsed && (
          <Link to="/app" className="flex items-center gap-2 min-w-0">
            <div className="grid grid-cols-3 gap-0.5 w-4 h-4 flex-shrink-0">
              {[...Array(9)].map((_, i) => (
                <div key={i} className={`w-full h-full ${i % 2 === 0 ? 'bg-white' : 'bg-[#444]'}`} />
              ))}
            </div>
            <span className="font-mono text-sm tracking-tighter uppercase text-white truncate">
              Yacht Labs
            </span>
          </Link>
        )}
        <button
          onClick={() => setCollapsed(c => !c)}
          className="text-[#666] hover:text-white transition-colors flex-shrink-0"
        >
          {collapsed ? <Menu size={16} /> : <X size={16} />}
        </button>
      </div>

      {/* Back to workspace */}
      <div className="px-3 pt-3">
        <Link
          to="/app"
          className="flex items-center gap-2 px-2 py-1.5 rounded text-[#666] hover:text-white hover:bg-[#111] transition-colors text-[10px] font-mono uppercase tracking-widest"
        >
          <ChevronLeft size={12} />
          {!collapsed && 'All Projects'}
        </Link>
      </div>

      {/* Nav items */}
      <nav className="flex-1 px-3 space-y-0.5 mt-2">
        {navItems.map(item => {
          const isActive = item.exact
            ? location.pathname === item.path
            : location.pathname.startsWith(item.path) &&
              (item.exact || location.pathname === item.path || location.pathname.startsWith(item.path + '/'));
          return (
            <Link
              key={item.path}
              to={item.path}
              title={collapsed ? item.name : undefined}
              className={`flex items-center gap-3 px-2 py-2 rounded-lg transition-colors ${
                isActive
                  ? 'bg-[#111] text-white'
                  : 'text-[#666] hover:bg-[#0d0d0d] hover:text-[#ccc]'
              }`}
            >
              <item.icon size={16} className={isActive ? 'text-[#0074D9]' : ''} />
              {!collapsed && (
                <span className="font-mono text-[11px] uppercase tracking-widest font-medium">
                  {item.name}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* User */}
      <div className="p-3 border-t border-[#222]">
        <div className={`flex items-center gap-2 mb-2 ${collapsed ? 'justify-center' : ''}`}>
          <img
            src={user?.photoURL || ''}
            alt=""
            className="w-7 h-7 rounded-full border border-[#333] flex-shrink-0"
          />
          {!collapsed && (
            <div className="min-w-0">
              <p className="font-mono text-[10px] text-white truncate">{user?.displayName}</p>
              <p className="font-mono text-[9px] text-[#666] truncate">{user?.email}</p>
            </div>
          )}
        </div>
        <button
          onClick={() => signOut(auth)}
          title="Sign out"
          className="w-full flex items-center justify-center gap-2 px-2 py-1.5 text-[#666] hover:text-[#ff4444] hover:bg-[#ff4444]/10 rounded transition-colors"
        >
          <LogOut size={14} />
          {!collapsed && (
            <span className="font-mono text-[10px] uppercase tracking-widest">Sign Out</span>
          )}
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Project layout wrapper — provides AppStateProvider + sidebar
// ---------------------------------------------------------------------------
function ProjectLayout({ user, profile }: { user: any; profile: any }) {
  const { projectId } = useParams<{ projectId: string }>();
  if (!projectId) return <Navigate to="/app" replace />;
  const base = `/studio/${projectId}`;

  return (
    <AppStateProvider projectId={projectId}>
      {/* Keep only one page scroller: sidebar stays stable while main content scrolls. */}
      <div className="flex h-screen overflow-hidden bg-[#050505]">
        <ProjectSidebar user={user} projectId={projectId} />
        {/* Old nested wrappers caused sidebar desync/clipping on long pages. */}
        <main className="flex-1 min-h-0 overflow-y-auto relative bg-[#050505]">
          <Routes>
            <Route index element={<Builder />} />
            <Route path="plan" element={<Plan profile={profile} />} />
            <Route path="playground" element={<Playground />} />
            <Route path="build" element={<Build profile={profile} />} />
            <Route path="build/run/:buildId" element={<Build profile={profile} />} />
            <Route path="deploy" element={<Deploy profile={profile} />} />
            <Route path="billing" element={<Billing profile={profile} />} />
            <Route path="settings" element={<Settings profile={profile} />} />
            <Route path="success" element={<Success />} />
          </Routes>
        </main>
      </div>
    </AppStateProvider>
  );
}

// ---------------------------------------------------------------------------
// App shell
// ---------------------------------------------------------------------------
export default function App() {
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const PROFILE_CACHE_KEY_PREFIX = 'yl_profile_cache';

  const getCachedProfile = (uid: string) => {
    try {
      const raw = localStorage.getItem(`${PROFILE_CACHE_KEY_PREFIX}:${uid}`);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  };

  const setCachedProfile = (uid: string, data: any) => {
    try {
      localStorage.setItem(`${PROFILE_CACHE_KEY_PREFIX}:${uid}`, JSON.stringify(data));
    } catch { /* ignore */ }
  };

  // Auth
  useEffect(() => {
    getRedirectResult(auth).catch((err: any) => {
      if (err.code !== 'auth/no-current-user') console.error('Redirect sign-in error:', err);
    });

    const timeout = setTimeout(() => setLoading(false), 8000);
    const unsub = onAuthStateChanged(auth, u => {
      setUser(u);
      if (!u) { setProfile(null); setLoading(false); }
      clearTimeout(timeout);
    });
    return () => { clearTimeout(timeout); unsub(); };
  }, []);

  // Profile
  useEffect(() => {
    if (!user) return;
    const timeout = setTimeout(() => {
      setProfile((p: any) => p || getCachedProfile(user.uid) || { onboarded: false });
      setLoading(false);
    }, 10000);
    const unsub = onSnapshot(
      doc(db, 'users', user.uid),
      snap => {
        const data = snap.exists() ? snap.data() : { onboarded: false };
        setProfile(data);
        if (snap.exists()) setCachedProfile(user.uid, data);
        setLoading(false);
        clearTimeout(timeout);
      },
      err => {
        console.error('Profile fetch error:', err);
        setProfile((p: any) => p || getCachedProfile(user.uid) || { onboarded: false });
        setLoading(false);
        clearTimeout(timeout);
      },
    );
    return () => { clearTimeout(timeout); unsub(); };
  }, [user]);

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
          className="w-8 h-8 border-2 border-zinc-800 border-t-zinc-100 rounded-full"
        />
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <Router>
        <AppRoutes user={user} profile={profile} />
      </Router>
    </ErrorBoundary>
  );
}

function AppRoutes({ user, profile }: { user: any; profile: any }) {
  const location = useLocation();
  const navigate = useNavigate();
  const hasOnboardingBypass = sessionStorage.getItem('onboardingComplete') === 'true';

  useEffect(() => {
    if (user) {
      const redirectTo = sessionStorage.getItem('authRedirectTo');
      if (redirectTo) { sessionStorage.removeItem('authRedirectTo'); navigate(redirectTo, { replace: true }); }
    }
  }, [user]);

  useEffect(() => {
    trackEvent('page_view', { path: location.pathname });
  }, [location.pathname]);

  const isOnboarded = profile?.onboarded || hasOnboardingBypass;

  // Guard for authenticated studio routes
  const requireAuth = (el: React.ReactNode) => {
    if (!user) return <Navigate to="/" replace />;
    if (!isOnboarded) return <Onboarding />;
    return el;
  };

  return (
    <>
      <Toaster position="top-right" theme="dark" />
      <FeedbackButton user={user} />
      <Routes>
        {/* Public */}
        <Route path="/" element={user ? <Navigate to="/app" replace /> : <LandingPage />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/gallery" element={<Gallery />} />
        <Route path="/marketplace" element={<Marketplace />} />
        <Route path="/blog" element={<Blog />} />
        <Route path="/blog/:slug" element={<BlogPost />} />
        <Route path="/docs" element={<Documentation />} />

        {/* Public app views (hosted builds) */}
        <Route path="/pub/:id" element={<PublicView />} />
        <Route path="/preview/:buildId" element={<PublicView mode="preview" />} />
        <Route path="/live/:deploymentId" element={<PublicView mode="live" />} />

        {/* Workspace home */}
        <Route
          path="/app"
          element={requireAuth(<Home profile={profile} />)}
        />
        <Route
          path="/app/projects/new"
          element={requireAuth(<Home profile={profile} showNewProject />)}
        />

        {/* Project studio — project-based routes */}
        <Route
          path="/studio/:projectId/*"
          element={requireAuth(<ProjectLayout user={user} profile={profile} />)}
        />

        {/* Legacy redirects */}
        <Route path="/studio" element={<Navigate to="/app" replace />} />
        <Route path="/studio/think" element={<Navigate to="/app" replace />} />
        <Route path="/studio/build" element={<Navigate to="/app" replace />} />
        <Route path="/studio/ship" element={<Navigate to="/app" replace />} />
        <Route path="/studio/settings" element={<Navigate to="/app" replace />} />
        <Route path="/playground" element={<Navigate to="/app" replace />} />

        {/* Catch-all */}
        <Route path="*" element={<Navigate to={user ? '/app' : '/'} replace />} />
      </Routes>
    </>
  );
}
