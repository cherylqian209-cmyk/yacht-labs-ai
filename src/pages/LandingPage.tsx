import { Link } from 'react-router-dom';

const shipGalleryItems = [
  { title: 'Pomodoro App', date: 'April 10, 2026' },
  { title: 'Project Management', date: 'April 9, 2026' },
  { title: 'Creator CRM', date: 'April 8, 2026' },
  { title: 'Habit Builder', date: 'April 7, 2026' },
  { title: 'Launch Tracker', date: 'April 6, 2026' },
  { title: 'Micro SaaS Billing', date: 'April 5, 2026' },
];

const coreSystemItems = [
  {
    title: 'THINK',
    description:
      'AI-driven task management and document synthesis. Plan your next move with intelligence.',
  },
  {
    title: 'BUILD',
    description:
      'The Assembler. Turn raw, messy research into investor decks or landing pages.',
  },
  {
    title: 'SHIP',
    description:
      'The Engine. Automation and deployment layer. Ideas are static, Ship makes them move.',
  },
  {
    title: 'LISTEN',
    description:
      'Vibe & Feedback. Sentiment analysis and social listening to de-risk your launch.',
  },
  {
    title: 'REPEAT',
    description:
      'Ecosystem Integrations. Automate recurring workflows and feedback loops.',
  },
  {
    title: 'DOCUMENTATION',
    description: 'Real-time collaborative documentation and planning.',
  },
];

