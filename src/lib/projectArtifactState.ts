import type { BuildSpec } from './thinkState';

export type ArtifactBuildStatus = 'idle' | 'patching' | 'success' | 'failed';
export type ChangeRequestType = 'style' | 'layout' | 'content' | 'feature' | 'bugfix';
export type PatchKind = 'DesignPatch' | 'LayoutPatch' | 'ContentPatch' | 'FeaturePatch' | 'FixPatch';
export type DiffRiskLevel = 'low' | 'medium' | 'high';

export interface ArtifactFile {
  name: string;
  content: string;
}

export interface PersistentProjectArtifactState {
  projectId: string;
  spec: Partial<BuildSpec> | null;
  generatedFiles: ArtifactFile[];
  routeMap: Array<{ route: string; sourceFile: string }>;
  componentInventory: string[];
  buildStatus: ArtifactBuildStatus;
  lastUpdatedAt: string;
}

export interface DiffFirstExecutionPlan {
  changeType: ChangeRequestType;
  patchKind: PatchKind;
  affectedFiles: string[];
  affectedSpecKeys: string[];
  riskLevel: DiffRiskLevel;
  requiresFullRebuild: boolean;
  reason: string;
}

export interface PatchAcceptanceResult {
  passed: boolean;
  unchangedFilesModified: string[];
  notes: string[];
}

const STORAGE_PREFIX = 'yl:artifact-state:';

const normalize = (value: string) => value.trim().toLowerCase();

