/**
 * AppStateContext — canonical shared state for one project.
 *
 * Provides: canonical project pipeline state (from projects/{id}), latest BuildRecord,
 * latest DeploymentRecord, and mutation helpers.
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
  auth,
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
  BUILDS_COLLECTION,
  DEPLOYMENTS_COLLECTION,
  deriveProjectStatus,
  type ProjectStatus,
} from '../lib/appSpec';
import type { SpecPatch } from '../lib/specPatch';
import { applyPatch } from '../lib/specPatch';
import {
  BUILD_READINESS_THRESHOLD,
  deriveSpecStatus,
  getDefaultPipelineProjectState,
  scoreReadiness,
  toProjectBuildStatus,
  toProjectDeployStatus,
  type PipelineProjectState,
} from '../lib/projectState';

export interface AppStateContextValue {
  spec: AppSpec | null;
  latestBuild: BuildRecord | null;
  latestDeployment: DeploymentRecord | null;
  projectStatus: ProjectStatus;
  project: PipelineProjectState;
  projectName: string;
  canOpenPlayground: boolean;
  canBuild: boolean;
  canDeploy: boolean;
  loading: boolean;
  error: string | null;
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

  /** Write a new BuildRecord. Called by Build module when a build completes. */
  saveBuild: (build: BuildRecord) => Promise<void>;
  saveDeployment: (deployment: DeploymentRecord) => Promise<void>;
}

const AppStateContext = createContext<AppStateContextValue>({
  spec: null,
  latestBuild: null,
  latestDeployment: null,
  projectStatus: 'draft',
  project: getDefaultPipelineProjectState(),
  projectName: 'Untitled',
  canOpenPlayground: false,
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

export function AppStateProvider({
  projectId,
  projectName: projectNameProp,
  children,
}: AppStateProviderProps) {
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
      projectRef,
      async (snap) => {
        if (snap.exists()) {
          const data = snap.data() as any;
          const defaults = getDefaultPipelineProjectState();
          const merged: PipelineProjectState = {
            spec: {
              ...defaults.spec,
              ...(data.spec ?? {}),
            },
            build: {
              ...defaults.build,
              ...(data.build ?? {}),
            },
            deploy: {
              ...defaults.deploy,
              ...(data.deploy ?? {}),
            },
          };

          setProject(merged);
          setSpec(merged.spec.appSpec ?? null);
          setProjectName(data.name ?? projectNameProp ?? 'Untitled');

          const missingPipeline = !data.spec || !data.build || !data.deploy;
          if (missingPipeline) {
            await updateDoc(projectRef, {
              spec: merged.spec,
              build: merged.build,
              deploy: merged.deploy,
              updatedAt: serverTimestamp(),
            });
          }
        } else {
          setSpec(null);
          setProject(getDefaultPipelineProjectState());
          setProjectName(projectNameProp ?? 'Untitled');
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
  }, [projectId, projectNameProp]);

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

  const projectStatus = useMemo(
    () => deriveProjectStatus(spec, latestBuild, latestDeployment),
    [spec, latestBuild, latestDeployment],
  );

  const canOpenPlayground = Boolean(project.spec.appSpec);
  const canBuild = Boolean(project.spec.appSpec) && project.spec.readinessScore >= BUILD_READINESS_THRESHOLD;
  const canDeploy = Boolean(project.build.lastSuccessfulBuildId);

  const patchSpec = useCallback(
    async (
      patch: SpecPatch,
      source: AppSpec['source']['lastModifiedBy'],
    ) => {
      if (!projectId) return;
      setSaving(true);
      try {
        const baseSpec = spec ?? ({
          id: `spec_${projectId}`,
          ...blankAppSpec(projectId, projectName),
        } as AppSpec);
        const next = applyPatch(baseSpec, patch, source);
        await updateDoc(doc(db, 'projects', projectId), {
          spec: {
            status: deriveSpecStatus(next),
            readinessScore: scoreReadiness(next),
            appSpec: next,
          },
          updatedAt: serverTimestamp(),
        });
      } finally {
        setSaving(false);
      }
    },
    [projectId, projectName, spec],
  );

  const patchSpecBatch = useCallback(
    async (
      patches: SpecPatch[],
      source: AppSpec['source']['lastModifiedBy'],
    ) => {
      if (!projectId || patches.length === 0) return;
      setSaving(true);
      try {
        const baseSpec = spec ?? ({
          id: `spec_${projectId}`,
          ...blankAppSpec(projectId, projectName),
        } as AppSpec);
        const next = patches.reduce(
          (s, p) => applyPatch(s, p, source),
          baseSpec,
        );
        await updateDoc(doc(db, 'projects', projectId), {
          spec: {
            status: deriveSpecStatus(next),
            readinessScore: scoreReadiness(next),
            appSpec: next,
          },
          updatedAt: serverTimestamp(),
        });
      } finally {
        setSaving(false);
      }
    },
    [projectId, projectName, spec],
  );

  const updateProjectSpecFromPlanTurn = useCallback(
    async ({ patches }: { patches: SpecPatch[] }) => {
      if (!projectId || patches.length === 0) {
        return { updatedSpec: spec, appliedPatchCount: 0 };
      }

      setSaving(true);
      try {
        const specRef = doc(db, SPEC_DOC_PATH(projectId));
        const currentSnap = await getDoc(specRef);
        const currentSpec = currentSnap.exists()
          ? (currentSnap.data() as AppSpec)
          : ({
              id: `spec_${projectId}`,
              ...blankAppSpec(projectId, projectName ?? 'Untitled'),
              ownerId: auth.currentUser?.uid ?? '',
            } as AppSpec);

        const updatedSpec = patches.reduce(
          (draft, patch) => applyPatch(draft, patch, 'plan'),
          currentSpec,
        );
        await setDoc(specRef, updatedSpec, { merge: false });
        setSpec(updatedSpec);
        return { updatedSpec, appliedPatchCount: patches.length };
      } finally {
        setSaving(false);
      }
    },
    [projectId, projectName, spec],
  );

  const saveBuild = useCallback(
    async (build: BuildRecord) => {
      if (!projectId) return;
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
    [project.build.lastSuccessfulBuildId, projectId],
  );

  const saveDeployment = useCallback(
    async (deployment: DeploymentRecord) => {
      if (!projectId) return;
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
    [projectId],
  );

  return (
    <AppStateContext.Provider
      value={{
        spec,
        latestBuild,
        latestDeployment,
        projectStatus,
        project,
        projectName,
        canOpenPlayground,
        canBuild,
        canDeploy,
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
