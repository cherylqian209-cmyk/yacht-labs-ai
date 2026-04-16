// ---------------------------------------------------------------------------
// Playground UI Schema — core types and default data
// ---------------------------------------------------------------------------

export type ComponentType =
  | 'Navbar'
  | 'Hero'
  | 'Features'
  | 'Stats'
  | 'Pricing'
  | 'Testimonials'
  | 'CTA'
  | 'Footer'
  | 'DashboardHeader'
  | 'MetricCards'
  | 'DataTable'
  | 'LoginForm'
  | 'ContactForm';

export type PaletteKey = 'indigo' | 'violet' | 'emerald' | 'rose' | 'amber';
export type ThemeKey = 'light' | 'dark';

import type { DesignMode } from './design-matrix';

export interface SchemaComponent {
  id: string;
  type: ComponentType;
  props: Record<string, unknown>;
}

export interface SchemaPage {
  id: string;
  name: string;
  components: SchemaComponent[];
}

export interface UISchema {
  name: string;
  pages: SchemaPage[];
  activePageIndex: number;
  theme: ThemeKey;
  palette: PaletteKey;
  designMode: DesignMode;
}

let _counter = 0;
export function gid(): string {
  return `c${++_counter}_${Math.random().toString(36).slice(2, 7)}`;
}

// ---------------------------------------------------------------------------
// Default SaaS Landing schema
// ---------------------------------------------------------------------------
export const SAAS_SCHEMA: UISchema = {
  name: 'Acme — SaaS Landing',
  pages: [
    {
      id: gid(),
      name: 'Home',
      components: [
        {
          id: gid(),
          type: 'Navbar',
          props: {
            brand: 'Acme',
            links: ['Features', 'Pricing', 'Docs', 'Blog'],
            ctaText: 'Get Started',
          },
        },
        {
          id: gid(),
          type: 'Hero',
          props: {
            badge: 'New  →  Version 2.0 is here',
            headline: 'Ship faster,\nscale smarter',
            subheadline:
              'The all-in-one platform for modern teams. Go from idea to production in hours, not months.',
            ctaText: 'Start for free',
            ctaSecondaryText: 'View demo →',
          },
        },
        {
          id: gid(),
          type: 'Stats',
          props: {
            items: [
              { value: '50K+', label: 'Active users' },
              { value: '99.9%', label: 'Uptime SLA' },
              { value: '2.4s', label: 'Avg. deploy' },
              { value: '4.9★', label: 'Customer rating' },
            ],
          },
        },
        {
          id: gid(),
          type: 'Features',
          props: {
            headline: 'Everything you need to ship',
            subheadline:
              'Stop juggling tools. Acme brings your entire workflow into one seamless platform.',
            items: [
              {
                icon: 'Zap',
                title: 'Lightning fast',
                description: 'Deploy in seconds with our optimized pipeline.',
              },
              {
                icon: 'Shield',
                title: 'Enterprise security',
                description: 'SOC 2 compliant with end-to-end encryption.',
              },
              {
                icon: 'BarChart3',
                title: 'Built-in analytics',
                description: 'Track every metric that matters to your team.',
              },
              {
                icon: 'Globe',
                title: 'Global CDN',
                description: 'Serve users from 200+ edge locations worldwide.',
              },
              {
                icon: 'Code2',
                title: 'Developer first',
                description: 'Powerful APIs and CLI tools built for engineers.',
              },
              {
                icon: 'Layers',
                title: 'Scales with you',
                description: 'Auto-scale from 0 to millions of users seamlessly.',
              },
            ],
          },
        },
        {
          id: gid(),
          type: 'Testimonials',
          props: {
            headline: 'Trusted by thousands of teams',
            items: [
              {
                quote:
                  "Acme cut our deployment time by 80%. We ship 3x faster and our team is happier.",
                name: 'Sarah Chen',
                role: 'CTO, Verve',
                avatar: 'SC',
              },
              {
                quote:
                  "The analytics alone are worth it. We finally have clarity on what's working.",
                name: 'Marcus Lee',
                role: 'Head of Eng, Orbit',
                avatar: 'ML',
              },
              {
                quote:
                  "Switched from three tools to Acme. Best decision we made this year.",
                name: 'Priya Nair',
                role: 'Engineering Lead, Flux',
                avatar: 'PN',
              },
            ],
          },
        },
        {
          id: gid(),
          type: 'CTA',
          props: {
            headline: 'Ready to get started?',
            subheadline: 'Join 50,000+ teams already shipping with Acme.',
            ctaText: 'Start for free',
            ctaSecondaryText: 'Talk to sales',
          },
        },
        {
          id: gid(),
          type: 'Footer',
          props: {
            brand: 'Acme',
            tagline: 'Building the future of software delivery.',
            columns: [
              { title: 'Product', links: ['Features', 'Pricing', 'Changelog', 'Roadmap'] },
              { title: 'Company', links: ['About', 'Blog', 'Careers', 'Press'] },
              { title: 'Resources', links: ['Docs', 'API', 'Status', 'Support'] },
              { title: 'Legal', links: ['Privacy', 'Terms', 'Security', 'Cookies'] },
            ],
            copyright: '© 2024 Acme, Inc. All rights reserved.',
          },
        },
      ],
    },
    {
      id: gid(),
      name: 'Pricing',
      components: [
        {
          id: gid(),
          type: 'Navbar',
          props: {
            brand: 'Acme',
            links: ['Features', 'Pricing', 'Docs', 'Blog'],
            ctaText: 'Get Started',
          },
        },
        {
          id: gid(),
          type: 'Pricing',
          props: {
            headline: 'Simple, transparent pricing',
            subheadline: 'No hidden fees. No contracts. Cancel anytime.',
            tiers: [
              {
                name: 'Starter',
                price: '0',
                period: 'month',
                description: 'Perfect for side projects',
                features: [
                  'Up to 3 projects',
                  '5 GB storage',
                  'Community support',
                  'Basic analytics',
                ],
                ctaText: 'Get started',
                highlighted: false,
              },
              {
                name: 'Pro',
                price: '49',
                period: 'month',
                description: 'For growing teams',
                features: [
                  'Unlimited projects',
                  '100 GB storage',
                  'Priority support',
                  'Advanced analytics',
                  'Custom domains',
                  'Team collaboration',
                ],
                ctaText: 'Start free trial',
                highlighted: true,
              },
              {
                name: 'Enterprise',
                price: '199',
                period: 'month',
                description: 'For large organizations',
                features: [
                  'Everything in Pro',
                  '1 TB storage',
                  'Dedicated support',
                  'SSO & SAML',
                  'SLA guarantee',
                  'Custom contracts',
                ],
                ctaText: 'Contact sales',
                highlighted: false,
              },
            ],
          },
        },
        {
          id: gid(),
          type: 'CTA',
          props: {
            headline: 'Still have questions?',
            subheadline: 'Our team is happy to walk you through the right plan.',
            ctaText: 'Talk to sales',
            ctaSecondaryText: 'View docs →',
          },
        },
        {
          id: gid(),
          type: 'Footer',
          props: {
            brand: 'Acme',
            tagline: 'Building the future of software delivery.',
            columns: [
              { title: 'Product', links: ['Features', 'Pricing', 'Changelog', 'Roadmap'] },
              { title: 'Company', links: ['About', 'Blog', 'Careers', 'Press'] },
              { title: 'Resources', links: ['Docs', 'API', 'Status', 'Support'] },
              { title: 'Legal', links: ['Privacy', 'Terms', 'Security', 'Cookies'] },
            ],
            copyright: '© 2024 Acme, Inc. All rights reserved.',
          },
        },
      ],
    },
  ],
  activePageIndex: 0,
  theme: 'light',
  palette: 'indigo',
  designMode: 'stripe',
};

