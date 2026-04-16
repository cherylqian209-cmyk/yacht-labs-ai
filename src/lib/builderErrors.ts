export type BuilderPermissionErrorCode =
  | 'NOT_AUTHENTICATED'
  | 'PROJECT_NOT_FOUND'
  | 'PROJECT_ACCESS_DENIED'
  | 'WORKSPACE_ACCESS_DENIED'
  | 'MISSING_SERVER_API_KEY'
  | 'DB_SCHEMA_VALIDATION_FAILED'
  | 'DB_INSERT_DENIED'
  | 'DB_UPDATE_DENIED'
  | 'DB_RLS_DENIED'
  | 'DB_MISSING_REQUIRED_FIELD'
  | 'DB_INVALID_PAYLOAD'
  | 'DB_TRANSACTION_FAILED'
  | 'DB_UNKNOWN_WRITE_ERROR'
  | 'ADMIN_CREDENTIALS_MISSING'
  | 'ADMIN_CREDENTIALS_INVALID'
  | 'SPEC_PAYLOAD_INVALID'
  | 'FEATURE_NOT_ENABLED'
  | 'UNKNOWN_PERMISSION_ERROR';

export interface BuilderPermissionErrorShape {
  code: BuilderPermissionErrorCode;
  message: string;
  hint?: string;
  failedStage?: string;
  diagnostics?: {
    projectId: string;
    userId: string | null;
    workspaceId: string | null;
    targetWriteDestination: string;
    operation: 'insert' | 'update' | 'upsert' | 'transaction';
    runtime: 'client' | 'server';
    databaseClient: string;
    payloadKeys: string[];
    dbErrorCode: string;
    dbErrorMessage: string;
    failingConstraint: string | null;
  };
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
    case 'DB_SCHEMA_VALIDATION_FAILED':
      return 'Spec payload failed database schema validation.';
    case 'DB_INSERT_DENIED':
      return 'Database denied creating the initial spec record.';
    case 'DB_UPDATE_DENIED':
      return 'Database denied updating project spec pointers.';
    case 'DB_RLS_DENIED':
      return 'Database row-level security denied this write.';
    case 'DB_MISSING_REQUIRED_FIELD':
      return 'Spec payload is missing required fields.';
    case 'DB_INVALID_PAYLOAD':
      return 'Spec payload is invalid for persistence.';
    case 'DB_TRANSACTION_FAILED':
      return 'Database transaction failed while creating the initial spec.';
    case 'DB_UNKNOWN_WRITE_ERROR':
      return 'Database write failed with an unknown error.';
    case 'ADMIN_CREDENTIALS_MISSING':
      return 'Server admin credentials are missing.';
    case 'ADMIN_CREDENTIALS_INVALID':
      return 'Server admin credentials are invalid.';
    case 'SPEC_PAYLOAD_INVALID':
      return 'Spec payload is invalid for server persistence.';
    case 'FEATURE_NOT_ENABLED':
      return 'Builder is not enabled for this account.';
    default:
      return 'A permissions error blocked spec creation.';
  }
}

export function mapCreateSpecPersistenceError(error: unknown): BuilderPermissionErrorShape {
  const message = error instanceof Error ? error.message : 'Unknown persistence error.';
  const maybe = error as {
    code?: string;
    stage?: string;
    hint?: string;
    diagnostics?: BuilderPermissionErrorShape['diagnostics'];
  };

  const knownCodes: BuilderPermissionErrorCode[] = [
    'DB_SCHEMA_VALIDATION_FAILED',
    'DB_INSERT_DENIED',
    'DB_UPDATE_DENIED',
    'DB_RLS_DENIED',
    'DB_MISSING_REQUIRED_FIELD',
    'DB_INVALID_PAYLOAD',
    'DB_TRANSACTION_FAILED',
    'DB_UNKNOWN_WRITE_ERROR',
    'ADMIN_CREDENTIALS_MISSING',
    'ADMIN_CREDENTIALS_INVALID',
    'SPEC_PAYLOAD_INVALID',
  ];

  if (maybe?.code && knownCodes.includes(maybe.code as BuilderPermissionErrorCode)) {
    return {
      code: maybe.code as BuilderPermissionErrorCode,
      message: mapPermissionFailureToUserMessage(maybe.code as BuilderPermissionErrorCode),
      hint: maybe.hint ?? message,
      failedStage: maybe.stage ?? 'persist_spec',
      diagnostics: maybe.diagnostics,
    };
  }

  if (isPermissionDeniedMessage(message)) {
    return {
      code: 'DB_RLS_DENIED',
      message: mapPermissionFailureToUserMessage('DB_RLS_DENIED'),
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
