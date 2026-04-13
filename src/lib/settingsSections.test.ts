import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SETTINGS_SECTION, isSettingsSection, resolveSettingsSection } from './settingsSections';

test('resolveSettingsSection returns explicit valid section', () => {
  assert.equal(resolveSettingsSection('billing'), 'billing');
  assert.equal(resolveSettingsSection('security'), 'security');
  assert.equal(resolveSettingsSection('api-keys'), 'api-keys');
  assert.equal(resolveSettingsSection('usage'), 'usage');
});

test('resolveSettingsSection falls back to default for invalid section', () => {
  assert.equal(resolveSettingsSection('unknown'), DEFAULT_SETTINGS_SECTION);
  assert.equal(resolveSettingsSection(null), DEFAULT_SETTINGS_SECTION);
});

test('isSettingsSection guards valid values', () => {
  assert.equal(isSettingsSection('profile'), true);
  assert.equal(isSettingsSection('api-keys'), true);
  assert.equal(isSettingsSection('x'), false);
});
