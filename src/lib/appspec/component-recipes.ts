import type { SupportedPageType } from './types';

export const STABLE_COMPONENT_RECIPES: Record<SupportedPageType, string[]> = {
  landing: ['PageHeader', 'MetricCard', 'EmptyState'],
  dashboard: ['PageHeader', 'MetricCard', 'DataTable'],
  list: ['PageHeader', 'DataTable', 'EmptyState'],
  form: ['PageHeader', 'DynamicForm', 'EmptyState'],
  settings: ['PageHeader', 'DynamicForm', 'MetricCard'],
};
