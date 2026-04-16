export type BuilderPermissionErrorCode =
  | 'NOT_AUTHENTICATED'
  | 'PROJECT_NOT_FOUND'
  | 'PROJECT_ACCESS_DENIED'
  | 'WORKSPACE_ACCESS_DENIED'
  | 'MISSING_SERVER_API_KEY'
  | 'DB_WRITE_DENIED'
  | 'FEATURE_NOT_ENABLED'
  | 'UNKNOWN_PERMISSION_ERROR';

export interface BuilderPermissionErrorShape {
  code: BuilderPermissionErrorCode;
  message: string;
  hint?: string;
  failedStage?: string;
}

const PERMISSION_DENIED_PATTERNS = ['permission-denied', 'missing or insufficient permissions', 'insufficient permissions'];

export const isPermissionDeniedMessage = (message: string): boolean =>
  PERMISSION_DENIED_PATTERNS.some((pattern) => message.toLowerCase().includes(pattern));

export function mapPermissionFailureToUserMessage(code: BuilderPermissionErrorCode): string {
  switch (code) {
    case 'NOT_AUTHENTICATED':
      return 'You are not signed in.';
    case 'PROJECT_NOT_FOUND':
      return 'Project not found.';
    case 'PROJECT_ACCESS_DENIED':
      return 'You do not have access to this project.';
    case 'WORKSPACE_ACCESS_DENIED':
      return 'You do not have access to this workspace.';
    case 'MISSING_SERVER_API_KEY':
      return 'Builder backend key is missing.';
    case 'DB_WRITE_DENIED':
      return 'Database rejected spec creation.';
    case 'FEATURE_NOT_ENABLED':
      return 'Builder is not enabled for this account.';
    default:
      return 'A permissions error blocked spec creation.';
  }
}

export function mapCreateSpecPersistenceError(error: unknown): BuilderPermissionErrorShape {
  const message = error instanceof Error ? error.message : 'Unknown persistence error.';

  if (isPermissionDeniedMessage(message)) {
    return {
      code: 'DB_WRITE_DENIED',
      message: mapPermissionFailureToUserMessage('DB_WRITE_DENIED'),
      hint: 'Verify Firestore owner/workspace write rules for projects/{projectId}/specs and specVersions.',
      failedStage: 'persist_spec',
    };
  }

  return {
    code: 'UNKNOWN_PERMISSION_ERROR',
    message: mapPermissionFailureToUserMessage('UNKNOWN_PERMISSION_ERROR'),
    hint: message,
    failedStage: 'persist_spec',
  };
}
