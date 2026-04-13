import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyPreviewNavigation, createPreviewSrcDoc } from './previewRuntime';

test('classifyPreviewNavigation treats external links as new-tab candidates', () => {
  assert.equal(classifyPreviewNavigation('https://example.com/page'), 'external');
});

test('classifyPreviewNavigation ignores empty/hash links', () => {
  assert.equal(classifyPreviewNavigation(''), 'ignore');
  assert.equal(classifyPreviewNavigation('#'), 'ignore');
  assert.equal(classifyPreviewNavigation('#section'), 'ignore');
});

test('classifyPreviewNavigation blocks internal navigation from replacing preview context', () => {
  assert.equal(classifyPreviewNavigation('/reports'), 'blocked-internal');
  assert.equal(classifyPreviewNavigation('reports'), 'blocked-internal');
});

test('createPreviewSrcDoc injects runtime guards for resilient previews', () => {
  const html = createPreviewSrcDoc('<!doctype html><html><head></head><body><a href="/x">X</a></body></html>');
  assert.ok(/yacht-preview-guard/.test(html));
  assert.ok(/unhandledrejection/.test(html));
  assert.ok(/__ylSafeStorage/.test(html));
});