// ---------------------------------------------------------------------------
// Default Dashboard schema
// ---------------------------------------------------------------------------
export const DASHBOARD_SCHEMA: UISchema = {
  name: 'Acme — Dashboard',
  pages: [
    {
      id: gid(),
      name: 'Dashboard',
      components: [
        {
          id: gid(),
          type: 'DashboardHeader',
          props: {
            title: 'Dashboard',
            subtitle: 'Welcome back, Alex',
            ctaText: 'New project',
          },
        },
        {
          id: gid(),
          type: 'MetricCards',
          props: {
            items: [
              {
                label: 'Total Revenue',
                value: '$48,295',
                change: '+12.5%',
                trend: 'up',
                icon: 'DollarSign',
              },
              {
                label: 'Active Users',
                value: '2,847',
                change: '+8.2%',
                trend: 'up',
                icon: 'Users',
              },
              {
                label: 'Deployments',
                value: '142',
                change: '+23.1%',
                trend: 'up',
                icon: 'Zap',
              },
              {
                label: 'Avg. Response',
                value: '142ms',
                change: '-5.3%',
                trend: 'down',
                icon: 'Activity',
              },
            ],
          },
        },
        {
          id: gid(),
          type: 'DataTable',
          props: {
            title: 'Recent Projects',
            columns: ['Project', 'Status', 'Last deploy', 'Team', 'Uptime'],
            rows: [
              {
                Project: 'acme-web',
                Status: 'Live',
                'Last deploy': '2 min ago',
                Team: 'Platform',
                Uptime: '99.9%',
              },
              {
                Project: 'api-gateway',
                Status: 'Building',
                'Last deploy': '5 min ago',
                Team: 'Backend',
                Uptime: '99.8%',
              },
              {
                Project: 'mobile-app',
                Status: 'Live',
                'Last deploy': '1 hr ago',
                Team: 'Mobile',
                Uptime: '100%',
              },
              {
                Project: 'admin-panel',
                Status: 'Failed',
                'Last deploy': '2 hr ago',
                Team: 'Internal',
                Uptime: '98.1%',
              },
              {
                Project: 'docs-site',
                Status: 'Live',
                'Last deploy': '3 hr ago',
                Team: 'DevRel',
                Uptime: '99.9%',
              },
            ],
          },
        },
      ],
    },
  ],
  activePageIndex: 0,
  theme: 'light',
  palette: 'indigo',
  designMode: 'stripe',
};

