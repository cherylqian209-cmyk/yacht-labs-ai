/**
 * AppStateContext — canonical shared state for one project.
 *
 * Provides: AppSpec, latest BuildRecord, latest DeploymentRecord, and
 * mutation helpers that go through the patch system.
 *
 * Mount this once per project route. Every module (Plan, Playground,
 * Build, Deploy) reads from this context — nothing invents local state.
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
} from '../firebase';
import type { AppSpec, BuildRecord, DeploymentRecord } from '../lib/appSpec';
import {
  blankAppSpec,
  SPEC_DOC_PATH,
  BUILDS_COLLECTION,
  DEPLOYMENTS_COLLECTION,
  deriveProjectStatus,
  type ProjectStatus,
} from '../lib/appSpec';
import type { SpecPatch } from '../lib/specPatch';
import { applyPatch } from '../lib/specPatch';

// ---------------------------------------------------------------------------
// Context shape
// ---------------------------------------------------------------------------
export interface AppStateContextValue {
  /** Current AppSpec for this project. Null while loading or if spec doesn't exist yet. */
  spec: AppSpec | null;
  /** Most recent build record. */
  latestBuild: BuildRecord | null;
  /** Most recent deployment record. */
  latestDeployment: DeploymentRecord | null;
  /** Derived project status from real state. Never invented. */
  projectStatus: ProjectStatus;
  /** True while the first Firestore snapshot is in flight. */
  loading: boolean;
  /** Firestore error message, if any. */
  error: string | null;
  /** True while a patch write is in flight. */
  saving: boolean;

  /**
   * Apply a single spec patch and persist to Firestore.
   * source identifies which module applied the patch.
   */
  patchSpec: (
    patch: SpecPatch,
    source: AppSpec['source']['lastModifiedBy'],
  ) => Promise<void>;

  /**
   * Apply multiple patches atomically and persist.
   */
  patchSpecBatch: (
    patches: SpecPatch[],
    source: AppSpec['source']['lastModifiedBy'],
  ) => Promise<void>;
  updateProjectSpecFromPlanTurn: (
    planTurnInput: { patches: SpecPatch[] },
  ) => Promise<{ updatedSpec: AppSpec | null; appliedPatchCount: number }>;

  /** Write a new BuildRecord. Called by Build module when a build completes. */
  saveBuild: (build: BuildRecord) => Promise<void>;

  /** Write a new DeploymentRecord. Called by Deploy module. */
  saveDeployment: (deployment: DeploymentRecord) => Promise<void>;
}

const AppStateContext = createContext<AppStateContextValue>({
  spec: null,
  latestBuild: null,
  latestDeployment: null,
  projectStatus: 'draft',
  loading: false,
  error: null,
  saving: false,
  patchSpec: async () => {},
  patchSpecBatch: async () => {},
  updateProjectSpecFromPlanTurn: async () => ({ updatedSpec: null, appliedPatchCount: 0 }),
  saveBuild: async () => {},
  saveDeployment: async () => {},
});

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------
interface AppStateProviderProps {
  projectId: string;
  projectName?: string;
  children: React.ReactNode;
}

export function AppStateProvider({
  projectId,
  projectName,
  children,
}: AppStateProviderProps) {
  const [spec, setSpec] = useState<AppSpec | null>(null);
  const [latestBuild, setLatestBuild] = useState<BuildRecord | null>(null);
  const [latestDeployment, setLatestDeployment] = useState<DeploymentRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // ---------------------------------------------------------------------------
  // Subscribe to spec
  // ---------------------------------------------------------------------------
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
        if (snap.exists()) {
          setSpec(snap.data() as AppSpec);
        } else {
          // First time seeing this project — seed a blank spec
          const uid = auth.currentUser?.uid ?? '';
          const seed = {
            id: `spec_${projectId}`,
            ...blankAppSpec(projectId, projectName ?? 'Untitled'),
            ownerId: uid,
          } as AppSpec;
          setDoc(specRef, seed).catch(() => {
            // Write failed (permissions). Set locally so UI is not stuck.
            setSpec(seed);
          });
        }
        setLoading(false);
      },
      (err) => {
        console.error('[AppStateContext] spec snapshot error:', err);
        setError(err.message);
        setLoading(false);
      },
    );

    return () => unsub();
  }, [projectId, projectName]);

  // ---------------------------------------------------------------------------
  // Subscribe to latest build
  // ---------------------------------------------------------------------------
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

  // ---------------------------------------------------------------------------
  // Subscribe to latest deployment
  // ---------------------------------------------------------------------------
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

  // ---------------------------------------------------------------------------
  // Derived status — never invented
  // ---------------------------------------------------------------------------
  const projectStatus = useMemo(
    () => deriveProjectStatus(spec, latestBuild, latestDeployment),
    [spec, latestBuild, latestDeployment],
  );

  // ---------------------------------------------------------------------------
  // Mutation helpers
  // ---------------------------------------------------------------------------
  const patchSpec = useCallback(
    async (
      patch: SpecPatch,
      source: AppSpec['source']['lastModifiedBy'],
    ) => {
      if (!spec || !projectId) return;
      setSaving(true);
      try {
        const next = applyPatch(spec, patch, source);
        await setDoc(doc(db, SPEC_DOC_PATH(projectId)), next, { merge: false });
      } finally {
        setSaving(false);
      }
    },
    [spec, projectId],
  );

  const patchSpecBatch = useCallback(
    async (
      patches: SpecPatch[],
      source: AppSpec['source']['lastModifiedBy'],
    ) => {
      if (!spec || !projectId || patches.length === 0) return;
      setSaving(true);
      try {
        const next = patches.reduce(
          (s, p) => applyPatch(s, p, source),
          spec,
        );
        await setDoc(doc(db, SPEC_DOC_PATH(projectId)), next, { merge: false });
      } finally {
        setSaving(false);
      }
    },
    [spec, projectId],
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
    },
    [projectId],
  );

  const saveDeployment = useCallback(
    async (deployment: DeploymentRecord) => {
      if (!projectId) return;
      await setDoc(
        doc(db, `projects/${projectId}/deployments/${deployment.id}`),
        deployment,
      );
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

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------
export function useAppState() {
  return useContext(AppStateContext);
}
