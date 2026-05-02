import React, { useState, useEffect } from 'react';
import Icon from './icons';

const Logo: React.FC<{ size?: number }> = ({ size = 22 }) => (
  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
    <div
      style={{
        width: size,
        height: size,
        borderRadius: 5,
        background: 'var(--accent)',
        color: '#fff',
        display: 'grid',
        placeItems: 'center',
      }}
    >
      <Icon name="logo" size={size * 0.62} strokeWidth={2.4} />
    </div>
    <span style={{ fontWeight: 600, fontSize: 15, letterSpacing: '-0.02em' }}>Yacht Labs</span>
  </div>
);

const ProductPreview: React.FC = () => (
  <div className="lp-preview">
    <div className="preview-bar">
      <div className="traffic"><span /><span /><span /></div>
      <div className="url">app.yacht-labs.com / dashboard</div>
      <span style={{ color: 'var(--accent-text)', fontFamily: 'var(--font-mono)' }}>● live</span>
    </div>
    <div className="preview-frame">
      <div className="pf-side">
        <div className="pf-side-section">
          <div className="pf-side-label">Workspace</div>
          <div className="pf-side-row on"><Icon name="dashboard" size={13} /> Dashboard</div>
          <div className="pf-side-row"><Icon name="trials" size={13} /> Trials <span className="ct">47</span></div>
          <div className="pf-side-row"><Icon name="playbooks" size={13} /> Playbooks</div>
          <div className="pf-side-row"><Icon name="automations" size={13} /> Automations</div>
          <div className="pf-side-row"><Icon name="alerts" size={13} /> Alerts</div>
          <div className="pf-side-row"><Icon name="reports" size={13} /> Reports</div>
        </div>
        <div className="pf-side-section">
          <div className="pf-side-label">Saved views</div>
          <div className="pf-side-row"><Icon name="flame" size={13} /> High intent <span className="ct">8</span></div>
          <div className="pf-side-row"><Icon name="warn" size={13} /> At risk <span className="ct">5</span></div>
        </div>
      </div>
      <div className="pf-main">
        <div className="pf-kpi-row">
          <div className="pf-kpi"><span>Active trials</span><b>47</b><i>+6</i></div>
          <div className="pf-kpi"><span>Activation</span><b>62%</b><i>+4.1pt</i></div>
          <div className="pf-kpi"><span>Trial → paid</span><b>28%</b><i>+2.3pt</i></div>
          <div className="pf-kpi"><span>Revenue inf.</span><b>$184K</b><i>+$22K</i></div>
        </div>
        <div className="pf-funnel">
          <div className="pf-funnel-title">Conversion flow · last 30 days</div>
          {[
            { l: 'Signups', v: 312, p: 100 },
            { l: 'Qualified', v: 198, p: 63 },
            { l: 'Activated', v: 122, p: 39 },
            { l: 'High intent', v: 54, p: 17 },
            { l: 'Converted', v: 35, p: 11 },
          ].map((r) => (
            <div key={r.l} className="pf-funnel-row">
              <div className="lab">{r.l}</div>
              <div className="bar"><i style={{ width: r.p + '%' }}>{r.p}%</i></div>
              <div className="v">{r.v}</div>
            </div>
          ))}
        </div>
        <div className="pf-list">
          <div className="pf-list-head"><Icon name="flame" size={12} /> Accounts close to conversion</div>
          <div className="pf-list-row">
            <span className="av">AC</span>
            <span><b>Acme Robotics</b> · Day 9/14 · 6 seats</span>
            <span className="pill high-intent"><span className="pill-dot" />High intent</span>
          </div>
          <div className="pf-list-row">
            <span className="av b">OF</span>
            <span><b>Orbit Financial</b> · Day 10/14 · pricing 6×</span>
            <span className="pill sales-assist"><span className="pill-dot" />Sales assist</span>
          </div>
          <div className="pf-list-row">
            <span className="av a">HE</span>
            <span><b>Helio Energy</b> · Day 8/14 · exec engaged</span>
            <span className="pill high-intent"><span className="pill-dot" />High intent</span>
          </div>
        </div>
      </div>
      <div className="pf-rail">
        <div style={{ fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-faint)', fontWeight: 600 }}>
          Needs human review
        </div>
        <div className="pf-rail-card">
          <div className="t"><span className="sev" /> Orbit Financial</div>
          <b>Sales assist recommended</b>
          <span>Activation 82 · Trial expires in 4d</span>
        </div>
        <div className="pf-rail-card">
          <div className="t"><span className="sev" /> Cobalt Security</div>
          <b>Demo requested</b>
          <span>Security questionnaire pre-filled</span>
        </div>
        <div className="pf-rail-card">
          <div className="t"><span className="sev med" /> Modulo Inc</div>
          <b>Trial ends in 24h</b>
          <span>No activation. 1:1 offer ready.</span>
        </div>
      </div>
    </div>
  </div>
);

const FeatureScore: React.FC = () => (
  <div className="lp-feature-visual">
    <div className="vis-bar">
      <div className="traffic"><span /><span /><span /></div>
      <span style={{ marginLeft: 8 }}>acme.io · trial detail</span>
    </div>
    <div className="vis-score">
      <div className="vis-score-head">
        <div className="av">AC</div>
        <div>
          <b>Acme Robotics</b>
          <span>Industrial automation · 84 employees · Day 9/14</span>
        </div>
        <span className="pill high-intent" style={{ marginLeft: 'auto' }}>
          <span className="pill-dot" />High intent
        </span>
      </div>
      <div className="vis-score-grid">
        <div className="vis-score-cell">
          <div className="l">ICP fit</div>
          <div className="v">92</div>
          <div className="meter-bar"><i style={{ width: '92%' }} /></div>
        </div>
        <div className="vis-score-cell">
          <div className="l">Activation</div>
          <div className="v">78</div>
          <div className="meter-bar"><i style={{ width: '78%' }} /></div>
        </div>
        <div className="vis-score-cell">
          <div className="l">Intent</div>
          <div className="v">88</div>
          <div className="meter-bar"><i style={{ width: '88%' }} /></div>
        </div>
      </div>
      <div className="vis-reason">
        Flagged after 3 teammates joined and Salesforce was connected. 5 of 5 activation events hit on day 6.
      </div>
    </div>
  </div>
);

const FeatureAutomation: React.FC = () => (
  <div className="lp-feature-visual">
    <div className="vis-bar">
      <div className="traffic"><span /><span /><span /></div>
      <span style={{ marginLeft: 8 }}>playbook · standard 14-day PLG</span>
    </div>
    <div className="vis-recipes">
      {[
        { when: 'When ICP-fit and no activation event by day 2', then: 'send activation email', stat: '128 fired · 7d' },
        { when: 'When usage spikes and 3+ users invited', then: 'mark high intent + alert sales', stat: '14 fired · 7d' },
        { when: 'When trial expires in 2 days and activation incomplete', then: 'send rescue sequence', stat: '23 fired · 7d' },
        { when: 'When Stripe payment succeeds', then: 'mark converted + sync CRM stage', stat: '9 fired · 7d' },
      ].map((r, i) => (
        <div key={i} className="vis-recipe">
          <div className="ricon"><Icon name="automations" size={11} /></div>
          <div className="rtext">
            <span className="when">{r.when},</span>{' '}
            <span className="then">{r.then}</span>.
          </div>
          <div className="rstat">{r.stat}</div>
        </div>
      ))}
    </div>
  </div>
);

const FeatureActivity: React.FC = () => (
  <div className="lp-feature-visual">
    <div className="vis-bar">
      <div className="traffic"><span /><span /><span /></div>
      <span style={{ marginLeft: 8 }}>activity · today</span>
    </div>
    <div className="vis-activity">
      {[
        { k: 'flag', t: '14m', text: <><b>Acme Robotics</b> flagged as high intent — 3 teammates joined, Salesforce connected.</> },
        { k: 'assist', t: '38m', text: <>Sales assist recommended for <b>Orbit Financial</b> — activation 82, trial expires in 4 days.</> },
        { k: 'email', t: '52m', text: <>Sent activation guide to 2 newly invited teammates at <b>Kestrel Data</b>.</> },
        { k: 'convert', t: '1h', text: <>Trial converted: <b>FrameOps</b> upgraded to Pro Annual ($1,188 ARR).</> },
        { k: 'email', t: '3h', text: <>Sent rescue sequence to <b>Northstar Logistics</b> — 48h inactive, 3 days remaining.</> },
      ].map((row, i) => (
        <div key={i} className="row">
          <div className={'ricon ' + row.k}>
            <Icon
              name={row.k === 'flag' ? 'flame' : row.k === 'assist' ? 'phone' : row.k === 'email' ? 'mail' : 'check-circle'}
              size={11}
            />
          </div>
          <div>{row.text}</div>
          <div className="t">{row.t}</div>
        </div>
      ))}
    </div>
  </div>
);

const FAQ_ITEMS = [
  {
    q: 'How is this different from a marketing automation tool?',
    a: 'Marketing automation runs broadcast sequences. Yacht Labs watches one trial at a time — enriches the account, scores ICP / activation / intent, and decides what should happen next. It only sends, escalates, or stays quiet based on what each trial actually needs. Most teams keep their existing email tool and let Yacht Labs drive the logic.',
  },
  {
    q: 'What does setup look like?',
    a: "Connect HubSpot, Stripe, and your product event source. Define one activation milestone. Pick a starting playbook. You're live in under 15 minutes — no engineering required for the default setup, and Yacht Labs ships with sensible defaults you can refine later.",
  },
  {
    q: 'Will Yacht Labs email my trials without me approving?',
    a: 'Only the workflows you approve. Every playbook is opinionated but reviewable: you see the recipe, the audience, the cadence, and recent firings before turning it on. Sensitive actions like sales escalation default to "draft for human review" until you trust the patterns.',
  },
  {
    q: 'Who owns the customer relationship?',
    a: 'Your team does. Yacht Labs handles the ambient work — enrichment, scoring, nudges, lifecycle sync — and only escalates when a human touch is justified. Sales sees a focused queue of accounts that actually warrant attention, not every signup.',
  },
  {
    q: 'How does pricing work?',
    a: 'Flat monthly fee based on active trials watched, not seats. Every plan includes unlimited team members, all integrations, and full automation. No usage caps on emails or events.',
  },
  {
    q: 'Can I bring my own playbooks?',
    a: 'Yes. The three default playbooks (PLG 14-day, sales-assisted, low-touch) cover most B2B SaaS trial motions out of the box. You can fork any of them, edit triggers and actions in plain language, and version them per cohort or pricing tier.',
  },
];

const Landing: React.FC<{ onEnter: () => void }> = ({ onEnter }) => {
  const [theme, setTheme] = useState<string>(() => document.documentElement.getAttribute('data-theme') || 'light');
  const [scrolled, setScrolled] = useState(false);
  const [openFaq, setOpenFaq] = useState<number>(0);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="lp">
      {/* Nav */}
      <nav className={'lp-nav' + (scrolled ? ' scrolled' : '')}>
        <div className="lp-container lp-nav-inner">
          <Logo />
          <div className="lp-nav-links">
            <a href="#">Product</a>
            <a href="#">Playbooks</a>
            <a href="#pricing">Pricing</a>
            <a href="#">Customers</a>
            <a href="#">Docs</a>
            <a href="#">Changelog</a>
          </div>
          <div className="lp-nav-cta">
            <button
              className="theme-toggle"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              title="Toggle theme"
            >
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={14} />
            </button>
            <button className="btn" onClick={onEnter}>Sign in</button>
            <button className="btn primary" onClick={onEnter}>Start free trial</button>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="lp-hero">
        <div className="lp-container">
          <div className="eyebrow">
            <span className="eyebrow-tag">New</span>
            Yacht Labs 2.0 — autonomous trial activation, now in GA
            <Icon name="chevron-right" size={11} />
          </div>
          <h1 className="lp-h1">
            Every signup deserves a real shot at <em>becoming a customer</em>.
          </h1>
          <p className="lp-lede">
            Yacht Labs watches every B2B SaaS free trial — enriches the account, scores activation and intent, and runs the right follow-up automatically. Sales is looped in only when a human touch is actually warranted.
          </p>
          <div className="lp-cta-row">
            <button className="btn primary lg" onClick={onEnter}>
              See live demo
              <Icon name="chevron-right" size={13} />
            </button>
            <a className="btn lg" href="#how">
              How it works
            </a>
          </div>
          <div className="lp-trust">
            <span className="lp-trust-item"><Icon name="check" size={12} /> No credit card</span>
            <span className="lp-trust-item"><Icon name="check" size={12} /> 15-min setup</span>
            <span className="lp-trust-item"><Icon name="check" size={12} /> HubSpot · Stripe · product events</span>
            <span className="lp-trust-item"><span className="accent-dot" /> SOC 2 Type II</span>
          </div>

          <ProductPreview />
        </div>

        {/* Logo strip */}
        <div className="lp-container">
          <div className="lp-logos">
            <div className="lp-logos-label">Trusted by growth teams at</div>
            <div className="lp-logos-grid">
              <div className="lp-logo">Northwind</div>
              <div className="lp-logo">Helio</div>
              <div className="lp-logo">FrameOps</div>
              <div className="lp-logo">Kestrel</div>
              <div className="lp-logo">Lumen</div>
              <div className="lp-logo">Cobalt</div>
            </div>
          </div>
        </div>
      </section>

      {/* Problem / solution */}
      <section className="lp-section">
        <div className="lp-container">
          <div className="lp-section-eyebrow">The trial gap</div>
          <h2 className="lp-h2">Most B2B SaaS trials fail not from bad product — but from invisible signups.</h2>
          <p className="lp-section-lede">
            70% of trial users never come back after day one. Lifecycle teams can't watch every account, sales can't chase every signup, and marketing tools weren't built to read intent. So qualified trials slip through the cracks.
          </p>

          <div className="lp-problem">
            <div className="lp-problem-col bad">
              <h3>Without Yacht Labs</h3>
              <ul className="lp-problem-list">
                <li><Icon name="dot" size={14} className="check-mark" /> Every signup gets the same generic email drip.</li>
                <li><Icon name="dot" size={14} className="check-mark" /> Sales chases noisy hand-raisers and misses high-intent quiet ones.</li>
                <li><Icon name="dot" size={14} className="check-mark" /> Activation milestones live in someone's head or a Notion doc.</li>
                <li><Icon name="dot" size={14} className="check-mark" /> Trials expire silently. The team finds out the next quarter.</li>
                <li><Icon name="dot" size={14} className="check-mark" /> Lifecycle stage in CRM is always two weeks behind reality.</li>
              </ul>
            </div>
            <div className="lp-problem-col good">
              <h3>With Yacht Labs</h3>
              <ul className="lp-problem-list">
                <li><Icon name="check" size={14} className="check-mark" /> Each trial is enriched, scored, and nudged based on what it needs.</li>
                <li><Icon name="check" size={14} className="check-mark" /> Sales gets a focused queue of accounts that actually warrant a human touch.</li>
                <li><Icon name="check" size={14} className="check-mark" /> Activation is tracked as an explicit milestone, account by account.</li>
                <li><Icon name="check" size={14} className="check-mark" /> Trials nearing expiry are rescued automatically, every time.</li>
                <li><Icon name="check" size={14} className="check-mark" /> CRM lifecycle stages stay accurate without anyone touching them.</li>
              </ul>
            </div>
          </div>

          <div className="lp-bigstats">
            <div className="lp-bigstat">
              <div className="v">+38%</div>
              <div className="l">Trial-to-paid lift</div>
              <div className="s">across 60 B2B SaaS deployments, first 90 days</div>
            </div>
            <div className="lp-bigstat">
              <div className="v">12hrs</div>
              <div className="l">Saved per growth lead, weekly</div>
              <div className="s">on enrichment, scoring, and follow-up logistics</div>
            </div>
            <div className="lp-bigstat">
              <div className="v">15min</div>
              <div className="l">From signup to first revenue signal</div>
              <div className="s">connect HubSpot, Stripe, events — done</div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature 1 — Score */}
      <section className="lp-section alt">
        <div className="lp-container">
          <div className="lp-features">
            <div className="lp-feature">
              <div className="lp-feature-text">
                <span className="feat-eyebrow">
                  <Icon name="sparkle" size={12} /> Activation &amp; intent scoring
                </span>
                <h3>Three scores per account. Decisions, not dashboards.</h3>
                <p>
                  Every trial gets ICP, Activation, and Intent scores updated in real time. No black box — every change is tied to a concrete event you can audit.
                </p>
                <ul>
                  <li><Icon name="check" size={13} /><span><b>ICP fit</b> from firmographic enrichment — industry, size, tech stack.</span></li>
                  <li><Icon name="check" size={13} /><span><b>Activation</b> from the milestones that matter for your product.</span></li>
                  <li><Icon name="check" size={13} /><span><b>Intent</b> from pricing views, multi-seat, integrations, exec engagement.</span></li>
                </ul>
              </div>
              <FeatureScore />
            </div>

            <div className="lp-feature flip">
              <div className="lp-feature-text">
                <span className="feat-eyebrow">
                  <Icon name="automations" size={12} /> Trial playbooks
                </span>
                <h3>Opinionated playbooks. Editable in plain English.</h3>
                <p>
                  Three default playbooks cover most B2B SaaS motions. Each one is a set of recipes you can read, edit, and turn on with confidence — not a Zapier graph for your engineers to maintain.
                </p>
                <ul>
                  <li><Icon name="check" size={13} /><span><b>Standard 14-day PLG</b> — broad activation focus, light human touch.</span></li>
                  <li><Icon name="check" size={13} /><span><b>Sales-assisted</b> — high-value trials, AE looped in early.</span></li>
                  <li><Icon name="check" size={13} /><span><b>Low-touch self-serve</b> — bottoms-up motion, Stripe-driven.</span></li>
                </ul>
              </div>
              <FeatureAutomation />
            </div>

            <div className="lp-feature">
              <div className="lp-feature-text">
                <span className="feat-eyebrow">
                  <Icon name="reports" size={12} /> Activity in business language
                </span>
                <h3>Every action explained. No infrastructure noise.</h3>
                <p>
                  Yacht Labs writes its activity feed the way your growth lead would describe it. You see what changed, why it changed, and what happened next — not job IDs and queue depths.
                </p>
                <ul>
                  <li><Icon name="check" size={13} /><span>Every escalation includes the <b>why</b> in one sentence.</span></li>
                  <li><Icon name="check" size={13} /><span>Filter by flagged, sent, converted, or sales-assist.</span></li>
                  <li><Icon name="check" size={13} /><span>Click any row to open the full account context.</span></li>
                </ul>
              </div>
              <FeatureActivity />
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="lp-section" id="how">
        <div className="lp-container">
          <div className="lp-section-eyebrow">How it works</div>
          <h2 className="lp-h2">From signup to converted, owned end-to-end.</h2>
          <p className="lp-section-lede">
            Yacht Labs sits between your product and your CRM, watching every trial and quietly running the right follow-up.
          </p>

          <div className="lp-how">
            {[
              { n: '01', h: 'Watch every signup', p: 'New trial hits your product. Yacht Labs enriches the company, contact, and tech stack within seconds.' },
              { n: '02', h: 'Score ICP, activation, intent', p: 'Three live scores, updated on every meaningful event. No batch jobs, no overnight delays.' },
              { n: '03', h: 'Run the right playbook', p: 'The matching trial playbook executes — emails, CRM updates, internal notes, lifecycle syncs.' },
              { n: '04', h: 'Escalate when human helps', p: 'Sales is paged only when a touch is justified. Everyone else gets the right nudge automatically.' },
            ].map((s) => (
              <div key={s.n} className="lp-how-step">
                <div className="num">{s.n}</div>
                <h3>{s.h}</h3>
                <p>{s.p}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Integrations */}
      <section className="lp-section alt">
        <div className="lp-container">
          <div className="lp-section-eyebrow">Integrations</div>
          <h2 className="lp-h2">Plugs into the stack you already run.</h2>
          <p className="lp-section-lede">
            Yacht Labs is opinionated about the trial loop, not your tooling. It works with the CRM, billing, and product event sources you have.
          </p>

          <div className="lp-intg">
            <div className="lp-intg-card">
              <div className="lp-intg-card-head">
                <div className="icon-tile"><Icon name="people" size={14} /></div>
                <b>HubSpot</b>
                <span className="stat">Native</span>
              </div>
              <p>Bidirectional sync of contacts, companies, lifecycle stage, and deal stage. Works with HubSpot Marketing and Sales hubs.</p>
            </div>
            <div className="lp-intg-card">
              <div className="lp-intg-card-head">
                <div className="icon-tile"><Icon name="check-circle" size={14} /></div>
                <b>Stripe</b>
                <span className="stat">Native</span>
              </div>
              <p>Subscription, payment, and invoice events drive conversion detection and revenue attribution out of the box.</p>
            </div>
            <div className="lp-intg-card">
              <div className="lp-intg-card-head">
                <div className="icon-tile"><Icon name="automations" size={14} /></div>
                <b>Product events</b>
                <span className="stat">Native</span>
              </div>
              <p>Segment, RudderStack, PostHog, Amplitude, or a webhook. Map your activation milestones once, in the UI.</p>
            </div>
            <div className="lp-intg-card">
              <div className="lp-intg-card-head">
                <div className="icon-tile"><Icon name="building" size={14} /></div>
                <b>Salesforce</b>
                <span className="stat">Beta</span>
              </div>
              <p>Sync accounts, opportunities, and assist queues. Bidirectional updates keep AEs in their existing workflow.</p>
            </div>
            <div className="lp-intg-card">
              <div className="lp-intg-card-head">
                <div className="icon-tile"><Icon name="mail" size={14} /></div>
                <b>Email</b>
                <span className="stat">Native</span>
              </div>
              <p>Send via your domain or through Gmail / Outlook on behalf of the account owner. Every send is logged.</p>
            </div>
            <div className="lp-intg-card">
              <div className="lp-intg-card-head">
                <div className="icon-tile"><Icon name="alerts" size={14} /></div>
                <b>Slack</b>
                <span className="stat">Native</span>
              </div>
              <p>Daily digest, real-time alerts, and a per-account thread for sales-assisted trials. Keeps growth and sales aligned.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Quote */}
      <section className="lp-quote">
        <div className="lp-container">
          <div className="lp-quote-inner">
            <q>
              We replaced three tools and a Notion doc with Yacht Labs. Trial-to-paid jumped from 19% to 28% in the first quarter — and our AEs stopped chasing dead signups.
            </q>
            <div className="lp-quote-attr">
              <div className="av">JM</div>
              <div style={{ textAlign: 'left' }}>
                <b>Jordan Mehta</b>
                <span> · VP Growth, Helio Energy</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section className="lp-section" id="pricing">
        <div className="lp-container">
          <div className="lp-section-eyebrow">Pricing</div>
          <h2 className="lp-h2">Flat fee. Unlimited seats. No per-email gotchas.</h2>
          <p className="lp-section-lede">
            Pricing scales with active trials watched — not with how aggressive you want to be.
          </p>

          <div className="lp-pricing">
            <div className="lp-plan">
              <div className="lp-plan-name">Starter</div>
              <div className="lp-plan-price">$249<span> / mo</span></div>
              <div className="lp-plan-desc">For early-stage teams running a single trial motion.</div>
              <ul className="lp-plan-feats">
                <li><Icon name="check" size={13} /><span>Up to 100 active trials</span></li>
                <li><Icon name="check" size={13} /><span>3 default playbooks</span></li>
                <li><Icon name="check" size={13} /><span>HubSpot, Stripe, events</span></li>
                <li><Icon name="check" size={13} /><span>Unlimited seats</span></li>
              </ul>
              <a className="btn" href="#" style={{ justifyContent: 'center' }}>Start free trial</a>
            </div>
            <div className="lp-plan featured">
              <div className="lp-plan-name">Growth</div>
              <div className="lp-plan-price">$849<span> / mo</span></div>
              <div className="lp-plan-desc">For growth and revops teams running multiple trial motions.</div>
              <ul className="lp-plan-feats">
                <li><Icon name="check" size={13} /><span>Up to 500 active trials</span></li>
                <li><Icon name="check" size={13} /><span>Custom playbooks + recipes</span></li>
                <li><Icon name="check" size={13} /><span>Salesforce + Slack + email</span></li>
                <li><Icon name="check" size={13} /><span>Sales-assist routing rules</span></li>
                <li><Icon name="check" size={13} /><span>Daily digest + revenue reports</span></li>
              </ul>
              <a className="btn accent" href="#" style={{ justifyContent: 'center' }}>Start free trial</a>
            </div>
            <div className="lp-plan">
              <div className="lp-plan-name">Scale</div>
              <div className="lp-plan-price">Custom</div>
              <div className="lp-plan-desc">For teams with high-volume trials, multiple products, or special compliance needs.</div>
              <ul className="lp-plan-feats">
                <li><Icon name="check" size={13} /><span>Unlimited active trials</span></li>
                <li><Icon name="check" size={13} /><span>Multi-product workspaces</span></li>
                <li><Icon name="check" size={13} /><span>SAML SSO + audit log</span></li>
                <li><Icon name="check" size={13} /><span>SOC 2, GDPR, DPA</span></li>
                <li><Icon name="check" size={13} /><span>Dedicated CSM</span></li>
              </ul>
              <a className="btn" href="#" style={{ justifyContent: 'center' }}>Talk to sales</a>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="lp-section alt">
        <div className="lp-container" style={{ maxWidth: 880 }}>
          <div className="lp-section-eyebrow">FAQ</div>
          <h2 className="lp-h2">Honest answers to the questions buyers actually ask.</h2>

          <div className="lp-faq">
            {FAQ_ITEMS.map((it, i) => (
              <div key={i} className={'lp-faq-item' + (openFaq === i ? ' open' : '')}>
                <button className="lp-faq-q" onClick={() => setOpenFaq(openFaq === i ? -1 : i)}>
                  {it.q}
                  <Icon name="chevron-down" size={15} />
                </button>
                <div className="lp-faq-a">{it.a}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="lp-cta">
        <div className="lp-container lp-cta-inner">
          <h2>Stop losing trials to inattention.</h2>
          <p>Watch the next 14 days of signups close themselves. 15-minute setup, no credit card.</p>
          <div className="lp-cta-row" style={{ justifyContent: 'center' }}>
            <button className="btn primary lg" onClick={onEnter}>
              See live demo
              <Icon name="chevron-right" size={13} />
            </button>
            <a className="btn lg" href="#">Book a 20-min walkthrough</a>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="lp-foot">
        <div className="lp-container">
          <div className="lp-foot-grid">
            <div className="lp-foot-brand">
              <Logo />
              <p>Autonomous trial activation and conversion for B2B SaaS teams running 7–30 day free trials.</p>
            </div>
            <div className="lp-foot-col">
              <b>Product</b>
              <a href="#">Trial control room</a>
              <a href="#">Scoring</a>
              <a href="#">Playbooks</a>
              <a href="#">Automations</a>
              <a href="#">Reports</a>
            </div>
            <div className="lp-foot-col">
              <b>Company</b>
              <a href="#">About</a>
              <a href="#">Customers</a>
              <a href="#">Careers</a>
              <a href="#">Blog</a>
              <a href="#">Contact</a>
            </div>
            <div className="lp-foot-col">
              <b>Resources</b>
              <a href="#">Docs</a>
              <a href="#">Changelog</a>
              <a href="#">Trial activation playbook</a>
              <a href="#">API reference</a>
              <a href="#">Status</a>
            </div>
            <div className="lp-foot-col">
              <b>Legal</b>
              <a href="#">Privacy</a>
              <a href="#">Terms</a>
              <a href="#">DPA</a>
              <a href="#">Security</a>
              <a href="#">SOC 2 report</a>
            </div>
          </div>
          <div className="lp-foot-base">
            <span>© 2026 Yacht Labs, Inc. All rights reserved.</span>
            <span className="status">
              <span className="dot" />
              All systems operational
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Landing;