const pricingTiers = [
  {
    name: 'FREE TIER',
    price: '$0 / forever',
    features: ['1 Active Project', 'Basic Synthesis', 'Manual Kinetics (Ship)'],
    highlighted: false,
  },
  {
    name: 'FOUNDER ACCESS',
    price: '$29 / lifetime',
    features: [
      'All Pro Features',
      'Early Access to Repeat Lab',
      'Custom Founder Certificate',
      'Use Code: YACHT29',
    ],
    highlighted: true,
  },
  {
    name: 'PRO LAB',
    price: '$99 / month',
    features: [
      'Unlimited Projects',
      'Advanced Synthesis',
      'Real-time Mission Control',
      'Autopilot Growth Engine',
    ],
    highlighted: false,
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-black text-white">
      <div className="mx-auto max-w-6xl px-6 py-8 md:px-10">
        <nav className="flex items-center justify-between border-b border-white/10 pb-6">
          <div className="flex items-center gap-3">
            <div className="grid grid-cols-3 gap-1 rounded-md border border-white/25 p-1">
              {Array.from({ length: 9 }).map((_, index) => (
                <div
                  key={index}
                  className={`h-1.5 w-1.5 rounded-sm ${index % 2 === 0 ? 'bg-white' : 'bg-zinc-600'}`}
                />
              ))}
            </div>
            <span className="font-mono text-sm tracking-[0.2em]">YACHT LABS</span>
          </div>
          <div className="flex items-center gap-6 font-mono text-xs uppercase tracking-[0.16em] text-zinc-300">
            <Link to="/marketplace" className="transition hover:text-white">
              Marketplace
            </Link>
            <Link to="/blog" className="transition hover:text-white">
              Blog
            </Link>
            <Link to="/docs" className="transition hover:text-white">
              Docs
            </Link>
          </div>
        </nav>

        <main className="space-y-20 pb-20 pt-12 md:space-y-24 md:pt-20">
          <section className="flex min-h-[70vh] flex-col items-center justify-center text-center">
            <h1 className="max-w-4xl font-mono text-4xl font-bold uppercase leading-tight tracking-tight md:text-6xl">
              SHIP YOUR NEXT PRODUCT IN MINUTES.
            </h1>
            <p className="mt-6 text-base text-zinc-300 md:text-lg">
              From idea → landing page → live app → launch content.
            </p>
            <div className="mt-10 flex w-full max-w-2xl flex-col gap-3 sm:flex-row">
              <input
                className="w-full rounded-2xl border border-white/20 bg-zinc-950 px-5 py-4 font-mono text-sm text-white outline-none transition placeholder:text-zinc-500 focus:border-blue-400"
                placeholder="AI resume reviewer"
                aria-label="Product idea input"
              />
              <button className="rounded-2xl border border-blue-300/40 bg-blue-500/20 px-6 py-4 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-blue-100 transition hover:bg-blue-500/35">
                GENERATE MY PRODUCT →
              </button>
            </div>
            <a href="#example" className="mt-5 text-xs font-mono uppercase tracking-[0.16em] text-zinc-400 hover:text-zinc-200">
              SEE EXAMPLE
            </a>
          </section>

          <section id="example" className="rounded-2xl border border-white/10 bg-zinc-950/80 p-6 md:p-8">
            <h2 className="font-mono text-xs uppercase tracking-[0.2em] text-zinc-400">Generated Output Preview</h2>
            <div className="mt-5 grid gap-3 md:grid-cols-3">
              {['Landing page generated', 'System architecture ready', 'Launch content created'].map((item) => (
                <div key={item} className="rounded-xl border border-white/10 bg-black/60 p-4 font-mono text-sm text-zinc-200">
                  {item}
                </div>
              ))}
            </div>
          </section>

          <section>
            <h2 className="font-mono text-2xl font-semibold uppercase tracking-tight">SHIP GALLERY</h2>
            <p className="mt-3 max-w-3xl text-sm text-zinc-400">
              Explore the latest synthesized applications and components deployed by the Yacht Labs community.
            </p>
            <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {shipGalleryItems.map((item) => (
                <article key={item.title} className="rounded-2xl border border-white/10 bg-zinc-950/75 p-4">
                  <div className="h-36 rounded-lg border border-white/10 bg-gradient-to-br from-zinc-900 via-zinc-800 to-zinc-900" />
                  <h3 className="mt-4 font-mono text-sm uppercase tracking-[0.14em]">{item.title}</h3>
                  <p className="mt-2 text-xs text-zinc-400">No description provided for this build.</p>
                  <div className="mt-4 flex items-center justify-between text-xs text-zinc-500">
                    <span>{item.date}</span>
                    <span className="rounded-full border border-blue-300/30 bg-blue-400/10 px-2 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-blue-200">
                      LIVE
                    </span>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section>
            <h2 className="font-mono text-2xl font-semibold uppercase tracking-tight">SYNTHESIS LEAD MAGNETS</h2>
            <div className="mt-8 grid gap-4 md:grid-cols-2">
              <article className="rounded-2xl border border-white/10 bg-zinc-950/75 p-6">
                <h3 className="font-mono text-sm uppercase tracking-[0.14em]">SaaS Landing Page Generator</h3>
                <p className="mt-3 text-sm text-zinc-300">
                  Generate a high-conversion landing page brief and structure for your next SaaS idea in seconds.
                </p>
                <button className="mt-5 font-mono text-xs uppercase tracking-[0.16em] text-blue-200">ACCESS TOOL →</button>
              </article>
              <article className="rounded-2xl border border-white/10 bg-zinc-950/75 p-6">
                <h3 className="font-mono text-sm uppercase tracking-[0.14em]">Project Scaffolder</h3>
                <p className="mt-3 text-sm text-zinc-300">
                  Instantly generate a project roadmap, tech stack recommendation, and initial task list.
                </p>
                <button className="mt-5 font-mono text-xs uppercase tracking-[0.16em] text-blue-200">ACCESS TOOL →</button>
              </article>
            </div>
          </section>

          <section>
            <h2 className="font-mono text-2xl font-semibold uppercase tracking-tight">CORE SYSTEM</h2>
            <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {coreSystemItems.map((item) => (
                <article key={item.title} className="rounded-2xl border border-white/10 bg-zinc-950/75 p-5">
                  <h3 className="font-mono text-sm uppercase tracking-[0.16em] text-zinc-100">{item.title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-zinc-300">{item.description}</p>
                </article>
              ))}
            </div>
          </section>

          <section>
            <h2 className="font-mono text-2xl font-semibold uppercase tracking-tight">CHOOSE YOUR VELOCITY</h2>
            <div className="mt-8 grid gap-4 lg:grid-cols-3">
              {pricingTiers.map((tier) => (
                <article
                  key={tier.name}
                  className={`rounded-2xl border p-6 ${
                    tier.highlighted
                      ? 'border-blue-300/60 bg-blue-500/10 shadow-[0_0_0_1px_rgba(147,197,253,0.35)]'
                      : 'border-white/10 bg-zinc-950/75'
                  }`}
                >
                  <h3 className="font-mono text-sm uppercase tracking-[0.14em]">{tier.name}</h3>
                  <p className="mt-3 font-mono text-2xl">{tier.price}</p>
                  <ul className="mt-5 space-y-2 text-sm text-zinc-300">
                    {tier.features.map((feature) => (
                      <li key={feature}>- {feature}</li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </section>

          <section>
            <h2 className="max-w-4xl font-mono text-2xl font-semibold uppercase leading-tight tracking-tight">
              TACTICAL BREAKDOWNS ON BUILDING, SHIPPING, AND SCALING PRODUCTS FAST.
            </h2>
            <div className="mt-8 grid gap-4 md:grid-cols-2">
              <article className="rounded-2xl border border-white/10 bg-zinc-950/75 p-6 md:col-span-2">
                <p className="font-mono text-sm uppercase tracking-[0.14em]">HOW I BUILT A SAAS IN 2 HOURS USING YACHT LABS</p>
              </article>
              {[
                'From idea to live product in one afternoon',
                'The fastest way to validate a startup in 2026',
                'Why most builders never ship (and how to fix it)',
              ].map((title) => (
                <article key={title} className="rounded-2xl border border-white/10 bg-zinc-950/75 p-6">
                  <p className="text-sm text-zinc-200">{title}</p>
                </article>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-white/10 bg-zinc-950/80 p-8 text-center">
            <h2 className="font-mono text-3xl font-bold uppercase tracking-tight">STOP READING. START SHIPPING.</h2>
            <button className="mt-6 rounded-xl border border-blue-300/40 bg-blue-500/20 px-6 py-3 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-blue-100 transition hover:bg-blue-500/35">
              GET STARTED →
            </button>
          </section>
        </main>

        <footer className="flex flex-col gap-4 border-t border-white/10 py-8 text-xs text-zinc-500 md:flex-row md:items-center md:justify-between">
          <p>© 2026 Yacht Labs / Creative Intelligence</p>
          <div className="flex items-center gap-5 font-mono uppercase tracking-[0.16em]">
            <Link to="/marketplace" className="hover:text-zinc-300">
              Marketplace
            </Link>
            <Link to="/blog" className="hover:text-zinc-300">
              Blog
            </Link>
            <Link to="/docs" className="hover:text-zinc-300">
              Docs
            </Link>
          </div>
        </footer>
      </div>
    </div>
  );
}
