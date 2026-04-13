import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Layers, Zap } from 'lucide-react';
import { auth, googleProvider, signInWithPopup, signInWithRedirect } from '../firebase';
import Hero from '../components/Hero';

// ─── Data ─────────────────────────────────────────────────────────────────────

const GALLERY_ITEMS = [
  { title: 'Pomodoro App', date: 'April 10, 2026' },
  { title: 'Project Management', date: 'April 9, 2026' },
  { title: 'Creator CRM', date: 'April 8, 2026' },
];

const WORKFLOW_STEPS = [
  {
    label: 'THINK',
    Icon: Sparkles,
    description:
      'Describe your idea in plain language. AI structures it into a product plan — features, user stories, and architecture.',
  },
  {
    label: 'BUILD',
    Icon: Layers,
    description:
      'Generate working HTML, CSS, and JavaScript from your plan. Preview and iterate live in a browser sandbox.',
  },
  {
    label: 'SHIP',
    Icon: Zap,
    description:
      'Deploy with one click. Get a live public URL and a launch kit ready to share immediately.',
  },
];

const PRICING_TIERS: {
  name: string;
  price: string;
  period: string;
  features: string[];
  cta: string;
  plan: string | null;
  highlighted: boolean;
}[] = [
  {
    name: 'FREE',
    price: '$0',
    period: 'forever',
    features: ['1 active project', 'Think & Build', 'Manual Ship'],
    cta: 'Start for Free',
    plan: null,
    highlighted: false,
  },
  {
    name: 'FOUNDER',
    price: '$29',
    period: 'lifetime',
    features: [
      'Unlimited projects',
      'Full Think → Build → Ship',
      'Early Repeat access',
      'Founder certificate',
      'Code: YACHT29',
    ],
    cta: 'Unlock Founder Access',
    plan: 'founder',
    highlighted: true,
  },
  {
    name: 'PRO',
    price: '$99',
    period: 'per month',
    features: [
      'Unlimited projects',
      'Advanced Build engine',
      'Full Ship automation',
      'Priority support',
    ],
    cta: 'Start Pro Lab',
    plan: 'pro',
    highlighted: false,
  },
];

// ─── Auth helper ───────────────────────────────────────────────────────────────

async function triggerSignIn(redirectTo: string = '/studio'): Promise<void> {
  try {
    await signInWithPopup(auth, googleProvider);
    // App.tsx's onAuthStateChanged picks up the new user and redirects to /studio.
    // The sessionStorage key is only used by signInWithRedirect flows.
  } catch (error: any) {
    if (error.code === 'auth/popup-blocked') {
      sessionStorage.setItem('authRedirectTo', redirectTo);
      signInWithRedirect(auth, googleProvider);
    } else if (
      error.code !== 'auth/cancelled-popup-request' &&
      error.code !== 'auth/popup-closed-by-user'
    ) {
      console.error('Sign-in error:', error);
    }
  }
}

// ─── Shared sign-in button ─────────────────────────────────────────────────────

function SignInButton({ label = 'Sign In' }: { label?: string }) {
  const [loading, setLoading] = useState(false);

  const handleClick = async () => {
    setLoading(true);
    try {
      await triggerSignIn('/studio');
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleClick}
      disabled={loading}
      className="tech-button"
    >
      {loading ? 'Signing in…' : label}
    </button>
  );
}

// ─── Pricing CTA button ────────────────────────────────────────────────────────

function PricingButton({
  plan,
  cta,
  highlighted,
}: {
  plan: string | null;
  cta: string;
  highlighted: boolean;
}) {
  const [loading, setLoading] = useState(false);
  const redirectTo = plan ? `/studio/settings?upgrade=${plan}` : '/studio';

  const handleClick = async () => {
    setLoading(true);
    try {
      await triggerSignIn(redirectTo);
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleClick}
      disabled={loading}
      className={`w-full mt-6 py-3 ${highlighted ? 'tech-button' : 'tech-button-secondary'}`}
    >
      {loading ? 'Signing in…' : cta}
    </button>
  );
}

// ─── Page ──────────────────────────────────────────────────────────────────────

