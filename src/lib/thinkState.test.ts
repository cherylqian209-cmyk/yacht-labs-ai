import test from 'node:test';
import assert from 'node:assert/strict';
import { inferMissingSpecFields, isExplicitThinkAction, parseThinkJson, serializeBuildSpec, validateBuildSpec } from './thinkState';

test('inferMissingSpecFields returns deterministic BuildSpec defaults', () => {
  const spec = inferMissingSpecFields({ appName: 'RoutePilot', appCategory: 'crm' }, 'CRM for field sales teams');
  assert.equal(spec.appName, 'RoutePilot');
  assert.equal(spec.appCategory, 'crm');
  assert.equal(spec.summary, 'CRM for field sales teams');
  assert.equal(spec.informationArchitecture.routes.length > 0, true);
});

test('validateBuildSpec enforces required workflow and state fields', () => {
  const invalid = validateBuildSpec({ appName: 'Incomplete' });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.some((error) => error.includes('workflows')));

  const valid = validateBuildSpec(inferMissingSpecFields({
    appName: 'Ops Hub',
    appCategory: 'internal_tool',
    workflows: [{
      name: 'Close task',
      trigger: 'User clicks close',
      steps: ['Open task', 'Set status to done'],
      successState: 'Task closed',
      errorState: 'Save failed',
    }],
    features: [{ name: 'Task board', priority: 'must', acceptanceCriteria: ['Board renders seeded tasks'] }],
    seedDataPlan: ['Seed 12 tasks with owners and SLA timestamps'],
    emptyStates: ['No tasks yet'],
    loadingStates: ['Loading tasks'],
    errorStates: ['Task load failed'],
  }));
  assert.equal(valid.valid, true);
});

test('parseThinkJson extracts partial BuildSpec payload', () => {
  const parsed = parseThinkJson(`\`\`\`json
{
  "assistantMessage": "Great direction.",
  "buildSpec": {
    "appCategory": "ai_workspace",
    "targetUser": "Growth operators"
  },
  "suggestedDirections": ["Define data entities"]
}
\`\`\``);

  assert.equal(parsed.specPatch.appCategory, 'ai_workspace');
  assert.equal(parsed.specPatch.targetUser, 'Growth operators');
  assert.equal(parsed.suggestedDirections.length, 1);
});

test('serializeBuildSpec returns machine-readable JSON', () => {
  const spec = inferMissingSpecFields({ appName: 'Atlas', appCategory: 'saas_dashboard' });
  const serialized = serializeBuildSpec(spec);
  assert.match(serialized, /"appCategory": "saas_dashboard"/);
});

test('launch package/build transitions require explicit user action', () => {
  assert.equal(isExplicitThinkAction('generate launch package'), true);
  assert.equal(isExplicitThinkAction('send to build'), true);
  assert.equal(isExplicitThinkAction('build this'), true);
  assert.equal(isExplicitThinkAction('A habit tracker for remote teams'), false);
});
