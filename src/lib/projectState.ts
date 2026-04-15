import type { AppSpec, BuildRecord, DeploymentRecord } from './appSpec';

export type ProjectSpecStatus = 'empty' | 'draft' | 'ready';
export type ProjectBuildStatus = 'idle' | 'queued' | 'running' | 'failed' | 'succeeded';
export type ProjectDeployStatus = 'idle' | 'queued' | 'running' | 'failed' | 'succeeded';

export interface ProjectSpecState {
  status: ProjectSpecStatus;
  readinessScore: number;
  appSpec: AppSpec | null;
}

export interface ProjectBuildState {
  status: ProjectBuildStatus;
  lastSuccessfulBuildId: string | null;
}

export interface ProjectDeployState {
  status: ProjectDeployStatus;
}

export interface PipelineProjectState {
  spec: ProjectSpecState;
  build: ProjectBuildState;
  deploy: ProjectDeployState;
}

export const BUILD_READINESS_THRESHOLD = 80;

export function getDefaultPipelineProjectState(): PipelineProjectState {
  return {
    spec: { status: 'empty', readinessScore: 0, appSpec: null },
    build: { status: 'idle', lastSuccessfulBuildId: null },
    deploy: { status: 'idle' },
  };
}

export function scoreReadiness(spec: AppSpec): number {
  const checks = [
    spec.readiness.hasPages,
    spec.readiness.hasNavigation,
    spec.readiness.hasPrimaryFlow,
    spec.readiness.hasCoreContent,
    spec.readiness.hasRequiredDataModel,
    spec.readiness.hasAuthConfigured,
    spec.readiness.hasIntegrationConfig,
  ];
  const completed = checks.filter(Boolean).length;
  return Math.round((completed / checks.length) * 100);
}

export function deriveSpecStatus(spec: AppSpec | null): ProjectSpecStatus {
  if (!spec) return 'empty';
  return spec.readiness.blockers.length === 0 ? 'ready' : 'draft';
}

export function toProjectBuildStatus(status: BuildRecord['status']): ProjectBuildStatus {
  if (status === 'queued') return 'queued';
  if (status === 'building') return 'running';
  if (status === 'failed' || status === 'cancelled') return 'failed';
  if (status === 'succeeded') return 'succeeded';
  return 'idle';
}

export function toProjectDeployStatus(
  status: DeploymentRecord['status'],
): ProjectDeployStatus {
  if (status === 'pending') return 'queued';
  if (status === 'deploying') return 'running';
  if (status === 'failed' || status === 'rolled_back') return 'failed';
  if (status === 'live') return 'succeeded';
  return 'idle';
}