export default function LandingPage() {
  return (
    <div className="bg-[#050505] text-white">

      {/* ── Navbar ──────────────────────────────────────────────────────────── */}
      <nav className="fixed top-0 left-0 right-0 z-50 h-16 border-b border-[#222222] bg-[#050505]/95 backdrop-blur-sm flex items-center">
        <div className="mx-auto w-full max-w-6xl px-6 flex items-center justify-between">

          {/* Logo */}
          <div className="flex items-center gap-3">
            <div className="grid grid-cols-3 gap-0.5 w-[18px] h-[18px] flex-shrink-0">
              {[...Array(9)].map((_, i) => (
                <div
                  key={i}
                  className={`w-full h-full ${i % 2 === 0 ? 'bg-white' : 'bg-[#333333]'}`}
                />
              ))}
            </div>
            <span className="font-mono text-sm tracking-[0.2em] uppercase">Yacht Labs</span>
          </div>

          {/* Links + CTA */}
          <div className="flex items-center gap-6">
            <Link
              to="/gallery"
              className="hidden sm:block font-mono text-[11px] uppercase tracking-[0.16em] text-[#888888] hover:text-white transition-colors"
            >
              Gallery
            </Link>
            <Link
              to="/docs"
              className="hidden sm:block font-mono text-[11px] uppercase tracking-[0.16em] text-[#888888] hover:text-white transition-colors"
            >
              Docs
            </Link>
            <a
              href="#pricing"
              className="hidden sm:block font-mono text-[11px] uppercase tracking-[0.16em] text-[#888888] hover:text-white transition-colors"
            >
              Pricing
            </a>
            <SignInButton />
          </div>
        </div>
      </nav>

      {/* ── Hero (full-viewport, existing component) ─────────────────────── */}
      <Hero />

      {/* ── Content sections ─────────────────────────────────────────────── */}
      <div className="mx-auto max-w-6xl px-6 pb-24 space-y-24">

        {/* Workflow */}
        <section>
          <p className="tech-label mb-8">How it works</p>
          <div className="grid gap-4 md:grid-cols-3">
            {WORKFLOW_STEPS.map((step) => (
              <div key={step.label} className="tech-panel p-6">
                <div className="flex items-center gap-3 mb-4">
                  <step.Icon size={16} className="text-[#0074D9] flex-shrink-0" />
                  <span className="font-mono text-[11px] uppercase tracking-[0.15em] font-semibold text-white">
                    {step.label}
                  </span>
                </div>
                <p className="text-sm text-[#888888] leading-relaxed">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Gallery */}
        <section>
          <div className="flex items-center justify-between mb-8">
            <p className="tech-label">Built with Yacht Labs</p>
            <Link
              to="/gallery"
              className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#888888] hover:text-white transition-colors"
            >
              View all →
            </Link>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {GALLERY_ITEMS.map((item) => (
              <Link
                to="/gallery"
                key={item.title}
                className="tech-panel p-4 block hover:border-[#333333] transition-colors group"
              >
                <div className="h-32 rounded-lg bg-[#0A0A0A] border border-[#222222] group-hover:border-[#333333] transition-colors mb-4" />
                <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-white font-semibold">
                  {item.title}
                </p>
                <div className="mt-3 flex items-center justify-between">
                  <span className="font-mono text-[10px] text-[#555555]">{item.date}</span>
                  <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#0074D9] border border-[#0074D9]/30 bg-[#0074D9]/10 px-2 py-0.5 rounded">
                    LIVE
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing">
          <p className="tech-label mb-8">Pricing</p>
          <div className="grid gap-4 lg:grid-cols-3">
            {PRICING_TIERS.map((tier) => (
              <div
                key={tier.name}
                className={`tech-panel p-6 flex flex-col ${
                  tier.highlighted ? 'border-[#0074D9]/40 bg-[#0074D9]/5' : ''
                }`}
              >
                {tier.highlighted && (
                  <span className="founder-badge self-start mb-5">FOUNDER</span>
                )}
                <p className="tech-label">{tier.name}</p>
                <div className="mt-3 mb-6 flex items-baseline gap-1.5">
                  <span className="font-mono text-3xl font-bold text-white">{tier.price}</span>
                  <span className="font-mono text-[11px] text-[#555555]">/ {tier.period}</span>
                </div>
                <ul className="space-y-2.5 flex-1">
                  {tier.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2">
                      <span className="font-mono text-[#0074D9] text-[11px] mt-0.5 flex-shrink-0">–</span>
                      <span className="font-mono text-[11px] text-[#888888]">{feature}</span>
                    </li>
                  ))}
                </ul>
                <PricingButton
                  plan={tier.plan}
                  cta={tier.cta}
                  highlighted={tier.highlighted}
                />
              </div>
            ))}
          </div>
        </section>

        {/* Final CTA */}
        <section className="tech-panel p-10 md:p-16 text-center">
          <p className="font-mono text-2xl md:text-3xl font-bold uppercase tracking-tight mb-3">
            Idea to working app.
          </p>
          <p className="font-mono text-sm text-[#888888] mb-8">
            Start for free. No credit card required.
          </p>
          <SignInButton label="Start Building" />
        </section>
      </div>

      {/* ── Footer ──────────────────────────────────────────────────────────── */}
      <footer className="border-t border-[#222222]">
        <div className="mx-auto max-w-6xl px-6 py-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <p className="font-mono text-[11px] text-[#555555]">© 2026 Yacht Labs</p>
          <div className="flex flex-wrap items-center gap-5 font-mono text-[11px] uppercase tracking-[0.16em]">
            <Link to="/gallery" className="text-[#888888] hover:text-white transition-colors">Gallery</Link>
            <Link to="/docs" className="text-[#888888] hover:text-white transition-colors">Docs</Link>
            <Link to="/marketplace" className="text-[#888888] hover:text-white transition-colors">Marketplace</Link>
            <Link to="/blog" className="text-[#888888] hover:text-white transition-colors">Blog</Link>
            <Link to="/privacy" className="text-[#888888] hover:text-white transition-colors">Privacy</Link>
            <Link to="/terms" className="text-[#888888] hover:text-white transition-colors">Terms</Link>
          </div>
        </div>
      </footer>

    </div>
  );
}
