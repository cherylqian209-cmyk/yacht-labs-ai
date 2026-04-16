export const SUPPORTED_PAGE_TYPES = ['landing', 'dashboard', 'list', 'form', 'settings'] as const;

export type SupportedPageType = (typeof SUPPORTED_PAGE_TYPES)[number];

export interface AppSpecMetadata {
  name: string;
  slug: string;
  description: string;
}

export interface AppSpecModelField {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'date' | 'json';
  required: boolean;
}

export interface AppSpecModel {
  name: string;
  fields: AppSpecModelField[];
}

export interface AppSpecNavigationItem {
  label: string;
  path: string;
  pageId: string;
}

export interface AppSpecPage {
  id: string;
  type: SupportedPageType;
  title: string;
  path: string;
  description?: string;
  model?: string;
}

export interface AppSpec {
  metadata: AppSpecMetadata;
  pages: AppSpecPage[];
  models: AppSpecModel[];
  navigation: AppSpecNavigationItem[];
}

export type SpecPatch =
  | { op: 'set_metadata'; payload: Partial<AppSpecMetadata> }
  | { op: 'upsert_page'; payload: AppSpecPage }
  | { op: 'remove_page'; payload: { id: string } }
  | { op: 'upsert_model'; payload: AppSpecModel }
  | { op: 'remove_model'; payload: { name: string } }
  | { op: 'set_navigation'; payload: AppSpecNavigationItem[] };

export interface ReadinessCheck {
  id: string;
  label: string;
  ok: boolean;
  reason?: string;
}

export interface ReadinessReport {
  ready: boolean;
  checks: ReadinessCheck[];
  blockers: string[];
}
