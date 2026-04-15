// ---------------------------------------------------------------------------
// AI Command Handler — transforms a UISchema based on natural-language command
// ---------------------------------------------------------------------------

import {
  UISchema,
  SchemaComponent,
  gid,
  SAAS_SCHEMA,
  DASHBOARD_SCHEMA,
} from './playgroundSchema';

// Deep-clone via JSON (safe for our plain-object schema)
function clone<T>(x: T): T {
  return JSON.parse(JSON.stringify(x));
}

// Inject fresh IDs into cloned schema so component IDs are unique
function freshIds(schema: UISchema): UISchema {
  return {
    ...schema,
    pages: schema.pages.map((p) => ({
      ...p,
      id: gid(),
      components: p.components.map((c) => ({ ...c, id: gid() })),
    })),
  };
}

// ---------------------------------------------------------------------------
// Individual transforms
// ---------------------------------------------------------------------------

function addComponentAfterType(
  schema: UISchema,
  afterType: string | null,
  component: SchemaComponent
): UISchema {
  const s = clone(schema);
  const page = s.pages[s.activePageIndex];
  if (!page) return s;
  const idx = afterType
    ? page.components.findIndex((c) => c.type === afterType)
    : -1;
  if (idx >= 0) {
    page.components.splice(idx + 1, 0, component);
  } else {
    // Insert before Footer if present, otherwise append
    const footerIdx = page.components.findIndex((c) => c.type === 'Footer');
    if (footerIdx >= 0) {
      page.components.splice(footerIdx, 0, component);
    } else {
      page.components.push(component);
    }
  }
  return s;
}

function removeComponentByType(schema: UISchema, type: string): UISchema {
  const s = clone(schema);
  const page = s.pages[s.activePageIndex];
  if (!page) return s;
  page.components = page.components.filter((c) => c.type !== type);
  return s;
}

function updateHeroProps(schema: UISchema, patch: Record<string, unknown>): UISchema {
  const s = clone(schema);
  const page = s.pages[s.activePageIndex];
  if (!page) return s;
  const hero = page.components.find((c) => c.type === 'Hero');
  if (hero) hero.props = { ...hero.props, ...patch };
  return s;
}

// ---------------------------------------------------------------------------
// Command → Transform map
// ---------------------------------------------------------------------------

export interface CommandResult {
  schema: UISchema;
  message: string;
}

