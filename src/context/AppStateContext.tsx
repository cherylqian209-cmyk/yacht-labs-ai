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
  getDoc,
  collection,
  query,
  orderBy,
  limit,
  serverTimestamp,
} from '../firebase';
import type { AppSpec, BuildRecord, DeploymentRecord } from '../lib/appSpec';
import {
  blankAppSpec,
  normalizeAppSpec,
  SPEC_DOC_PATH,
  BUILDS_COLLECTION,
  DEPLOYMENTS_COLLECTION,
  deriveProjectStatus,
  normalizeSpec,
  validateSpec,
  computeReadiness,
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
  updateProjectSpecFromPlanTurn: (
    planTurnInput: { patches: SpecPatch[] },
  ) => Promise<{ updatedSpec: AppSpec | null; appliedPatchCount: number }>;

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
  updateProjectSpecFromPlanTurn: async () => ({ updatedSpec: null, appliedPatchCount: 0 }),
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
  const [project, setProject] = useState<PipelineProjectState>(getDefaultPipelineProjectState());
  const [projectName, setProjectName] = useState(projectNameProp ?? 'Untitled');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!projectId) {
      setSpec(null);
      setProject(getDefaultPipelineProjectState());
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    const projectRef = doc(db, 'projects', projectId);

    const unsub = onSnapshot(
      specRef,
      (snap) => {
        if (snap.exists()) {
          setSpec(normalizeAppSpec(snap.data() as AppSpec));
        } else {
          // First time seeing this project — seed a blank spec
          const uid = auth.currentUser?.uid ?? '';
          const seed = normalizeAppSpec({
            id: `spec_${projectId}`,
            ...blankAppSpec(projectId, projectName ?? 'Untitled'),
            ownerId: uid,
          } as AppSpec);
          setDoc(specRef, seed).catch(() => {
            // Write failed (permissions). Set locally so UI is not stuck.
            setSpec(seed);
          });
        }
        setLoading(false);
      },
      (err) => {
        console.error('[AppStateContext] project snapshot error:', err);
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
        // Pipeline: merge → normalize → validate → computeReadiness → persist
        const merged = applyPatch(spec, patch, source);
        const normalized = normalizeSpec(merged);
        const validation = validateSpec(normalized);
        if (!validation.valid) {
          throw new Error(
            `Spec update rejected: ${validation.errors.map(error => error.message).join(' | ')}`,
          );
        }
        const next = { ...normalized, readiness: computeReadiness(normalized) };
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
        // Pipeline: merge → normalize → validate → computeReadiness → persist
        const merged = patches.reduce(
          (s, p) => applyPatch(s, p, source),
          spec,
        );
        const normalized = normalizeSpec(merged);
        const validation = validateSpec(normalized);
        if (!validation.valid) {
          throw new Error(
            `Spec update rejected: ${validation.errors.map(error => error.message).join(' | ')}`,
          );
        }
        const next = { ...normalized, readiness: computeReadiness(normalized) };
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
      await updateDoc(doc(db, 'projects', projectId), {
        build: {
          status: toProjectBuildStatus(build.status),
          lastSuccessfulBuildId:
            build.status === 'succeeded' ? build.id : project.build.lastSuccessfulBuildId,
        },
        updatedAt: serverTimestamp(),
      });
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
      await updateDoc(doc(db, 'projects', projectId), {
        deploy: {
          status: toProjectDeployStatus(deployment.status),
        },
        updatedAt: serverTimestamp(),
      });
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
        updateProjectSpecFromPlanTurn,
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