// ---------------------------------------------------------------------------
// Default props for each component type (used by "Add Section")
// ---------------------------------------------------------------------------
const DEFAULT_PROPS: Record<ComponentType, Record<string, unknown>> = {
  Navbar: { brand: 'Brand', links: ['Home', 'About', 'Contact'], ctaText: 'Get Started' },
  Hero: {
    badge: 'New',
    headline: 'Your headline here',
    subheadline: 'A short description of your product or service.',
    ctaText: 'Get Started',
    ctaSecondaryText: 'See how it works →',
  },
  Features: {
    headline: 'Features',
    subheadline: 'Everything you need to succeed.',
    items: [
      { icon: 'Zap', title: 'Fast', description: 'Built for speed from day one.' },
      { icon: 'Shield', title: 'Secure', description: 'Enterprise-grade security.' },
      { icon: 'Globe', title: 'Global', description: 'Deployed to 200+ regions.' },
    ],
  },
  Stats: {
    items: [
      { value: '10K+', label: 'Users' },
      { value: '99.9%', label: 'Uptime' },
      { value: '< 1s', label: 'Response' },
      { value: '4.9★', label: 'Rating' },
    ],
  },
  Pricing: {
    headline: 'Simple pricing',
    subheadline: 'No hidden fees. Cancel anytime.',
    tiers: [
      { name: 'Free', price: '0', period: 'month', description: 'For individuals', features: ['Up to 3 projects', 'Basic support'], ctaText: 'Get started', highlighted: false },
      { name: 'Pro', price: '29', period: 'month', description: 'For growing teams', features: ['Unlimited projects', 'Priority support', 'Analytics'], ctaText: 'Start trial', highlighted: true },
    ],
  },
  Testimonials: {
    headline: 'What our users say',
    items: [
      { quote: 'This changed how our team works entirely.', name: 'Alex Kim', role: 'CTO, Startup Inc.', avatar: 'AK' },
    ],
  },
  CTA: {
    headline: 'Ready to get started?',
    subheadline: 'Join thousands of happy users today.',
    ctaText: 'Start for free',
    ctaSecondaryText: 'Talk to sales',
  },
  Footer: {
    brand: 'Brand',
    tagline: 'Building the future.',
    columns: [
      { title: 'Product', links: ['Features', 'Pricing', 'Docs'] },
      { title: 'Company', links: ['About', 'Blog', 'Careers'] },
    ],
    copyright: `© ${new Date().getFullYear()} Brand, Inc. All rights reserved.`,
  },
  DashboardHeader: { title: 'Dashboard', subtitle: 'Welcome back', ctaText: 'New project' },
  MetricCards: {
    items: [
      { label: 'Revenue', value: '$0', change: '+0%', trend: 'up', icon: 'DollarSign' },
      { label: 'Users', value: '0', change: '+0%', trend: 'up', icon: 'Users' },
    ],
  },
  DataTable: {
    title: 'Recent Items',
    columns: ['Name', 'Status', 'Date'],
    rows: [
      { Name: 'Item 1', Status: 'Active', Date: 'Today' },
      { Name: 'Item 2', Status: 'Pending', Date: 'Yesterday' },
    ],
  },
  LoginForm: { brand: 'Brand', headline: 'Welcome back', subheadline: 'Sign in to your account', ctaText: 'Sign in' },
  ContactForm: { headline: 'Get in touch', subheadline: "We'd love to hear from you.", ctaText: 'Send message' },
};

export function createDefaultComponent(type: ComponentType): SchemaComponent {
  return { id: gid(), type, props: JSON.parse(JSON.stringify(DEFAULT_PROPS[type])) };
}

// ---------------------------------------------------------------------------
// Helper to deep-set a value at a dot-path in a props object
// e.g. setAtPath({ a: { b: 1 } }, 'a.b', 2) => { a: { b: 2 } }
// ---------------------------------------------------------------------------
export function setAtPath(
  obj: Record<string, unknown>,
  path: string,
  value: unknown
): Record<string, unknown> {
  const keys = path.split('.');
  const result = { ...obj };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let cur: any = result;
  for (let i = 0; i < keys.length - 1; i++) {
    const k = keys[i];
    if (Array.isArray(cur[k])) {
      cur[k] = [...cur[k]];
    } else if (cur[k] && typeof cur[k] === 'object') {
      cur[k] = { ...cur[k] };
    } else {
      cur[k] = {};
    }
    cur = cur[k];
  }
  cur[keys[keys.length - 1]] = value;
  return result;
}
