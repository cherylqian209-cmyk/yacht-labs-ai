import test from 'node:test';
import assert from 'node:assert/strict';
import { blankAppSpec, type AppSpec } from './appSpec';
import {
  applyContentPatch,
  applyDesignPatch,
  applyFeaturePatch,
  applyFixPatch,
  applyLayoutPatch,
  normalizeSpec,
  type SpecPatch,
  validateSpec,
} from './specPatch';

const baseSpec = (): AppSpec => ({
  id: 'spec_test',
  ...blankAppSpec('project_test', 'Patch Lab'),
});

test('applyDesignPatch only allows design ops and preserves routes/data', () => {
  const spec = baseSpec();
  spec.structure.routes = [{
    id: 'route_home',
    path: '/',
    name: 'Home',
    pageId: 'page_home',
    isPublic: true,
    requiresAuth: false,
  }];
  spec.structure.pages = [{
    id: 'page_home',
    name: 'Home',
    slug: 'home',
    purpose: 'Landing page',
    sections: [],
  }];

  const patch: SpecPatch = { op: 'set_design', payload: { theme: 'dark' } };
  const result = applyDesignPatch(spec, patch, 'playground');

  assert.equal(result.spec.design.theme, 'dark');
  assert.equal(result.rebuild.mode, 'shell');
  assert.deepEqual(result.spec.structure.routes, spec.structure.routes);
  assert.deepEqual(result.spec.data, spec.data);

  assert.throws(() =>
    applyDesignPatch(spec, { op: 'set_navigation', payload: { primary: [] } }, 'playground')
  );
});

test('applyContentPatch blocks structural mutations', () => {
  const spec = baseSpec();
  const result = applyContentPatch(spec, { op: 'set_metadata', payload: { summary: 'Updated copy' } }, 'plan');

  assert.equal(result.spec.metadata.summary, 'Updated copy');
  assert.equal(result.rebuild.mode, 'shell');

  assert.throws(() =>
    applyContentPatch(spec, { op: 'add_page', payload: {
      id: 'page_2',
      name: 'New',
      slug: 'new',
      purpose: 'new',
      sections: [],
    } }, 'plan')
  );
});

test('applyLayoutPatch triggers targeted page rebuild', () => {
  const spec = baseSpec();
  spec.structure.pages = [{
    id: 'page_home',
    name: 'Home',
    slug: 'home',
    purpose: 'Landing',
    sections: [],
  }];

  const result = applyLayoutPatch(spec, {
    op: 'add_section',
    payload: {
      pageId: 'page_home',
      section: { id: 'sec_hero', type: 'hero', name: 'Hero', components: [], props: {} },
    },
  }, 'playground');

  assert.equal(result.rebuild.mode, 'pages');
  if (result.rebuild.mode === 'pages') {
    assert.deepEqual(result.rebuild.pageIds, ['page_home']);
  }
});

test('applyFeaturePatch limits scope and can require full rebuild for data changes', () => {
  const spec = baseSpec();
  const result = applyFeaturePatch(spec, {
    op: 'add_model',
    payload: {
      id: 'model_user',
      name: 'User',
      tableName: 'users',
      fields: [{ name: 'id', type: 'uuid', required: true }],
      relations: [],
    },
  }, 'plan');

  assert.equal(result.rebuild.mode, 'full');

  assert.throws(() =>
    applyFeaturePatch(spec, { op: 'set_design', payload: { theme: 'dark' } }, 'plan')
  );
});

test('normalizeSpec and validateSpec enforce deterministic, valid output', () => {
  const spec = baseSpec();
  spec.structure.pages = [
    { id: 'page_home', name: 'Home', slug: 'home', purpose: 'Landing', sections: [] },
    { id: 'page_home', name: 'Home duplicate', slug: 'home-2', purpose: 'Duplicate', sections: [] },
  ];

  const normalized = normalizeSpec(spec);
  assert.equal(normalized.structure.pages.length, 1);

  const invalid = baseSpec();
  invalid.structure.routes = [{
    id: 'route_ghost',
    path: '/ghost',
    name: 'Ghost',
    pageId: 'missing_page',
    isPublic: true,
    requiresAuth: false,
  }];
  const validation = validateSpec(invalid);
  assert.equal(validation.valid, false);
  assert.ok(validation.errors.some((error) => error.includes('missing page')));
});

test('applyFixPatch supports broad repairs without full app rewrite', () => {
  const spec = baseSpec();
  const result = applyFixPatch(spec, [
    { op: 'set_metadata', payload: { summary: 'Patched summary' } },
    { op: 'set_design', payload: { theme: 'dark' } },
  ], 'playground');

  assert.equal(result.spec.metadata.summary, 'Patched summary');
  assert.equal(result.spec.design.theme, 'dark');
  assert.notEqual(result.rebuild.mode, 'full');
});
