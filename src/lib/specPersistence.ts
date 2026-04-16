import type { AppSpec } from './appSpec';

export type SpecPersistenceErrorCode =
  | 'DB_SCHEMA_VALIDATION_FAILED'
  | 'DB_INSERT_DENIED'
  | 'DB_UPDATE_DENIED'
  | 'DB_RLS_DENIED'
  | 'DB_MISSING_REQUIRED_FIELD'
  | 'DB_INVALID_PAYLOAD'
  | 'DB_TRANSACTION_FAILED'
  | 'DB_UNKNOWN_WRITE_ERROR';

type JsonObject = Record<string, unknown>;

export interface SpecPersistenceDiagnostics {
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
}

export class SpecPersistenceError extends Error {
  code: SpecPersistenceErrorCode;
  diagnostics?: SpecPersistenceDiagnostics;
  stage?: string;
  hint?: string;

  constructor(input: {
    code: SpecPersistenceErrorCode;
    message: string;
    stage?: string;
    diagnostics?: SpecPersistenceDiagnostics;
    hint?: string;
  }) {
    super(input.message);
    this.name = 'SpecPersistenceError';
    this.code = input.code;
    this.stage = input.stage;
    this.diagnostics = input.diagnostics;
    this.hint = input.hint;
  }
}

const SERIALIZATION_ERROR_CODE = 'json-serialization-failed';

export function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((entry) => stripUndefinedDeep(entry)) as T;
  }
  if (value && typeof value === 'object') {
    const next: JsonObject = {};
    for (const [key, nested] of Object.entries(value as JsonObject)) {
      if (nested === undefined) continue;
      next[key] = stripUndefinedDeep(nested);
    }
    return next as T;
  }
  return value;
}

export function payloadShapeKeys(payload: unknown): string[] {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return [];
  return Object.keys(payload as JsonObject).sort();
}

function ensureJsonSerializable(payload: unknown): void {
  try {
    JSON.stringify(payload);
  } catch (error) {
    throw new SpecPersistenceError({
      code: 'DB_INVALID_PAYLOAD',
      message: 'Initial AppSpec payload is not JSON-serializable.',
      stage: 'serialize_payload',
      hint: error instanceof Error ? error.message : String(error ?? SERIALIZATION_ERROR_CODE),
    });
  }
}

function ensureRequiredField(condition: boolean, fieldName: string): void {
  if (condition) return;
  throw new SpecPersistenceError({
    code: 'DB_MISSING_REQUIRED_FIELD',
    message: `Missing required initial spec field: ${fieldName}.`,
    stage: 'validate_payload',
    hint: `Required field "${fieldName}" must be present before initial spec write.`,
  });
}

export function validateInitialSpecPayload(
  payload: AppSpec,
  refs: { projectId: string; ownerId: string | null; workspaceId: string | null },
): AppSpec {
  const cleaned = stripUndefinedDeep(payload);
  ensureRequiredField(Boolean(cleaned.id), 'id');
  ensureRequiredField(Boolean(cleaned.projectId), 'projectId');
  ensureRequiredField(cleaned.projectId === refs.projectId, 'projectId_matches_request');
  ensureRequiredField(typeof cleaned.version === 'number' && cleaned.version > 0, 'version');
  ensureRequiredField(Boolean(cleaned.createdAt), 'createdAt');
  ensureRequiredField(Boolean(cleaned.updatedAt), 'updatedAt');
  ensureRequiredField(Boolean(cleaned.source?.createdBy), 'source.createdBy');
  ensureRequiredField(Boolean(cleaned.source?.lastModifiedBy), 'source.lastModifiedBy');
  ensureRequiredField(Boolean(refs.ownerId), 'project.ownerId');
  ensureRequiredField(refs.workspaceId !== undefined, 'project.workspaceId_reference');
  ensureJsonSerializable(cleaned);
  return cleaned;
}

export function mapDatabaseWriteError(
  error: unknown,
  operation: 'insert' | 'update' | 'upsert' | 'transaction',
): SpecPersistenceErrorCode {
  const maybe = error as { code?: string; message?: string };
  const code = String(maybe?.code ?? '').toLowerCase();
  const message = String(maybe?.message ?? '').toLowerCase();

  if (code.includes('permission-denied') || message.includes('insufficient permissions')) {
    return 'DB_RLS_DENIED';
  }
  if (code.includes('invalid-argument') || code.includes('schema') || message.includes('schema')) {
    return 'DB_SCHEMA_VALIDATION_FAILED';
  }
  if (message.includes('required') || message.includes('missing')) {
    return 'DB_MISSING_REQUIRED_FIELD';
  }
  if (code.includes('failed-precondition') || code.includes('aborted') || operation === 'transaction') {
    return 'DB_TRANSACTION_FAILED';
  }
  if (code.includes('not-found') && operation === 'update') {
    return 'DB_UPDATE_DENIED';
  }
  if (operation === 'insert') return 'DB_INSERT_DENIED';
  if (operation === 'update') return 'DB_UPDATE_DENIED';
  return 'DB_UNKNOWN_WRITE_ERROR';
}
