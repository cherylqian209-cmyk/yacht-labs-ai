/**
 * AppStateContext — canonical shared state for one project.
 *
 * Exposes a single project model that all screens consume:
 * { spec, readiness, build, deployment }
 */

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useMemo,
} from 'react';
import {
  db,
  doc,
  onSnapshot,
  setDoc,
  collection,
  query,
  orderBy,
  limit,
} from '../firebase';
import type { AppSpec, BuildRecord, DeploymentRecord } from '../lib/appSpec';
import {
  SPEC_DOC_PATH,
  BUILDS_COLLECTION,
  DEPLOYMENTS_COLLECTION,
  deriveProjectStatus,
  type ProjectStatus,
} from '../lib/appSpec';
import type { SpecPatch } from '../lib/specPatch';
import { applyPatch } from '../lib/specPatch';
import {
  assertProjectInvariants,
  canBuild,
  canDeploy,
  createProjectModel,
  type ProjectModel,
} from '../lib/projectState';

// ---------------------------------------------------------------------------
// Context shape
// ---------------------------------------------------------------------------
export interface AppStateContextValue {
  /** Single canonical project model that all modules read. */
  project: ProjectModel;
  /** Convenience alias to project.spec */
  spec: AppSpec | null;
  /** Most recent build record (full payload). */
  latestBuild: BuildRecord | null;
  /** Most recent deployment record (full payload). */
  latestDeployment: DeploymentRecord | null;
  /** Derived project status from real state. */
  projectStatus: ProjectStatus;
  /** Capability flags derived from canonical state. */
  canBuild: boolean;
  canDeploy: boolean;
  /** True while the first Firestore snapshot is in flight. */
  loading: boolean;
  /** Firestore error message, if any. */
  error: string | null;
  /** True while a mutation write is in flight. */
  saving: boolean;

  patchSpec: (
    patch: SpecPatch,
    source: AppSpec['source']['lastModifiedBy'],
  ) => Promise<void>;

  patchSpecBatch: (
    patches: SpecPatch[],
    source: AppSpec['source']['lastModifiedBy'],
  ) => Promise<void>;

  saveBuild: (build: BuildRecord) => Promise<void>;

  saveDeployment: (deployment: DeploymentRecord) => Promise<void>;
}

const EMPTY_PROJECT: ProjectModel = {
  spec: null,
  readiness: 0,
  build: null,
  deployment: null,
};

const AppStateContext = createContext<AppStateContextValue>({
  project: EMPTY_PROJECT,
  spec: null,
  latestBuild: null,
  latestDeployment: null,
  projectStatus: 'draft',
  canBuild: false,
  canDeploy: false,
  loading: false,
  error: null,
  saving: false,
  patchSpec: async () => {},
  patchSpecBatch: async () => {},
  saveBuild: async () => {},
  saveDeployment: async () => {},
});

interface AppStateProviderProps {
  projectId: string;
  projectName?: string;
  children: React.ReactNode;
}

