import type { AppSpec } from './appSpec';

export type SpecPersistenceErrorCode =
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
  | 'SPEC_PAYLOAD_INVALID';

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

export type SpecInsertValidationCode =
  | 'MISSING_PROJECT_ID'
  | 'MISSING_OWNER_ID'
  | 'MISSING_VERSION'
  | 'MISSING_CREATED_AT'
  | 'MISSING_UPDATED_AT'
  | 'MISSING_SPEC_JSON'
  | 'MISSING_META'
  | 'MISSING_PAGES'
  | 'MISSING_UI';

export interface SpecInsertValidationResult {
  ok: boolean;
  errorCodes: SpecInsertValidationCode[];
  missingRequiredFields: string[];
}

export function validateSpecInsertPayload(payload: Record<string, unknown>): SpecInsertValidationResult {
  const missingRequiredFields: string[] = [];
  const errorCodes: SpecInsertValidationCode[] = [];
  const hasProjectId = typeof payload.projectId === 'string' && payload.projectId.trim().length > 0;
  const hasOwnerId = typeof payload.ownerId === 'string' && payload.ownerId.trim().length > 0;
  const hasVersion = typeof payload.version === 'number' && Number.isFinite(payload.version) && payload.version > 0;
  const hasCreatedAt = typeof payload.createdAt === 'string' && payload.createdAt.trim().length > 0;
  const hasUpdatedAt = typeof payload.updatedAt === 'string' && payload.updatedAt.trim().length > 0;
  const specJson = payload.spec_json;
  const hasSpecJson = Boolean(specJson && typeof specJson === 'object' && !Array.isArray(specJson));
  const meta = (payload.meta ?? (specJson as Record<string, unknown> | undefined)?.meta) as Record<string, unknown> | undefined;
  const structure = (payload.structure ?? (specJson as Record<string, unknown> | undefined)?.structure) as Record<string, unknown> | undefined;
  const ui = (payload.ui ?? (specJson as Record<string, unknown> | undefined)?.ui) as Record<string, unknown> | undefined;
  const pages = Array.isArray(structure?.pages) ? structure.pages : [];

  if (!hasProjectId) {
    errorCodes.push('MISSING_PROJECT_ID');
    missingRequiredFields.push('projectId');
  }
  if (!hasOwnerId) {
    errorCodes.push('MISSING_OWNER_ID');
    missingRequiredFields.push('ownerId');
  }
  if (!hasVersion) {
    errorCodes.push('MISSING_VERSION');
    missingRequiredFields.push('version');
  }
  if (!hasCreatedAt) {
    errorCodes.push('MISSING_CREATED_AT');
    missingRequiredFields.push('createdAt');
  }
  if (!hasUpdatedAt) {
    errorCodes.push('MISSING_UPDATED_AT');
    missingRequiredFields.push('updatedAt');
  }
  if (!hasSpecJson) {
    errorCodes.push('MISSING_SPEC_JSON');
    missingRequiredFields.push('spec_json');
  }
  if (!meta || typeof meta !== 'object') {
    errorCodes.push('MISSING_META');
    missingRequiredFields.push('meta');
  }
  if (!Array.isArray(pages) || pages.length === 0) {
    errorCodes.push('MISSING_PAGES');
    missingRequiredFields.push('structure.pages');
  }
  if (!ui || typeof ui !== 'object') {
    errorCodes.push('MISSING_UI');
    missingRequiredFields.push('ui');
  }

  return {
    ok: errorCodes.length === 0,
    errorCodes,
    missingRequiredFields,
  };
}
