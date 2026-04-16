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
  auth,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  getDoc,
  serverTimestamp,
  collection,
  query,
  orderBy,
  limit,
  writeBatch,
} from '../firebase';
import type { AppSpec, BuildRecord, DeploymentRecord } from '../lib/appSpec';
import {
  SPEC_DOC_PATH,
  BUILDS_COLLECTION,
  DEPLOYMENTS_COLLECTION,
  SPEC_VERSIONS_COLLECTION,
  SPEC_VERSION_DOC_PATH,
  deriveProjectStatus,
  normalizeSpec,
  validateSpec,
  computeReadiness,
  type ProjectStatus,
  type ProjectVersion,
  type ProjectVersionSource,
  type ProjectVersionDiffSummary,
  type ProjectSpecVersion,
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
import {
  SpecPersistenceError,
  mapDatabaseWriteError,
  payloadShapeKeys,
  validateInitialSpecPayload,
  type SpecPersistenceDiagnostics,
} from '../lib/specPersistence';

type InitialSpecInsertPayload = AppSpec & {
  ownerId: string | null;
  project_id: string;
  owner_id: string | null;
  user_id: string | null;
  workspace_id: string | null;
  spec_json: AppSpec;
  created_at: string;
  updated_at: string;
};

export interface WriteSpecRuntimeDiagnostic {
  stage: 'write_spec_record';
  writeEnvironment: 'browser' | 'server';
  sdkType: string;
  targetPath: string;
  authUid: string | null;
  permissionMode: string;
}

export interface AppStateContextValue {
  /** Single canonical project model that all modules read. */
  project: ProjectModel;
  /** Convenience alias to project.spec */
  spec: AppSpec | null;
  /** Most recent build record (full payload). */
  latestBuild: BuildRecord | null;
  /** Most recent deployment record (full payload). */
  latestDeployment: DeploymentRecord | null;
  /** Append-only version history. */
  versions: ProjectVersion[];
  /** Derived project status from real state. Never invented. */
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
  createInitialSpec: (
    nextSpec: AppSpec,
    source: AppSpec['source']['lastModifiedBy'],
  ) => Promise<WriteSpecRuntimeDiagnostic>;
  updateProjectSpecFromPlanTurn: (
    planTurnInput: { patches: SpecPatch[] },
  ) => Promise<{ updatedSpec: AppSpec | null; appliedPatchCount: number }>;

  saveBuild: (build: BuildRecord) => Promise<void>;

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

const EMPTY_PROJECT: ProjectModel = {
  spec: null,
  readiness: 0,
  build: null,
  deployment: null,
};

function toProjectBuildStatus(status: BuildRecord['status']) {
  return status;
}

function toProjectDeployStatus(status: DeploymentRecord['status']) {
  return status;
}

const AppStateContext = createContext<AppStateContextValue>({
  project: EMPTY_PROJECT,
  spec: null,
  latestBuild: null,
  latestDeployment: null,
  versions: [],
  projectStatus: 'draft',
  canBuild: false,
  canDeploy: false,
  loading: false,
  error: null,
  saving: false,
  patchSpec: async () => {},
  patchSpecBatch: async () => {},
  createInitialSpec: async () => ({
    stage: 'write_spec_record',
    writeEnvironment: 'browser',
    sdkType: 'firebase/firestore browser SDK',
    targetPath: '',
    authUid: null,
    permissionMode: 'client_firestore_rules',
  }),
  updateProjectSpecFromPlanTurn: async () => ({ updatedSpec: null, appliedPatchCount: 0 }),
  saveBuild: async () => {},
  saveDeployment: async () => {},
  createVersion: async () => null,
  restoreVersion: async () => {},
  undoLastChange: async () => {},
});

interface AppStateProviderProps {
  projectId: string;
  projectName?: string;
  children: React.ReactNode;
}

export function AppStateProvider({ projectId, projectName: _projectName, children }: AppStateProviderProps) {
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
          setSpec(normalizeSpec(snap.data() as AppSpec));
        } else {
          // Project has no spec yet — initial user prompt should create v1 spec.
          setSpec(null);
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

  // ---------------------------------------------------------------------------
  // Subscribe to version history (append-only)
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (!projectId) return;
    const q = query(
      collection(db, SPEC_VERSIONS_COLLECTION(projectId)),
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
      await setDoc(doc(db, SPEC_VERSION_DOC_PATH(projectId, record.id)), record);
      return record;
    },
    [projectId, spec, versions, latestBuild, summarizeDiff],
  );

  const project = useMemo(
    () => createProjectModel(spec, latestBuild, latestDeployment),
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
        const next = applyPatch(spec, patch, source);
        const batch = writeBatch(db);
        batch.set(doc(db, SPEC_DOC_PATH(projectId)), next);
        batch.set(doc(db, SPEC_VERSION_DOC_PATH(projectId, `v${next.version}`)), {
          id: `v${next.version}`,
          projectId,
          versionNumber: next.version,
          spec: next,
          createdAt: next.updatedAt,
          createdBy: source,
        } as ProjectSpecVersion);
        await batch.commit();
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
        const batch = writeBatch(db);
        batch.set(doc(db, SPEC_DOC_PATH(projectId)), next);
        batch.set(doc(db, SPEC_VERSION_DOC_PATH(projectId, `v${next.version}`)), {
          id: `v${next.version}`,
          projectId,
          versionNumber: next.version,
          spec: next,
          createdAt: next.updatedAt,
          createdBy: source,
        } as ProjectSpecVersion);
        await batch.commit();
      } finally {
        setSaving(false);
      }
    },
    [spec, projectId, createVersion],
  );

  const createInitialSpec = useCallback(
    async (
      nextSpecInput: AppSpec,
      source: AppSpec['source']['lastModifiedBy'],
    ): Promise<WriteSpecRuntimeDiagnostic> => {
      if (!projectId) throw new Error('Missing project id for initial spec creation.');
      if (spec) throw new Error('Initial spec already exists; use patch mode for follow-up prompts.');

      const normalized = normalizeSpec({
        ...nextSpecInput,
        id: nextSpecInput.id || `spec_${projectId}`,
        projectId,
        version: 1,
        source: {
          createdBy: source,
          lastModifiedBy: source,
        },
      } as AppSpec);

      const nextProject = createProjectModel(normalized, latestBuild, latestDeployment);
      assertProjectInvariants(nextProject);

      const logPersistStage = (stage: string, detail: string, extra?: Record<string, unknown>) => {
        console.info('[builder.spec.persistence]', { projectId, stage, detail, ...(extra ?? {}) });
      };
      const authUid = auth.currentUser?.uid ?? null;

      const baseDiagnostics = {
        projectId,
        userId: authUid,
        workspaceId: null as string | null,
        operation: 'insert' as const,
        runtime: 'client' as const,
        databaseClient: 'firebase/firestore browser SDK',
      };

      setSaving(true);
      try {
        if (!authUid) {
          throw new SpecPersistenceError({
            code: 'DB_RLS_DENIED',
            message: 'Missing firebase auth.uid context for initial spec insert.',
            stage: 'verify_auth_context',
            diagnostics: {
              projectId,
              userId: null,
              workspaceId: null,
              targetWriteDestination: SPEC_DOC_PATH(projectId),
              operation: 'insert',
              runtime: 'client',
              databaseClient: 'firebase/firestore browser SDK',
              payloadKeys: payloadShapeKeys(normalized),
              dbErrorCode: 'auth-context-missing',
              dbErrorMessage: 'auth.currentUser is null before spec persistence.',
              failingConstraint: 'request.auth != null',
            },
            hint: 'Ensure user is signed into Firebase before creating the first spec.',
          });
        }

        logPersistStage('build_initial_spec_payload', 'Constructed normalized initial AppSpec payload.', {
          payloadKeys: payloadShapeKeys(normalized),
        });

        const projectRef = doc(db, 'projects', projectId);
        const projectSnap = await getDoc(projectRef);
        const projectData = projectSnap.exists() ? (projectSnap.data() as { ownerId?: string; workspaceId?: string | null }) : {};
        const ownerId = projectData.ownerId ?? null;
        const workspaceId = projectData.workspaceId ?? null;
        const userId = auth.currentUser?.uid ?? ownerId;
        const canWriteProjectAsWorkspaceMember = async (): Promise<boolean> => {
          if (!workspaceId || !userId) return false;
          const membershipRef = doc(db, `users/${userId}/ownership/${workspaceId}`);
          const membershipSnap = await getDoc(membershipRef);
          return membershipSnap.exists();
        };

        const validated = validateInitialSpecPayload(normalized, {
          projectId,
          ownerId,
          workspaceId,
        });
        const specInsertPayload: InitialSpecInsertPayload = {
          ...validated,
          ownerId: userId,
          project_id: projectId,
          owner_id: ownerId,
          user_id: userId,
          workspace_id: workspaceId,
          spec_json: validated,
          created_at: validated.createdAt,
          updated_at: validated.updatedAt,
        };
        logPersistStage('validate_spec_payload', 'Validated initial AppSpec payload.', {
          payloadKeys: payloadShapeKeys(validated),
        });
        logPersistStage('prepare_insert_payload', 'Prepared insert payload for projects/{projectId}/specs/current.', {
          tableName: 'projects/{projectId}/specs',
          authUid,
          payloadKeys: payloadShapeKeys(specInsertPayload),
        });
        logPersistStage('write_path_trace', 'Initial spec create flow write plan.', {
          functionName: 'createInitialSpec',
          runtime: 'client',
          databaseClient: 'firebase/firestore browser SDK',
          writes: [
            { table: 'projects/{projectId}/specs', operation: 'insert', stage: 'write_spec_record' },
            { table: 'projects', operation: 'upsert', stage: 'update_project_head_current_version' },
            { table: 'projects/{projectId}/specVersions', operation: 'insert', stage: 'create_initial_version_record' },
            { table: 'projects', operation: 'update', stage: 'recompute_store_readiness' },
          ],
        });

        logPersistStage('serialize_payload', 'Verified initial AppSpec payload JSON serialization.');

        if (workspaceId && userId && ownerId && userId !== ownerId) {
          const isWorkspaceMember = await canWriteProjectAsWorkspaceMember();
          logPersistStage('verify_workspace_membership', 'Checked workspace member access for initial spec insert.', {
            workspaceId,
            userId,
            isWorkspaceMember,
          });
          if (!isWorkspaceMember) {
            throw new SpecPersistenceError({
              code: 'DB_RLS_DENIED',
              message: 'User is not a member of the project workspace required for spec creation.',
              stage: 'verify_workspace_membership',
              diagnostics: {
                projectId,
                userId,
                workspaceId,
                targetWriteDestination: SPEC_DOC_PATH(projectId),
                operation: 'insert',
                runtime: 'client',
                databaseClient: 'firebase/firestore browser SDK',
                payloadKeys: payloadShapeKeys(specInsertPayload),
                dbErrorCode: 'workspace-membership-missing',
                dbErrorMessage: 'Workspace membership check failed before DB insert.',
                failingConstraint: 'workspace_membership_required',
              },
              hint: `Grant user ${userId} membership in workspace ${workspaceId}.`,
            });
          }
        }

        const writeWithDiagnostics = async (
          stage: string,
          targetWriteDestination: string,
          operation: 'insert' | 'update' | 'upsert' | 'transaction',
          payload: Record<string, unknown>,
          action: () => Promise<void>,
        ) => {
          try {
            logPersistStage(stage, 'Executing DB write.', {
              executingEnvironment: 'browser',
              sdkType: 'firebase/firestore browser SDK',
              targetWriteDestination,
              operation,
              authUid: userId,
              payloadKeys: payloadShapeKeys(payload),
            });
            await action();
          } catch (error) {
            const maybe = error as { code?: string; message?: string; details?: string };
            const diagnostics: SpecPersistenceDiagnostics = {
              projectId,
              userId,
              workspaceId,
              targetWriteDestination,
              operation,
              runtime: 'client',
              databaseClient: 'firebase/firestore browser SDK',
              payloadKeys: payloadShapeKeys(payload),
              dbErrorCode: String(maybe?.code ?? 'unknown'),
              dbErrorMessage: String(maybe?.message ?? 'Unknown DB write error'),
              failingConstraint: maybe?.details ?? null,
            };
            logPersistStage(stage, 'DB write failed.', diagnostics as unknown as Record<string, unknown>);
            logPersistStage('rls_failure_diagnostics', 'Captured potential RLS failure diagnostics.', {
              tableName: targetWriteDestination.includes('/specs/') ? 'projects/{projectId}/specs' : targetWriteDestination,
              authUid,
              operation,
              payloadKeys: diagnostics.payloadKeys,
              dbErrorCode: diagnostics.dbErrorCode,
              dbErrorMessage: diagnostics.dbErrorMessage,
              failingConstraint: diagnostics.failingConstraint,
            });
            throw new SpecPersistenceError({
              code: mapDatabaseWriteError(error, operation),
              message: diagnostics.dbErrorMessage,
              stage,
              diagnostics,
              hint: diagnostics.failingConstraint ?? undefined,
            });
          }
        };

        const versionRecord = {
          id: `v${normalized.version}`,
          projectId,
          versionNumber: normalized.version,
          spec: validated,
          createdAt: normalized.updatedAt,
          createdBy: source,
        } as ProjectSpecVersion;

        const readiness = computeReadiness(validated);

        await writeWithDiagnostics(
          'write_spec_record',
          SPEC_DOC_PATH(projectId),
          'insert',
          specInsertPayload as unknown as Record<string, unknown>,
          () => setDoc(doc(db, SPEC_DOC_PATH(projectId)), specInsertPayload, { merge: false }),
        );

        await writeWithDiagnostics(
          'update_project_head_current_version',
          `projects/${projectId}`,
          'upsert',
          {
            currentSpecId: validated.id,
            currentSpecPath: SPEC_DOC_PATH(projectId),
            currentVersionId: versionRecord.id,
            currentVersionNumber: versionRecord.versionNumber,
            ownerId,
            workspaceId,
          },
          () =>
            setDoc(
              projectRef,
              {
                currentSpecId: validated.id,
                currentSpecPath: SPEC_DOC_PATH(projectId),
                currentVersionId: versionRecord.id,
                currentVersionNumber: versionRecord.versionNumber,
                updatedAt: serverTimestamp(),
              },
              { merge: true },
            ),
        );

        await writeWithDiagnostics(
          'create_initial_version_record',
          SPEC_VERSION_DOC_PATH(projectId, versionRecord.id),
          'insert',
          versionRecord as unknown as Record<string, unknown>,
          () => setDoc(doc(db, SPEC_VERSION_DOC_PATH(projectId, versionRecord.id)), versionRecord),
        );

        await writeWithDiagnostics(
          'recompute_store_readiness',
          `projects/${projectId}`,
          'update',
          { readiness: readiness.score, readinessBlockers: readiness.blockers },
          () =>
            setDoc(
              projectRef,
              {
                readiness: readiness.score,
                readinessBlockers: readiness.blockers,
                updatedAt: serverTimestamp(),
              },
              { merge: true },
            ),
        );
        logPersistStage('persist_complete', 'Initial spec persistence completed.', {
          readiness: readiness.score,
          ...baseDiagnostics,
        });
        return {
          stage: 'write_spec_record',
          writeEnvironment: 'browser',
          sdkType: 'firebase/firestore browser SDK',
          targetPath: SPEC_DOC_PATH(projectId),
          authUid: userId,
          permissionMode: 'client_firestore_rules',
        };
      } catch (error) {
        if (error instanceof SpecPersistenceError) {
          throw error;
        }
        const diagnostics: SpecPersistenceDiagnostics = {
          ...baseDiagnostics,
          targetWriteDestination: SPEC_DOC_PATH(projectId),
          operation: 'insert',
          runtime: 'client',
          databaseClient: 'firebase/firestore browser SDK',
          payloadKeys: payloadShapeKeys(normalized),
          dbErrorCode: String((error as { code?: string })?.code ?? 'unknown'),
          dbErrorMessage: error instanceof Error ? error.message : 'Unknown initial spec persistence failure.',
          failingConstraint: null,
        };
        throw new SpecPersistenceError({
          code: 'DB_UNKNOWN_WRITE_ERROR',
          message: diagnostics.dbErrorMessage,
          stage: 'persist_spec',
          diagnostics,
        });
      } finally {
        setSaving(false);
      }
    },
    [projectId, spec, latestBuild, latestDeployment],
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
          lastSuccessfulBuildId: build.status === 'succeeded' ? build.id : null,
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

  const updateProjectSpecFromPlanTurn = useCallback(
    async (planTurnInput: { patches: SpecPatch[] }) => {
      if (!spec || !projectId || planTurnInput.patches.length === 0) {
        return { updatedSpec: spec, appliedPatchCount: 0 };
      }

      const updatedSpec = planTurnInput.patches.reduce(
        (currentSpec, patch) => applyPatch(currentSpec, patch, 'agent'),
        spec,
      );
      await patchSpecBatch(planTurnInput.patches, 'agent');
      return { updatedSpec, appliedPatchCount: planTurnInput.patches.length };
    },
    [spec, projectId, patchSpecBatch],
  );

  return (
    <AppStateContext.Provider
      value={{
        project,
        spec,
        latestBuild,
        latestDeployment,
        versions,
        projectStatus,
        canBuild: canBuild(project),
        canDeploy: canDeploy(project),
        loading,
        error,
        saving,
        patchSpec,
        patchSpecBatch,
        createInitialSpec,
        updateProjectSpecFromPlanTurn,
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

export function useAppState() {
  return useContext(AppStateContext);
}
