import test from 'node:test';
import assert from 'node:assert/strict';
import { mapDatabaseWriteError, stripUndefinedDeep, validateInitialSpecPayload } from './specPersistence';
import { blankAppSpec, normalizeSpec } from './appSpec';

test('validateInitialSpecPayload strips undefined and preserves required fields', () => {
  const payload = normalizeSpec({
    ...blankAppSpec('proj_1', 'Demo App'),
    id: 'spec_proj_1',
  } as any);
  const withUndefined = {
    ...payload,
    source: {
      ...payload.source,
      promptId: undefined,
    },
  };
  const validated = validateInitialSpecPayload(withUndefined, {
    projectId: 'proj_1',
    ownerId: 'user_1',
    workspaceId: null,
  });
  assert.equal(validated.projectId, 'proj_1');
  assert.equal('promptId' in validated.source, false);
});

test('stripUndefinedDeep removes nested undefined keys', () => {
  const cleaned = stripUndefinedDeep({ a: 1, b: undefined, c: { d: undefined, e: 2 } });
  assert.deepEqual(cleaned, { a: 1, c: { e: 2 } });
});

test('mapDatabaseWriteError categorizes permission denied as rls denied', () => {
  const code = mapDatabaseWriteError({ code: 'permission-denied', message: 'Missing or insufficient permissions.' }, 'insert');
  assert.equal(code, 'DB_RLS_DENIED');
});
