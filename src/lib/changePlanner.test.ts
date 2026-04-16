import test from 'node:test';
import assert from 'node:assert/strict';
import { planChange } from './changePlanner';
import { validateChangePlannerResult } from './schemas/change-planner-result.schema';

test('classifies visual refinement requests and keeps rebuild targeted', () => {
  const plan = planChange('make this feel more like Linear');

  assert.equal(plan.intent, 'visual_refinement');
  assert.equal(plan.patchType, 'style_patch');
  assert.equal(plan.execution.requiresFullRebuild, false);
  assert.equal(plan.execution.rebuildScope, 'targeted');
  assert.equal(plan.execution.diffFirst, true);
  assert.equal(plan.preservationRules.preserveUnrelatedRoutes, true);
});

test('small feature requests do not trigger full regeneration', () => {
  const plan = planChange('add filters to the projects page');

  assert.equal(plan.execution.requiresFullRebuild, false);
  assert.equal(plan.execution.rebuildScope, 'targeted');
  assert.ok(plan.targets.routes.includes('/projects'));
  assert.ok(plan.specChanges.some((change) => change.path.includes('filters')));
});

test('bug fix requests remain narrow and preserve existing app areas', () => {
  const plan = planChange('fix the broken submit button');

  assert.equal(plan.intent, 'bug_fix');
  assert.equal(plan.execution.requiresFullRebuild, false);
  assert.equal(plan.preservationRules.preserveWorkingFeatures, true);
  assert.ok(plan.specChanges.some((change) => change.path === 'behavior.actions.form_submit'));
});

test('auth requests are supported with spec-first planning and validation pipeline', () => {
  const plan = planChange('add authentication');
  const validation = validateChangePlannerResult(plan);

  assert.equal(plan.patchType, 'auth_patch');
  assert.ok(plan.specChanges.some((change) => change.path === 'data.auth'));
  assert.equal(plan.execution.postApplySteps[0], 'normalizeSpec');
  assert.equal(plan.execution.postApplySteps[1], 'validateSpec');
  assert.equal(plan.execution.postApplySteps[2], 'targeted rebuild');
  assert.equal(plan.execution.postApplySteps[3], 'build verification');
  assert.equal(validation.valid, true);
});

test('full rebuild only allowed for global architecture requests', () => {
  const targeted = planChange('this dashboard is too empty');
  const full = planChange('re-architect the app shell and migrate framework');

  assert.equal(targeted.execution.requiresFullRebuild, false);
  assert.equal(full.execution.requiresFullRebuild, true);
  assert.equal(full.execution.rebuildScope, 'full');
});