export function processCommand(command: string, currentSchema: UISchema): CommandResult {
  const cmd = command.trim().toLowerCase();

  // ── Template switches ──────────────────────────────────────────────────────

  if (/\b(dashboard|analytics|admin)\b/.test(cmd)) {
    return {
      schema: freshIds(clone(DASHBOARD_SCHEMA)),
      message: 'Switched to Dashboard layout',
    };
  }

  if (/\b(saas|landing page|marketing|home page)\b/.test(cmd)) {
    return {
      schema: freshIds(clone(SAAS_SCHEMA)),
      message: 'Switched to SaaS Landing layout',
    };
  }

  if (/\bpricing\b/.test(cmd) && /\b(page|only|section)\b/.test(cmd)) {
    const saas = freshIds(clone(SAAS_SCHEMA));
    saas.activePageIndex = 1;
    return { schema: saas, message: 'Showing Pricing page' };
  }

  // ── Theme ──────────────────────────────────────────────────────────────────

  if (/\bdark\b/.test(cmd)) {
    return {
      schema: { ...clone(currentSchema), theme: 'dark' },
      message: 'Switched to dark theme',
    };
  }

  if (/\blight\b/.test(cmd)) {
    return {
      schema: { ...clone(currentSchema), theme: 'light' },
      message: 'Switched to light theme',
    };
  }

  // ── Palette ────────────────────────────────────────────────────────────────

  if (/\b(purple|violet)\b/.test(cmd)) {
    return {
      schema: { ...clone(currentSchema), palette: 'violet' },
      message: 'Changed to violet palette',
    };
  }
  if (/\b(green|emerald)\b/.test(cmd)) {
    return {
      schema: { ...clone(currentSchema), palette: 'emerald' },
      message: 'Changed to emerald palette',
    };
  }
  if (/\b(red|rose|pink)\b/.test(cmd)) {
    return {
      schema: { ...clone(currentSchema), palette: 'rose' },
      message: 'Changed to rose palette',
    };
  }
  if (/\b(orange|amber|yellow)\b/.test(cmd)) {
    return {
      schema: { ...clone(currentSchema), palette: 'amber' },
      message: 'Changed to amber palette',
    };
  }
  if (/\b(blue|indigo)\b/.test(cmd)) {
    return {
      schema: { ...clone(currentSchema), palette: 'indigo' },
      message: 'Changed to indigo palette',
    };
  }

  // ── Add components ─────────────────────────────────────────────────────────

  if (/\b(testimonial|review|social proof)\b/.test(cmd)) {
    const newSchema = addComponentAfterType(currentSchema, 'Features', {
      id: gid(),
      type: 'Testimonials',
      props: {
        headline: 'What our customers say',
        items: [
          {
            quote: 'This product completely transformed how our team works.',
            name: 'Alex Rivera',
            role: 'CEO, Streamline',
            avatar: 'AR',
          },
          {
            quote: "We shipped 3x faster after switching. Highly recommended.",
            name: 'Jamie Park',
            role: 'Lead Engineer, Nova',
            avatar: 'JP',
          },
          {
            quote: "The best investment we made this quarter.",
            name: 'Morgan Lee',
            role: 'CTO, Orbit',
            avatar: 'ML',
          },
        ],
      },
    });
    return { schema: newSchema, message: 'Added Testimonials section' };
  }

  if (/\b(login|sign.?in|auth)\b/.test(cmd)) {
    const newSchema = addComponentAfterType(currentSchema, null, {
      id: gid(),
      type: 'LoginForm',
      props: {
        headline: 'Welcome back',
        subheadline: 'Sign in to your account',
        ctaText: 'Sign in',
        altText: "Don't have an account?",
        altCta: 'Sign up',
        providers: ['Google', 'GitHub'],
      },
    });
    return { schema: newSchema, message: 'Added Login form' };
  }

  if (/\b(contact|reach out|get in touch)\b/.test(cmd)) {
    const newSchema = addComponentAfterType(currentSchema, 'CTA', {
      id: gid(),
      type: 'ContactForm',
      props: {
        headline: 'Get in touch',
        subheadline: "We'd love to hear from you. Fill out the form and we'll be in touch.",
        ctaText: 'Send message',
        fields: ['Name', 'Email', 'Message'],
      },
    });
    return { schema: newSchema, message: 'Added Contact form' };
  }

  if (/\b(pricing|plans?|tier)\b/.test(cmd)) {
    const existing = currentSchema.pages[currentSchema.activePageIndex]?.components.find(
      (c) => c.type === 'Pricing'
    );
    if (existing) {
      return { schema: currentSchema, message: 'Pricing section already present' };
    }
    const newSchema = addComponentAfterType(currentSchema, 'Features', {
      id: gid(),
      type: 'Pricing',
      props: {
        headline: 'Simple, transparent pricing',
        subheadline: 'No hidden fees. Cancel anytime.',
        tiers: [
          {
            name: 'Starter',
            price: '0',
            period: 'month',
            description: 'Perfect to get started',
            features: ['Up to 3 projects', '5 GB storage', 'Community support'],
            ctaText: 'Get started',
            highlighted: false,
          },
          {
            name: 'Pro',
            price: '49',
            period: 'month',
            description: 'For growing teams',
            features: ['Unlimited projects', '100 GB storage', 'Priority support', 'Analytics'],
            ctaText: 'Start free trial',
            highlighted: true,
          },
          {
            name: 'Enterprise',
            price: '199',
            period: 'month',
            description: 'For large organizations',
            features: ['Everything in Pro', 'Dedicated support', 'SSO', 'SLA'],
            ctaText: 'Contact sales',
            highlighted: false,
          },
        ],
      },
    });
    return { schema: newSchema, message: 'Added Pricing section' };
  }

  if (/\b(stats?|number|metric)\b/.test(cmd)) {
    const existing = currentSchema.pages[currentSchema.activePageIndex]?.components.find(
      (c) => c.type === 'Stats'
    );
    if (existing) {
      return { schema: currentSchema, message: 'Stats section already present' };
    }
    const newSchema = addComponentAfterType(currentSchema, 'Hero', {
      id: gid(),
      type: 'Stats',
      props: {
        items: [
          { value: '10K+', label: 'Users' },
          { value: '99.9%', label: 'Uptime' },
          { value: '50ms', label: 'Latency' },
          { value: '4.8★', label: 'Rating' },
        ],
      },
    });
    return { schema: newSchema, message: 'Added Stats section' };
  }

  // ── Remove components ──────────────────────────────────────────────────────

  if (/\bremove\b.*\bfooter\b|\bdelete\b.*\bfooter\b|\bno footer\b/.test(cmd)) {
    return { schema: removeComponentByType(currentSchema, 'Footer'), message: 'Removed Footer' };
  }

  if (/\bremove\b.*\bnav|\bdelete\b.*\bnav|\bno nav/.test(cmd)) {
    return { schema: removeComponentByType(currentSchema, 'Navbar'), message: 'Removed Navbar' };
  }

  if (/\bremove\b.*\btestimonial|\bdelete\b.*\btestimonial/.test(cmd)) {
    return {
      schema: removeComponentByType(currentSchema, 'Testimonials'),
      message: 'Removed Testimonials',
    };
  }

  // ── Hero copy tweaks ───────────────────────────────────────────────────────

  if (/\bsimple(r)?\b|\bminimal\b|\bclean\b/.test(cmd)) {
    return {
      schema: updateHeroProps(currentSchema, {
        badge: undefined,
        ctaSecondaryText: 'Learn more →',
      }),
      message: 'Simplified hero section',
    };
  }

  if (/\bbold\b|\bimpact(ful)?\b|\bbig\b/.test(cmd)) {
    return {
      schema: updateHeroProps(currentSchema, {
        badge: '🚀  Now in beta — join 10K waitlist',
        headline: 'The future of\nsoftware delivery',
        ctaText: 'Join the waitlist',
      }),
      message: 'Made hero more impactful',
    };
  }

  // ── Fallback ───────────────────────────────────────────────────────────────
  return {
    schema: currentSchema,
    message: `Hmm, I'm not sure how to "${command}". Try: "make this a dashboard", "add pricing", "dark mode", or "add testimonials".`,
  };
}
