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
  VERSIONS_COLLECTION,
  VERSION_DOC_PATH,
  deriveProjectStatus,
  type ProjectStatus,
  type ProjectVersion,
  type ProjectVersionSource,
  type ProjectVersionDiffSummary,
} from '../lib/appSpec';
import type { SpecPatch } from '../lib/specPatch';
import { applyPatch } from '../lib/specPatch';
import { computeReadiness } from '../lib/appSpec';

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
  /** Append-only version history. */
  versions: ProjectVersion[];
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

  /** Write a new BuildRecord. Called by Build module when a build completes. */
  saveBuild: (build: BuildRecord) => Promise<void>;

  /** Write a new DeploymentRecord. Called by Deploy module. */
  saveDeployment: (deployment: DeploymentRecord) => Promise<void>;
  /** Create a new append-only ProjectVersion snapshot. */
  createVersion: (
    nextSpec: AppSpec,
    source: ProjectVersionSource,
    previousSpec?: AppSpec | null,
  ) => Promise<ProjectVersion | null>;
  /** Restore a specific prior version into a new head version. */
  restoreVersion: (versionId: string) => Promise<void>;
  /** Undo the latest successful change by restoring the previous snapshot. */
  undoLastChange: () => Promise<void>;
}

const AppStateContext = createContext<AppStateContextValue>({
  spec: null,
  latestBuild: null,
  latestDeployment: null,
  versions: [],
  projectStatus: 'draft',
  loading: false,
  error: null,
  saving: false,
  patchSpec: async () => {},
  patchSpecBatch: async () => {},
  saveBuild: async () => {},
  saveDeployment: async () => {},
  createVersion: async () => null,
  restoreVersion: async () => {},
  undoLastChange: async () => {},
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
  const [versions, setVersions] = useState<ProjectVersion[]>([]);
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
  // Subscribe to version history (append-only)
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (!projectId) return;
    const q = query(
      collection(db, VERSIONS_COLLECTION(projectId)),
      orderBy('versionNumber', 'desc'),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setVersions(snap.docs.map((entry) => entry.data() as ProjectVersion));
      },
      (err) => console.error('[AppStateContext] versions snapshot error:', err),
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
  const summarizeDiff = useCallback((previousSpec: AppSpec | null | undefined, nextSpec: AppSpec): ProjectVersionDiffSummary => {
    if (!previousSpec) {
      return {
        changedSpecPaths: ['*'],
        changedFiles: nextSpec.structure.pages.map((page) => `pages/${page.slug}.json`),
        addedRoutes: nextSpec.structure.routes.map((route) => route.path),
        removedRoutes: [],
      };
    }

    const changedSpecPaths: string[] = [];
    if (JSON.stringify(previousSpec.metadata) !== JSON.stringify(nextSpec.metadata)) changedSpecPaths.push('metadata');
    if (JSON.stringify(previousSpec.product) !== JSON.stringify(nextSpec.product)) changedSpecPaths.push('product');
    if (JSON.stringify(previousSpec.structure) !== JSON.stringify(nextSpec.structure)) changedSpecPaths.push('structure');
    if (JSON.stringify(previousSpec.design) !== JSON.stringify(nextSpec.design)) changedSpecPaths.push('design');
    if (JSON.stringify(previousSpec.data) !== JSON.stringify(nextSpec.data)) changedSpecPaths.push('data');
    if (JSON.stringify(previousSpec.behavior) !== JSON.stringify(nextSpec.behavior)) changedSpecPaths.push('behavior');
    if (JSON.stringify(previousSpec.integrations) !== JSON.stringify(nextSpec.integrations)) changedSpecPaths.push('integrations');
    if (JSON.stringify(previousSpec.build) !== JSON.stringify(nextSpec.build)) changedSpecPaths.push('build');
    if (JSON.stringify(previousSpec.deployment) !== JSON.stringify(nextSpec.deployment)) changedSpecPaths.push('deployment');
    if (JSON.stringify(previousSpec.readiness) !== JSON.stringify(nextSpec.readiness)) changedSpecPaths.push('readiness');

    const previousFiles = previousSpec.structure.pages.map((page) => `pages/${page.slug}.json`);
    const nextFiles = nextSpec.structure.pages.map((page) => `pages/${page.slug}.json`);
    const changedFiles = Array.from(new Set([...previousFiles, ...nextFiles].filter((path) => {
      const prevPage = previousSpec.structure.pages.find((page) => `pages/${page.slug}.json` === path);
      const nextPage = nextSpec.structure.pages.find((page) => `pages/${page.slug}.json` === path);
      return JSON.stringify(prevPage) !== JSON.stringify(nextPage);
    })));

    const previousRoutes = new Set(previousSpec.structure.routes.map((route) => route.path));
    const nextRoutes = new Set(nextSpec.structure.routes.map((route) => route.path));
    const addedRoutes = Array.from(nextRoutes).filter((routePath) => !previousRoutes.has(routePath));
    const removedRoutes = Array.from(previousRoutes).filter((routePath) => !nextRoutes.has(routePath));

    return {
      changedSpecPaths,
      changedFiles,
      addedRoutes,
      removedRoutes,
    };
  }, []);

  const createVersion = useCallback(
    async (
      nextSpec: AppSpec,
      source: ProjectVersionSource,
      previousSpec?: AppSpec | null,
    ): Promise<ProjectVersion | null> => {
      if (!projectId) return null;
      const prior = previousSpec ?? spec ?? null;

      const isMaterialChange = !prior || JSON.stringify({
        metadata: prior.metadata,
        product: prior.product,
        structure: prior.structure,
        design: prior.design,
        data: prior.data,
        behavior: prior.behavior,
        integrations: prior.integrations,
        build: prior.build,
        deployment: prior.deployment,
      }) !== JSON.stringify({
        metadata: nextSpec.metadata,
        product: nextSpec.product,
        structure: nextSpec.structure,
        design: nextSpec.design,
        data: nextSpec.data,
        behavior: nextSpec.behavior,
        integrations: nextSpec.integrations,
        build: nextSpec.build,
        deployment: nextSpec.deployment,
      });
      if (!isMaterialChange) return null;

      const nowIso = new Date().toISOString();
      const versionNumber = (versions[0]?.versionNumber ?? 0) + 1;
      const id = `ver_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const record: ProjectVersion = {
        id,
        projectId,
        versionNumber,
        createdAt: nowIso,
        source,
        snapshot: {
          spec: { ...nextSpec, readiness: computeReadiness(nextSpec) },
          files: nextSpec.structure.pages.map((page) => ({
            path: `pages/${page.slug}.json`,
            contentHash: `${page.id}-${page.sections.length}`,
          })),
          routeMap: nextSpec.structure.routes.map((route) => ({
            path: route.path,
            pageId: route.pageId,
            name: route.name,
          })),
          readiness: computeReadiness(nextSpec),
          build: latestBuild ?? null,
        },
        diffSummary: summarizeDiff(prior, nextSpec),
      };
      await setDoc(doc(db, VERSION_DOC_PATH(projectId, record.id)), record);
      return record;
    },
    [projectId, spec, versions, latestBuild, summarizeDiff],
  );

  const patchSpec = useCallback(
    async (
      patch: SpecPatch,
      source: AppSpec['source']['lastModifiedBy'],
    ) => {
      if (!spec || !projectId) return;
      setSaving(true);
      try {
        const next = applyPatch(spec, patch, source);
        const created = await createVersion(
          next,
          {
            userRequest: `Single patch (${patch.op})`,
            planSummary: `Applied ${patch.op} from ${source}`,
            patchType: 'patch',
          },
          spec,
        );
        if (!created) return;
        await setDoc(doc(db, SPEC_DOC_PATH(projectId)), next, { merge: false });
      } finally {
        setSaving(false);
      }
    },
    [spec, projectId, createVersion],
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
        const created = await createVersion(
          next,
          {
            userRequest: patches.map((patch) => patch.op).join(', '),
            planSummary: `${patches.length} patch${patches.length === 1 ? '' : 'es'} applied from ${source}`,
            patchType: 'patch',
          },
          spec,
        );
        if (!created) return;
        await setDoc(doc(db, SPEC_DOC_PATH(projectId)), next, { merge: false });
      } finally {
        setSaving(false);
      }
    },
    [spec, projectId, createVersion],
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

  const restoreVersion = useCallback(
    async (versionId: string) => {
      if (!projectId || !spec) return;
      const target = versions.find((entry) => entry.id === versionId);
      if (!target) throw new Error('Version not found');
      const snapshotSpec = target.snapshot?.spec;
      if (!snapshotSpec || !snapshotSpec.structure || !Array.isArray(snapshotSpec.structure.pages)) {
        throw new Error('Invalid version snapshot');
      }

      if (versions.length > 0 && versions[0].snapshot.spec.version !== spec.version) {
        await createVersion(
          spec,
          {
            userRequest: 'Preserve current state before restore',
            planSummary: `Preserved spec v${spec.version} before restoring version #${target.versionNumber}`,
            patchType: 'preserve_before_restore',
          },
          null,
        );
      }

      const restoredSpec: AppSpec = {
        ...snapshotSpec,
        version: (spec.version ?? 0) + 1,
        updatedAt: new Date().toISOString(),
        source: { ...snapshotSpec.source, lastModifiedBy: 'agent' },
        readiness: computeReadiness(snapshotSpec),
      };

      await setDoc(doc(db, SPEC_DOC_PATH(projectId)), restoredSpec, { merge: false });
      await createVersion(
        restoredSpec,
        {
          userRequest: `Restore version #${target.versionNumber}`,
          planSummary: `Restored snapshot from version #${target.versionNumber}`,
          patchType: 'restore',
        },
        spec,
      );
    },
    [projectId, spec, versions, createVersion],
  );

  const undoLastChange = useCallback(async () => {
    if (!projectId || !spec || versions.length < 2) return;
    const previousVersion = versions[1];
    const undoSpec: AppSpec = {
      ...previousVersion.snapshot.spec,
      version: (spec.version ?? 0) + 1,
      updatedAt: new Date().toISOString(),
      source: { ...previousVersion.snapshot.spec.source, lastModifiedBy: 'agent' },
      readiness: computeReadiness(previousVersion.snapshot.spec),
    };

    await setDoc(doc(db, SPEC_DOC_PATH(projectId)), undoSpec, { merge: false });
    await createVersion(
      undoSpec,
      {
        userRequest: 'Undo last change',
        planSummary: `Restored previous snapshot from version #${previousVersion.versionNumber}`,
        patchType: 'undo',
      },
      spec,
    );
  }, [projectId, spec, versions, createVersion]);

  return (
    <AppStateContext.Provider
      value={{
        spec,
        latestBuild,
        latestDeployment,
        versions,
        projectStatus,
        loading,
        error,
        saving,
        patchSpec,
        patchSpecBatch,
        saveBuild,
        saveDeployment,
        createVersion,
        restoreVersion,
        undoLastChange,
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
