import type { AppPage, AppSection, AppSpec } from '../lib/appSpec';

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export type HydrationStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface ProjectEditorState {
  projectId: string;
  spec: AppSpec;
  specVersion: number;
  planChat: Message[];
  activePageId: string | null;
  selectedSectionId: string | null;
  lastSavedAt: string | null;
  hydrationStatus: HydrationStatus;
}

export interface ProjectEditorPersistence {
  load(projectId: string): Promise<Partial<ProjectEditorState> | null>;
  save(projectId: string, state: ProjectEditorState): Promise<void>;
}

export function createLocalPersistence(): ProjectEditorPersistence {
  return {
    async load(projectId) {
      if (typeof window === 'undefined') return null;
      const raw = window.localStorage.getItem(`project-editor:${projectId}`);
      if (!raw) return null;
      return JSON.parse(raw) as Partial<ProjectEditorState>;
    },
    async save(projectId, state) {
      if (typeof window === 'undefined') return;
      window.localStorage.setItem(`project-editor:${projectId}`, JSON.stringify(state));
    },
  };
}

function cloneSpec(spec: AppSpec): AppSpec {
  return JSON.parse(JSON.stringify(spec)) as AppSpec;
}

function nowIso(): string {
  return new Date().toISOString();
}

export function createProjectEditorState(projectId: string, spec: AppSpec): ProjectEditorState {
  const firstPage = spec.structure?.pages?.[0] ?? null;
  return {
    projectId,
    spec,
    specVersion: spec.version,
    planChat: [],
    activePageId: firstPage?.id ?? null,
    selectedSectionId: null,
    lastSavedAt: null,
    hydrationStatus: 'idle',
  };
}

export function validateSpecIntegrity(spec: AppSpec): { valid: boolean; reasons: string[] } {
  const reasons: string[] = [];
  const pages = spec.structure?.pages ?? [];
  if (pages.length === 0) {
    reasons.push('missing page metadata: no pages defined');
  }
  pages.forEach((page, index) => {
    if (!page.id || !page.name || !page.slug) {
      reasons.push(`missing page metadata on page index ${index}`);
    }
    if (!Array.isArray(page.sections) || page.sections.length === 0) {
      reasons.push(`missing sections on page ${page.name || page.id || index}`);
    }
    page.sections?.forEach((section) => {
      const hasContent = (section.components?.length ?? 0) > 0 || Object.keys(section.props ?? {}).length > 0;
      if (!hasContent) {
        reasons.push(`empty section content on page ${page.name}: ${section.name || section.id}`);
      }
    });
  });
  return { valid: reasons.length === 0, reasons };
}

export function debugProjectIntegrity(state: ProjectEditorState, source: string): void {
  const pages = state.spec.structure?.pages ?? [];
  const sectionCounts = pages.map((p) => ({ pageId: p.id, pageName: p.name, sections: p.sections.length }));
  console.debug('[project-editor-integrity]', {
    source,
    projectId: state.projectId,
    specVersion: state.specVersion,
    pageCount: pages.length,
    sectionCounts,
    hydrationStatus: state.hydrationStatus,
  });
}

export class ProjectEditorStore {
  private state: ProjectEditorState;

  constructor(
    projectId: string,
    initialSpec: AppSpec,
    private readonly persistence: ProjectEditorPersistence,
  ) {
    this.state = createProjectEditorState(projectId, cloneSpec(initialSpec));
  }

  getState(): ProjectEditorState {
    return this.state;
  }

  async hydrate(source = 'unknown'): Promise<ProjectEditorState> {
    this.state = { ...this.state, hydrationStatus: 'loading' };
    const loaded = await this.persistence.load(this.state.projectId);
    if (!loaded) {
      this.state = { ...this.state, hydrationStatus: 'ready' };
      debugProjectIntegrity(this.state, `${source}:empty`);
      return this.state;
    }
    this.state = {
      ...this.state,
      ...loaded,
      projectId: this.state.projectId,
      hydrationStatus: 'ready',
    };
    debugProjectIntegrity(this.state, `${source}:persisted`);
    return this.state;
  }

  async replaceSpec(spec: AppSpec, source = 'replaceSpec'): Promise<void> {
    const before = this.state;
    debugProjectIntegrity(before, `${source}:before`);
    this.state = {
      ...this.state,
      spec: cloneSpec(spec),
      specVersion: spec.version,
      lastSavedAt: nowIso(),
    };
    await this.persistence.save(this.state.projectId, this.state);
    debugProjectIntegrity(this.state, `${source}:after`);
  }

  async addSection(activePageId: string, section: AppSection, source = 'addSection'): Promise<void> {
    const nextSpec = cloneSpec(this.state.spec);
    nextSpec.structure.pages = nextSpec.structure.pages.map((page: AppPage) => (
      page.id === activePageId
        ? { ...page, sections: [...page.sections, section] }
        : page
    ));
    nextSpec.version += 1;
    nextSpec.updatedAt = nowIso();

    const before = this.state;
    debugProjectIntegrity(before, `${source}:before`);
    this.state = {
      ...this.state,
      spec: nextSpec,
      specVersion: nextSpec.version,
      activePageId,
      selectedSectionId: section.id,
      lastSavedAt: nowIso(),
    };
    await this.persistence.save(this.state.projectId, this.state);
    debugProjectIntegrity(this.state, `${source}:after`);
  }

  async switchPage(pageId: string, source = 'switchPage'): Promise<void> {
    this.state = {
      ...this.state,
      activePageId: pageId,
      selectedSectionId: null,
      specVersion: this.state.specVersion + 1,
      lastSavedAt: nowIso(),
    };
    await this.persistence.save(this.state.projectId, this.state);
    debugProjectIntegrity(this.state, `${source}:after`);
  }

  async setPlanChat(messages: Message[], source = 'setPlanChat'): Promise<void> {
    this.state = {
      ...this.state,
      planChat: [...messages],
      lastSavedAt: nowIso(),
    };
    await this.persistence.save(this.state.projectId, this.state);
    debugProjectIntegrity(this.state, `${source}:after`);
  }
}

export function createInMemoryPersistence(seed?: Record<string, Partial<ProjectEditorState>>): ProjectEditorPersistence {
  const storage = new Map<string, Partial<ProjectEditorState>>(Object.entries(seed ?? {}));
  return {
    async load(projectId) {
      return storage.get(projectId) ?? null;
    },
    async save(projectId, state) {
      storage.set(projectId, JSON.parse(JSON.stringify(state)) as ProjectEditorState);
    },
  };
}