export const classifyUserRequest = (request: string): ChangeRequestType => {
  const text = normalize(request);

  if (/(fix|broken|error|bug|doesn't work|not working|regression|crash|fail)/.test(text)) return 'bugfix';
  if (/(add|integrate|support|enable|authentication|auth|filters|search|api|feature)/.test(text)) return 'feature';
  if (/(layout|spacing|align|grid|sidebar|position|empty|too crowded|too dense)/.test(text)) return 'layout';
  if (/(copy|text|headline|description|content|wording|rename|title)/.test(text)) return 'content';
  return 'style';
};

export const patchKindForChangeType = (type: ChangeRequestType): PatchKind => {
  switch (type) {
    case 'style': return 'DesignPatch';
    case 'layout': return 'LayoutPatch';
    case 'content': return 'ContentPatch';
    case 'feature': return 'FeaturePatch';
    case 'bugfix': return 'FixPatch';
  }
};

export const buildRouteMap = (files: ArtifactFile[]): Array<{ route: string; sourceFile: string }> => {
  const map = new Map<string, string>();

  for (const file of files) {
    const name = file.name.toLowerCase();
    if (!name.endsWith('.html') && !name.endsWith('.tsx') && !name.endsWith('.jsx')) continue;

    const routeFromName = file.name === 'index.html'
      ? '/'
      : file.name.replace(/\.(html|tsx|jsx)$/i, '').replace(/(^|\/)index$/i, '/');

    if (routeFromName.startsWith('/')) map.set(routeFromName, file.name);

    const pathMatches = file.content.matchAll(/path\s*=\s*["'`]([^"'`]+)["'`]/g);
    for (const match of pathMatches) {
      const route = String(match[1] || '').trim();
      if (route.startsWith('/')) map.set(route, file.name);
    }
  }

  return Array.from(map.entries()).map(([route, sourceFile]) => ({ route, sourceFile }));
};

export const buildComponentInventory = (files: ArtifactFile[]): string[] => {
  const components = new Set<string>();

  for (const file of files) {
    const matches = file.content.matchAll(/<([A-Z][A-Za-z0-9_]*)\b/g);
    for (const match of matches) components.add(match[1]);

    const dataComponentMatches = file.content.matchAll(/data-component\s*=\s*["'`]([^"'`]+)["'`]/g);
    for (const match of dataComponentMatches) components.add(String(match[1]));
  }

  return Array.from(components).sort((a, b) => a.localeCompare(b));
};

export const hydrateArtifactStateFromBuild = ({
  projectId,
  spec,
  generatedFiles,
  buildStatus,
}: {
  projectId: string;
  spec: Partial<BuildSpec> | null;
  generatedFiles: ArtifactFile[];
  buildStatus: ArtifactBuildStatus;
}): PersistentProjectArtifactState => ({
  projectId,
  spec,
  generatedFiles,
  routeMap: buildRouteMap(generatedFiles),
  componentInventory: buildComponentInventory(generatedFiles),
  buildStatus,
  lastUpdatedAt: new Date().toISOString(),
});

const selectAffectedFiles = (request: string, files: ArtifactFile[]): string[] => {
  const text = normalize(request);
  const fileNames = files.map((f) => f.name);

  const matched = new Set<string>();

  for (const name of fileNames) {
    const base = name.toLowerCase();
    if (text.includes('dashboard') && base.includes('dashboard')) matched.add(name);
    if (text.includes('project') && base.includes('project')) matched.add(name);
    if (text.includes('auth') && /(auth|login|session)/.test(base)) matched.add(name);
    if ((text.includes('style') || text.includes('linear') || text.includes('design')) && /\.(css|scss|sass)$/.test(base)) matched.add(name);
    if ((text.includes('button') || text.includes('submit')) && /(form|button)/.test(base)) matched.add(name);
  }

  if (matched.size === 0 && files.length > 0) {
    const index = files.find((f) => /index\.(html|tsx|jsx)$/i.test(f.name));
    if (index) matched.add(index.name);
    const globalStyle = files.find((f) => /global|styles?|theme/i.test(f.name));
    if (globalStyle) matched.add(globalStyle.name);
  }

  return Array.from(matched);
};

export const planDiffFirstExecution = (
  request: string,
  currentState: PersistentProjectArtifactState | null,
): DiffFirstExecutionPlan => {
  const changeType = classifyUserRequest(request);
  const patchKind = patchKindForChangeType(changeType);
  const affectedFiles = selectAffectedFiles(request, currentState?.generatedFiles ?? []);

  const affectedSpecKeys = (() => {
    switch (changeType) {
      case 'style': return ['visualDirection', 'design'];
      case 'layout': return ['informationArchitecture.routes', 'uiRequirements'];
      case 'content': return ['summary', 'featureList'];
      case 'feature': return ['features', 'workflows', 'integrations'];
      case 'bugfix': return ['workflows', 'errorStates', 'actions'];
    }
  })();

  const mentionsAuth = /\b(auth|authentication|login|signup|oauth|session)\b/i.test(request);
  const hasNoArtifacts = !currentState || currentState.generatedFiles.length === 0;
  const broadRequest = /\b(rebuild|start over|from scratch|new app|replace everything|full rewrite)\b/i.test(request);

  const requiresFullRebuild = hasNoArtifacts || broadRequest;
  const riskLevel: DiffRiskLevel = requiresFullRebuild
    ? 'high'
    : changeType === 'bugfix'
      ? 'medium'
      : (changeType === 'feature' && mentionsAuth)
        ? 'high'
        : 'low';

  return {
    changeType,
    patchKind,
    affectedFiles,
    affectedSpecKeys,
    riskLevel,
    requiresFullRebuild,
    reason: requiresFullRebuild
      ? (hasNoArtifacts ? 'No prior artifact state found.' : 'User explicitly requested a full rebuild.')
      : 'Incremental patch is safe; preserve unaffected files and routes.',
  };
};

export const mergePatchedFiles = (
  existingFiles: ArtifactFile[],
  patchedFiles: ArtifactFile[],
  affectedFiles: string[],
): ArtifactFile[] => {
  const patchedMap = new Map(patchedFiles.map((file) => [file.name, file]));
  const affected = new Set(affectedFiles);

  const merged = existingFiles.map((file) => {
    if (affected.has(file.name) && patchedMap.has(file.name)) {
      return patchedMap.get(file.name)!;
    }
    return file;
  });

  for (const file of patchedFiles) {
    if (!merged.some((existing) => existing.name === file.name)) {
      merged.push(file);
    }
  }

  return merged;
};

export const evaluatePatchAcceptance = (
  previousFiles: ArtifactFile[],
  nextFiles: ArtifactFile[],
  affectedFiles: string[],
): PatchAcceptanceResult => {
  const affected = new Set(affectedFiles);
  const nextByName = new Map(nextFiles.map((file) => [file.name, file.content]));
  const unchangedFilesModified: string[] = [];

  for (const previous of previousFiles) {
    if (affected.has(previous.name)) continue;
    const next = nextByName.get(previous.name);
    if (typeof next === 'string' && next !== previous.content) {
      unchangedFilesModified.push(previous.name);
    }
  }

  const notes = [
    unchangedFilesModified.length === 0
      ? 'Unrelated pages and components were preserved.'
      : 'One or more unrelated files changed unexpectedly.',
    'Design mode should remain unchanged unless explicitly requested.',
    'Build must pass after patch execution.',
  ];

  return {
    passed: unchangedFilesModified.length === 0,
    unchangedFilesModified,
    notes,
  };
};

export const savePersistentArtifactState = (state: PersistentProjectArtifactState): void => {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(`${STORAGE_PREFIX}${state.projectId}`, JSON.stringify(state));
};

export const loadPersistentArtifactState = (projectId: string): PersistentProjectArtifactState | null => {
  if (typeof window === 'undefined') return null;
  const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${projectId}`);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as PersistentProjectArtifactState;
    if (!parsed || parsed.projectId !== projectId) return null;
    return parsed;
  } catch {
    return null;
  }
};
