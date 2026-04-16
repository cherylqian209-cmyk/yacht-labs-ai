import type { AppSpec, BuildRecord, DeploymentRecord } from './appSpec';

export interface ProjectBuildState {
  status: BuildRecord['status'];
  id: string;
}

export interface ProjectDeploymentState {
  status: DeploymentRecord['status'];
  url: string;
}

export interface ProjectModel {
  spec: AppSpec | null;
  readiness: number;
  build: ProjectBuildState | null;
  deployment: ProjectDeploymentState | null;
}

const readinessChecks = (spec: AppSpec) => [
  spec.readiness.hasPages,
  spec.readiness.hasNavigation,
  spec.readiness.hasPrimaryFlow,
  spec.readiness.hasCoreContent,
  spec.readiness.hasRequiredDataModel,
  spec.readiness.hasAuthConfigured,
  spec.readiness.hasIntegrationConfig,
];

export function computeProjectReadiness(spec: AppSpec | null): number {
  if (!spec) return 0;
  const checks = readinessChecks(spec);
  const passed = checks.filter(Boolean).length;
  const score = Math.round((passed / checks.length) * 100);
  return Math.max(score, 1);
}

export function createProjectModel(
  spec: AppSpec | null,
  latestBuild: BuildRecord | null,
  latestDeployment: DeploymentRecord | null,
): ProjectModel {
  return {
    spec,
    readiness: computeProjectReadiness(spec),
    build: latestBuild ? { status: latestBuild.status, id: latestBuild.id } : null,
    deployment: latestDeployment
      ? { status: latestDeployment.status, url: latestDeployment.yachtLabsUrl }
      : null,
  };
}

/** Enforce strict invariants so screens cannot drift into contradictory states. */
export function assertProjectInvariants(project: ProjectModel): void {
  if (project.spec === null && project.readiness !== 0) {
    throw new Error('Invariant failed: spec === null requires readiness = 0.');
  }

  if (project.spec !== null && project.readiness <= 0) {
    throw new Error('Invariant failed: spec !== null requires readiness > 0.');
  }

  if (project.deployment !== null && (!project.build || project.build.status !== 'succeeded')) {
    throw new Error('Invariant failed: deployment requires a successful build.');
  }
}

export function canBuild(project: ProjectModel): boolean {
  return project.spec !== null;
}

export function canDeploy(project: ProjectModel): boolean {
  return project.build?.status === 'succeeded';
}

/**
 * Default persisted project pipeline state used when creating a project document.
 * Keep this shape stable for existing callers in Home/Studio/Marketplace.
 */
export function getDefaultPipelineProjectState() {
  return {
    spec: { status: 'empty' as const },
    build: { status: 'idle' as const, lastSuccessfulBuildId: null as string | null },
    deploy: { status: 'idle' as const },
  };
}
