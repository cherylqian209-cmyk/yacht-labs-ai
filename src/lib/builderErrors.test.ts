import test from 'node:test';
import assert from 'node:assert/strict';
import { mapCreateSpecPersistenceError, mapPermissionFailureToUserMessage } from './builderErrors';

test('mapCreateSpecPersistenceError maps firestore permission-denied to DB_RLS_DENIED', () => {
  const error = new Error('FirebaseError: Missing or insufficient permissions.');
  const mapped = mapCreateSpecPersistenceError(error);

  assert.equal(mapped.code, 'DB_RLS_DENIED');
  assert.equal(mapped.message, 'Database row-level security denied this write.');
  assert.equal(mapped.failedStage, 'persist_spec');
});

test('mapPermissionFailureToUserMessage returns config-specific key message', () => {
  assert.equal(mapPermissionFailureToUserMessage('MISSING_SERVER_API_KEY'), 'Builder backend key is missing.');
});
