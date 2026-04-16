export type PageRecipe = 'landing' | 'dashboard' | 'list' | 'detail' | 'form' | 'settings';

export interface AppSpecMeta {
  name: string;
  description: string;
  ctaLabel?: string;
}

export interface AppSpecShell {
  mode: 'sidebar' | 'topnav';
  navigation: Array<{
    label: string;
    path: string;
  }>;
}

export interface AppSpecRoute {
  id: string;
  path: string;
  title: string;
  recipe: PageRecipe;
  model?: string;
}

export interface AppSpecModel {
  name: string;
  fields: Array<{
    name: string;
    type: 'string' | 'number' | 'boolean' | 'date';
  }>;
}

export interface AppSpecWorkflow {
  id: string;
  name: string;
  pageIds: string[];
}

export interface AppSpecUI {
  primaryCta: string;
}

export interface AppSpecInput {
  meta?: Partial<AppSpecMeta>;
  shell?: Partial<AppSpecShell>;
  routes?: AppSpecRoute[];
  models?: AppSpecModel[];
  workflows?: AppSpecWorkflow[];
  ui?: Partial<AppSpecUI>;
}

export interface NormalizedAppSpec {
  meta: AppSpecMeta;
  shell: AppSpecShell;
  routes: AppSpecRoute[];
  models: AppSpecModel[];
  workflows: AppSpecWorkflow[];
  ui: AppSpecUI;
}

export interface ValidationIssue {
  code:
    | 'missing_routes'
    | 'missing_nav'
    | 'workflow_page_missing'
    | 'component_model_missing'
    | 'empty_app';
  message: string;
}

export interface RenderedFile {
  path: string;
  content: string;
}

export interface RenderedProject {
  files: RenderedFile[];
}

export interface BuildVerificationResult {
  command: string;
  ok: boolean;
  output: string;
}

export type CommandExecutor = (command: string) => { status: number | null; output: string };
