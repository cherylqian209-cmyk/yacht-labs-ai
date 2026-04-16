/**
 * AppState — the single canonical object that flows through the entire Yacht Labs pipeline.
 *
 * Flow: Plan (writes spec) → Playground (reads spec, writes ui) → Build (reads spec+ui, writes build) → Deploy (reads build, writes deployment)
 *
 * Every module reads from and writes to this object. Nothing is invented locally.
 */

import type { BuildSpec } from './thinkState';
import type { UISchema } from './playgroundSchema';

// ---------------------------------------------------------------------------
// Build artifact — the output of a successful Build run
// ---------------------------------------------------------------------------
export interface BuildArtifact {
  id: string;
  files: { name: string; content: string }[];
  builtAt: string;               // ISO timestamp
  status: 'success' | 'failed';
  error?: string;
  /** The spec and ui snapshots that produced this build */
  specSnapshot?: Partial<BuildSpec>;
  uiSnapshot?: UISchema;
}

// ---------------------------------------------------------------------------
// Deployment record — the output of a successful Deploy publish
// ---------------------------------------------------------------------------
export interface DeploymentRecord {
  id: string;
  buildId: string;
  url: string;
  deployedAt: string;            // ISO timestamp
  status: 'live' | 'failed';
  error?: string;
}

// ---------------------------------------------------------------------------
// Phase — which stage the project is currently in
// ---------------------------------------------------------------------------
export type ProjectPhase = 'planning' | 'designing' | 'building' | 'deployed';

export function derivePhase(state: Pick<AppState, 'spec' | 'ui' | 'build' | 'deployment'>): ProjectPhase {
  if (state.deployment?.status === 'live') return 'deployed';
  if (state.build?.status === 'success') return 'building';
  if (state.ui !== null) return 'designing';
  return 'planning';
}

// ---------------------------------------------------------------------------
// AppState — the canonical shape persisted at projects/{id}/appState/current
// ---------------------------------------------------------------------------
export interface AppState {
  // Project identity (mirrors top-level project doc fields)
  projectId: string;
  name: string;
  ownerId: string;

  // Timestamps
  createdAt: string;
  updatedAt: string;

  /**
   * spec — written by Plan, read by Playground and Build.
   * Null until the user has submitted at least one message in Plan.
   */
  spec: BuildSpec | null;
  specUpdatedAt: string | null;

  /**
   * ui — written by Playground, read by Build.
   * Null until the user has opened and saved in Playground.
   */
  ui: UISchema | null;
  uiUpdatedAt: string | null;

  /**
   * build — written by Build, read by Deploy.
   * Null until at least one build has succeeded.
   */
  build: BuildArtifact | null;

  /**
   * deployment — written by Deploy.
   * Null until the user has published.
   */
  deployment: DeploymentRecord | null;
}

// ---------------------------------------------------------------------------
// Blank app state factory
// ---------------------------------------------------------------------------
export function blankAppState(projectId: string, name: string, ownerId: string): AppState {
  const now = new Date().toISOString();
  return {
    projectId,
    name,
    ownerId,
    createdAt: now,
    updatedAt: now,
    spec: null,
    specUpdatedAt: null,
    ui: null,
    uiUpdatedAt: null,
    build: null,
    deployment: null,
  };
}

// ---------------------------------------------------------------------------
// Firestore path helpers
// ---------------------------------------------------------------------------
export const appStateDocPath = (projectId: string) =>
  `projects/${projectId}/appState/current`;

// ---------------------------------------------------------------------------
// Derive a UISchema seed from a BuildSpec so Playground has real content
// ---------------------------------------------------------------------------
import type { UISchema as _UISchema } from './playgroundSchema';
import { gid } from './playgroundSchema';

export function deriveUISchemaFromSpec(spec: BuildSpec): _UISchema {
  const pages = spec.informationArchitecture.routes.slice(0, 6).map((route) => ({
    id: gid(),
    name: route.name,
    components: [] as any[],
  }));

  // Always have at least a Home page
  if (pages.length === 0) {
    pages.push({ id: gid(), name: 'Home', components: [] });
  }

  return {
    name: spec.appName,
    pages,
    activePageIndex: 0,
    theme: spec.visualDirection.tone.toLowerCase().includes('dark') ? 'dark' : 'light',
    palette: 'indigo',
    designMode: 'stripe',
  };
}
