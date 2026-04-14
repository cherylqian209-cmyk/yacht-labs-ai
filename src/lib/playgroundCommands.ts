import { PlaygroundSchema, createLandingDemoSchema } from './playgroundSchema';

const dashboardSchema = (): PlaygroundSchema => ({
  appName: 'PulseOps Dashboard',
  pages: [
    {
      id: 'overview',
      name: 'Overview',
      components: [
        {
          id: 'nav-dash',
          type: 'Navbar',
          props: {
            brand: 'PulseOps',
            links: ['Overview', 'Customers', 'Revenue', 'Settings'],
            cta: 'Invite Team',
            background: 'bg-white/90'
          }
        },
        {
          id: 'hero-dash',
          type: 'Hero',
          props: {
            eyebrow: 'Executive Console',
            title: 'Your growth cockpit is live.',
            subtitle: 'Watch activation, revenue, and retention in real time.',
            primaryCta: 'Create Segment',
            secondaryCta: 'Export Report',
            background: 'from-emerald-50 via-white to-cyan-50',
            align: 'left'
          }
        },
        {
          id: 'stats-dash',
          type: 'Stats',
          props: {
            title: 'This week',
            metrics: [
              { label: 'MRR', value: '$132,400' },
              { label: 'Activation', value: '71%' },
              { label: 'Churn', value: '1.8%' },
              { label: 'NPS', value: '64' }
            ],
            columns: 4
          }
        },
        {
          id: 'table-dash',
          type: 'Table',
          props: {
            title: 'Top accounts',
            columns: ['Company', 'Plan', 'ARR', 'Status'],
            rows: [
              ['Northstar AI', 'Enterprise', '$74k', 'Healthy'],
              ['Beacon Labs', 'Growth', '$28k', 'At Risk'],
              ['Prism Works', 'Pro', '$19k', 'Healthy']
            ]
          }
        }
      ]
    }
  ]
});

const pricingSchema = (): PlaygroundSchema => ({
  ...createLandingDemoSchema(),
  appName: 'SailStack Pricing',
  pages: [
    {
      id: 'pricing',
      name: 'Pricing',
      components: [
        {
          id: 'nav-price',
          type: 'Navbar',
          props: {
            brand: 'SailStack',
            links: ['Product', 'Templates', 'Pricing'],
            cta: 'Book Demo',
            background: 'bg-white/90'
          }
        },
        {
          id: 'hero-price',
          type: 'Hero',
          props: {
            eyebrow: 'Simple pricing',
            title: 'Choose the plan for your launch speed.',
            subtitle: 'Transparent limits, no hidden platform fees.',
            primaryCta: 'Start Pro Trial',
            secondaryCta: 'Talk to Sales',
            background: 'from-violet-50 via-white to-fuchsia-50',
            align: 'center'
          }
        },
        {
          id: 'pricing-cards',
          type: 'Pricing',
          props: {
            title: 'Plans',
            plans: [
              { name: 'Starter', price: '$29', feature: '1 workspace · basic analytics' },
              { name: 'Pro', price: '$99', feature: '5 workspaces · AI flows' },
              { name: 'Scale', price: '$299', feature: 'Unlimited · SSO · audit logs' }
            ]
          }
        }
      ]
    }
  ]
});

export const applyAiCommand = (schema: PlaygroundSchema, input: string): PlaygroundSchema => {
  const cmd = input.toLowerCase().trim();
  if (!cmd) return schema;

  if (cmd.includes('dashboard')) return dashboardSchema();
  if (cmd.includes('pricing')) return pricingSchema();
  if (cmd.includes('landing')) return createLandingDemoSchema();

  if (cmd.includes('login')) {
    const next = structuredClone(schema);
    const firstPage = next.pages[0];
    firstPage.components.push({
      id: `form-${Date.now()}`,
      type: 'Form',
      props: {
        title: 'Sign in to your workspace',
        fields: ['Email', 'Password'],
        submitLabel: 'Sign In',
        layout: 'stack'
      }
    });
    return next;
  }

  if (cmd.includes('crud') || cmd.includes('admin')) {
    const next = structuredClone(schema);
    const firstPage = next.pages[0];
    firstPage.components.push({
      id: `table-${Date.now()}`,
      type: 'Table',
      props: {
        title: 'Records',
        columns: ['Name', 'Owner', 'Status', 'Updated'],
        rows: [
          ['Phoenix', 'Avery', 'Active', '2m ago'],
          ['Nimbus', 'Jordan', 'Review', '14m ago']
        ]
      }
    });
    return next;
  }

  return schema;
};
