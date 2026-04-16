import { STABLE_COMPONENT_RECIPES } from './component-recipes';
import type { AppSpecPage, SupportedPageType } from './types';

interface PageRecipeDefaults {
  title: string;
  path: string;
  description: string;
}

export const PAGE_RECIPE_DEFAULTS: Record<SupportedPageType, PageRecipeDefaults> = {
  landing: {
    title: 'Landing',
    path: '/',
    description: 'Intro page with product positioning and CTA.',
  },
  dashboard: {
    title: 'Dashboard',
    path: '/dashboard',
    description: 'KPI-first workspace composed from stable primitives.',
  },
  list: {
    title: 'Records',
    path: '/records',
    description: 'Tabular browsing experience for model data.',
  },
  form: {
    title: 'Create Record',
    path: '/create',
    description: 'Guided data entry flow using dynamic form primitive.',
  },
  settings: {
    title: 'Settings',
    path: '/settings',
    description: 'Configuration and profile management page.',
  },
};

export interface GeneratedPageRecipe extends AppSpecPage {
  stableComponents: string[];
}

export function buildPageRecipe(id: string, type: SupportedPageType, overrides: Partial<AppSpecPage> = {}): GeneratedPageRecipe {
  const defaults = PAGE_RECIPE_DEFAULTS[type];
  return {
    id,
    type,
    title: overrides.title ?? defaults.title,
    path: overrides.path ?? defaults.path,
    description: overrides.description ?? defaults.description,
    model: overrides.model,
    stableComponents: STABLE_COMPONENT_RECIPES[type],
  };
}
