import type { AppSpec } from './types';

export const DEFAULT_APP_SPEC: AppSpec = {
  metadata: {
    name: 'Yacht Labs App',
    slug: 'yacht-labs-app',
    description: 'Generated app scaffold using stable page recipes and primitives.',
  },
  pages: [
    {
      id: 'landing-home',
      type: 'landing',
      title: 'Home',
      path: '/',
      description: 'Marketing entry point with value proposition and CTA.',
    },
  ],
  models: [],
  navigation: [{ label: 'Home', path: '/', pageId: 'landing-home' }],
};
