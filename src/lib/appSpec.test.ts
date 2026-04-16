import test from 'node:test';
import assert from 'node:assert/strict';
import { blankAppSpec, computeReadiness, normalizeSpec, validateSpec, type AppSpec } from './appSpec';

const makeSpec = (): AppSpec => ({
  id: 'spec_1',
  ...blankAppSpec('project_1', 'Spec Test'),
});

test('normalizeSpec injects required page defaults, routes, navigation, and UI defaults', () => {
  const spec = makeSpec();
  spec.structure.pages = [{
    id: '',
    name: 'Dashboard',
    slug: '',
    purpose: '',
    sections: [],
  }];
  spec.structure.routes = [];
  spec.structure.navigation.primary = [];
  spec.design = {} as any;

  const normalized = normalizeSpec(spec);
  assert.ok(normalized.structure.pages.length >= 2);
  assert.ok(normalized.structure.pages.every(page => Boolean(page.id)));
  assert.ok(normalized.structure.pages.every(page => page.sections.length > 0));
  assert.ok(normalized.structure.pages.every(page => page.sections.some(section => section.type === 'header' || section.type === 'navbar')));
  assert.equal(normalized.structure.routes.length, normalized.structure.pages.length);
  assert.ok(normalized.structure.navigation.primary.length > 0);
  assert.equal(normalized.design.brand.fontFamily, 'Inter');
});

test('normalizeSpec creates missing data model for model-referencing component', () => {
  const spec = makeSpec();
  spec.structure.pages = [{
    id: 'home',
    name: 'Home',
    slug: 'home',
    purpose: 'home page',
    sections: [{
      id: 'content',
      type: 'custom',
      name: 'Content',
      props: {},
      components: [{
        id: 'table',
        type: 'data_table',
        name: 'Orders table',
        props: { model: 'Order' },
      }],
    }],
  }];
  spec.structure.routes = [{ id: 'route-home', path: '/', name: 'Home', pageId: 'home', isPublic: true, requiresAuth: false }];
  spec.structure.navigation.primary = [{ label: 'Home', href: '/' }];
  spec.data.models = [];

  const normalized = normalizeSpec(spec);
  assert.ok(normalized.data.models.some(model => model.name === 'Order'));
});

test('validateSpec returns structured errors for duplicates, bad nav, missing models, and content gaps', () => {
  const spec = makeSpec();
  spec.metadata.summary = '';
  spec.product.primaryWorkflow = '';
  spec.structure.pages = [
    { id: 'home', name: 'Home', slug: 'home', purpose: 'one', sections: [] },
    { id: 'home', name: 'Duplicate Home', slug: 'dup-home', purpose: 'two', sections: [] },
  ];
  spec.structure.routes = [
    { id: 'r1', path: '/', name: 'Home', pageId: 'home', isPublic: true, requiresAuth: false },
    { id: 'r2', path: '/', name: 'Again', pageId: 'home', isPublic: true, requiresAuth: false },
  ];
  spec.structure.navigation.primary = [{ label: 'Missing', href: '/missing' }];
  spec.data.models = [];
  spec.structure.pages[0].sections = [{
    id: 's1',
    type: 'custom',
    name: 'Content',
    props: {},
    components: [{
      id: 'c1',
      type: 'data_table',
      name: 'Orders',
      props: { model: 'Order' },
    }],
  }];

  const result = validateSpec(spec);
  const codes = result.errors.map(error => error.code);
  assert.equal(result.valid, false);
  assert.ok(codes.includes('duplicate_page_id'));
  assert.ok(codes.includes('duplicate_route'));
  assert.ok(codes.includes('nav_missing_page'));
  assert.ok(codes.includes('component_missing_model'));
  assert.ok(codes.includes('no_meaningful_content'));
});

test('normalize -> validate -> computeReadiness yields usable spec with immediate readiness', () => {
  const spec = makeSpec();
  spec.structure.pages = [];
  spec.structure.routes = [];
  spec.structure.navigation.primary = [];
  spec.product.primaryWorkflow = 'User opens dashboard and reviews metrics.';

  const normalized = normalizeSpec(spec);
  const validation = validateSpec(normalized);
  assert.equal(validation.valid, true);

  const readiness = computeReadiness(normalized);
  assert.equal(readiness.blockers.length, 0);
});