export function AppStateProvider({ projectId, children }: AppStateProviderProps) {
  const [spec, setSpec] = useState<AppSpec | null>(null);
  const [latestBuild, setLatestBuild] = useState<BuildRecord | null>(null);
  const [latestDeployment, setLatestDeployment] = useState<DeploymentRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!projectId) {
      setSpec(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    const specRef = doc(db, SPEC_DOC_PATH(projectId));

    const unsub = onSnapshot(
      specRef,
      (snap) => {
        setSpec(snap.exists() ? (snap.data() as AppSpec) : null);
        setLoading(false);
      },
      (err) => {
        console.error('[AppStateContext] spec snapshot error:', err);
        setError(err.message);
        setLoading(false);
      },
    );

    return () => unsub();
  }, [projectId]);

  useEffect(() => {
    if (!projectId) return;
    const q = query(
      collection(db, BUILDS_COLLECTION(projectId)),
      orderBy('createdAt', 'desc'),
      limit(1),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const docs = snap.docs;
        setLatestBuild(docs.length > 0 ? (docs[0].data() as BuildRecord) : null);
      },
      (err) => console.error('[AppStateContext] builds snapshot error:', err),
    );
    return () => unsub();
  }, [projectId]);

  useEffect(() => {
    if (!projectId) return;
    const q = query(
      collection(db, DEPLOYMENTS_COLLECTION(projectId)),
      orderBy('createdAt', 'desc'),
      limit(1),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const docs = snap.docs;
        setLatestDeployment(
          docs.length > 0 ? (docs[0].data() as DeploymentRecord) : null,
        );
      },
      (err) =>
        console.error('[AppStateContext] deployments snapshot error:', err),
    );
    return () => unsub();
  }, [projectId]);

  const project = useMemo(
    () => createProjectModel(spec, latestBuild, latestDeployment),
    [spec, latestBuild, latestDeployment],
  );

  useEffect(() => {
    try {
      assertProjectInvariants(project);
      setError((prev) => (prev?.startsWith('Invariant failed') ? null : prev));
    } catch (err: any) {
      console.error('[AppStateContext] invariant violation:', err);
      setError(err.message ?? 'Invariant failed');
    }
  }, [project]);

  const projectStatus = useMemo(
    () => deriveProjectStatus(spec, latestBuild, latestDeployment),
    [spec, latestBuild, latestDeployment],
  );

  const patchSpec = useCallback(
    async (
      patch: SpecPatch,
      source: AppSpec['source']['lastModifiedBy'],
    ) => {
      if (!spec || !projectId) {
        throw new Error('Cannot patch spec: no spec exists for this project yet.');
      }

      const next = applyPatch(spec, patch, source);
      const nextProject = createProjectModel(next, latestBuild, latestDeployment);
      assertProjectInvariants(nextProject);

      setSaving(true);
      try {
        await setDoc(doc(db, SPEC_DOC_PATH(projectId)), next, { merge: false });
      } finally {
        setSaving(false);
      }
    },
    [spec, projectId, latestBuild, latestDeployment],
  );

  const patchSpecBatch = useCallback(
    async (
      patches: SpecPatch[],
      source: AppSpec['source']['lastModifiedBy'],
    ) => {
      if (!spec || !projectId) {
        throw new Error('Cannot patch spec: no spec exists for this project yet.');
      }
      if (patches.length === 0) return;

      const next = patches.reduce(
        (s, p) => applyPatch(s, p, source),
        spec,
      );
      const nextProject = createProjectModel(next, latestBuild, latestDeployment);
      assertProjectInvariants(nextProject);

      setSaving(true);
      try {
        await setDoc(doc(db, SPEC_DOC_PATH(projectId)), next, { merge: false });
      } finally {
        setSaving(false);
      }
    },
    [spec, projectId, latestBuild, latestDeployment],
  );

  const saveBuild = useCallback(
    async (build: BuildRecord) => {
      if (!projectId) return;
      const nextProject = createProjectModel(spec, build, latestDeployment);
      assertProjectInvariants(nextProject);
      await setDoc(doc(db, `projects/${projectId}/builds/${build.id}`), build);
    },
    [projectId, spec, latestDeployment],
  );

  const saveDeployment = useCallback(
    async (deployment: DeploymentRecord) => {
      if (!projectId) return;
      const nextProject = createProjectModel(spec, latestBuild, deployment);
      assertProjectInvariants(nextProject);
      await setDoc(
        doc(db, `projects/${projectId}/deployments/${deployment.id}`),
        deployment,
      );
    },
    [projectId, spec, latestBuild],
  );

  return (
    <AppStateContext.Provider
      value={{
        project,
        spec,
        latestBuild,
        latestDeployment,
        projectStatus,
        canBuild: canBuild(project),
        canDeploy: canDeploy(project),
        loading,
        error,
        saving,
        patchSpec,
        patchSpecBatch,
        saveBuild,
        saveDeployment,
      }}
    >
      {children}
    </AppStateContext.Provider>
  );
}

export function useAppState() {
  return useContext(AppStateContext);
}
