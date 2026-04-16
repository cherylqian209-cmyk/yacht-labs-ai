import test from 'node:test';
import assert from 'node:assert/strict';
import { validateProductSpec } from './schemas/product-spec.schema';

const baseSpec = {
  appName: 'Ops Console',
  oneSentencePitch: 'Run operations with fewer clicks',
  targetUser: 'Operations manager',
  primaryJobToBeDone: 'Triage and execute queue actions',
  appType: 'dashboard',
  coreUserFlows: [{ name: 'Resolve queue item', steps: ['Open item', 'Apply action'], successDefinition: 'Item is resolved' }],
  pages: [{ route: '/', name: 'Dashboard', purpose: 'Queue overview' }],
  requiredFeatures: ['Queue'],
  optionalFeatures: ['Saved views'],
  constraints: ['No fake controls'],
  designIntent: ['Fast and clear'],
  qualityBar: ['Production ready'],
  explicitAvoids: ['Investor deck'],
};

test('validateProductSpec accepts supported ui.designMode values', () => {
  const result = validateProductSpec({
    ...baseSpec,
    ui: {
      designMode: 'linear',
    },
  });
  assert.equal(result.valid, true);
});

test('validateProductSpec rejects unsupported ui.designMode values', () => {
  const result = validateProductSpec({
    ...baseSpec,
    ui: {
      designMode: 'unknown',
    },
  });
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.includes('ui.designMode')));
});
