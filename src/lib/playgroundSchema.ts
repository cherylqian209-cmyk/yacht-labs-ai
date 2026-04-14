export type PlaygroundComponentType =
  | 'Navbar'
  | 'Hero'
  | 'Stats'
  | 'Cards'
  | 'Pricing'
  | 'Table'
  | 'Form'
  | 'Cta';

export type PlaygroundComponent = {
  id: string;
  type: PlaygroundComponentType;
  props: Record<string, any>;
};

export type PlaygroundPage = {
  id: string;
  name: string;
  components: PlaygroundComponent[];
};

export type PlaygroundSchema = {
  appName: string;
  pages: PlaygroundPage[];
};

export const createLandingDemoSchema = (): PlaygroundSchema => ({
  appName: 'SailStack Cloud',
  pages: [
    {
      id: 'home',
      name: 'Home',
      components: [
        {
          id: 'nav-1',
          type: 'Navbar',
          props: {
            brand: 'SailStack',
            links: ['Product', 'Solutions', 'Pricing', 'Docs'],
            cta: 'Start Free',
            background: 'bg-white/90'
          }
        },
        {
          id: 'hero-1',
          type: 'Hero',
          props: {
            eyebrow: 'Yacht Labs Playground',
            title: 'Build and ship polished apps in minutes.',
            subtitle: 'Click any text to edit instantly. Then ask AI to reshape the app before generating the full stack.',
            primaryCta: 'Launch Builder',
            secondaryCta: 'View Demo',
            background: 'from-sky-50 via-white to-indigo-50',
            align: 'left'
          }
        },
        {
          id: 'stats-1',
          type: 'Stats',
          props: {
            title: 'Trusted by fast-moving teams',
            metrics: [
              { label: 'Deploy speed', value: '4.8x' },
              { label: 'Weekly launches', value: '1,900+' },
              { label: 'Uptime', value: '99.99%' }
            ],
            columns: 3
          }
        },
        {
          id: 'cards-1',
          type: 'Cards',
          props: {
            title: 'Everything your build needs',
            items: [
              { title: 'Live Canvas', body: 'Visual editing with no mode switching.' },
              { title: 'AI Commands', body: 'Prompt-driven product reshaping.' },
              { title: 'One-click Build', body: 'Generate frontend + backend pipeline.' }
            ],
            columns: 3
          }
        },
        {
          id: 'cta-1',
          type: 'Cta',
          props: {
            title: 'Ready to generate your production app?',
            button: 'Approve → Build',
            note: 'Includes API architecture and deployment plan.'
          }
        }
      ]
    }
  ]
});

export const inferBackendSuggestion = (schema: PlaygroundSchema): string => {
  const types = new Set(schema.pages.flatMap((page) => page.components.map((component) => component.type)));
  if (types.has('Table') && types.has('Form')) return 'Node API + PostgreSQL + auth session service';
  if (types.has('Pricing')) return 'Stripe billing API + user workspace database';
  if (types.has('Stats')) return 'Analytics API + event warehouse';
  return 'REST API + managed Postgres + queue worker';
};
