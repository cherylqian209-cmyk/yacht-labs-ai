import test from 'node:test';
import assert from 'node:assert/strict';

import type { AppSpec } from './appSpec';
import {
  createInMemoryPersistence,
  ProjectEditorStore,
  validateSpecIntegrity,
} from '../state/projectEditorStore';

function createSpec(projectId: string): AppSpec {
  return {
    id: `spec_${projectId}`,
    projectId,
    version: 1,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    source: { createdBy: 'plan', lastModifiedBy: 'plan' },
    meta: { name: 'Demo', slug: 'demo', summary: '', category: 'saas_dashboard', tags: [] },
    product: {
      targetUsers: ['ops'],
      coreJobs: ['track work'],
      primaryWorkflow: 'create and complete a task',
      successCriteria: ['task completed'],
      constraints: {
        mobileResponsive: true,
        accessibilityTarget: 'aa',
        requiresAuthentication: false,
        requiresDatabase: false,
        requiresFileUpload: false,
        requiresSearch: false,
        requiresPayments: false,
        requiresRealtime: false,
      },
    },
    structure: {
      routes: [{ id: 'r1', path: '/', name: 'Home', pageId: 'home', isPublic: true, requiresAuth: false }],
      navigation: { primary: [{ label: 'Home', href: '/' }] },
      pages: [{ id: 'home', name: 'Home', slug: 'home', purpose: 'Landing', sections: [] }],
    },
    design: {
      theme: 'light',
      brand: { primaryColor: '#000', accentColor: '#111', neutralColor: '#222', fontFamily: 'Inter', borderRadius: 'md', density: 'balanced' },
      tokens: { colors: {}, fontSizes: {}, spacing: {} },
    },
    ui: { designMode: 'default' },
    data: { models: [], auth: null, storage: null, seedData: [] },
    behavior: { userFlows: [], actions: [], validations: [], uiStates: [] },
    integrations: [],
    auth: null,
    build: { outputType: 'nextjs', framework: 'nextjs', styling: 'tailwind', backendMode: 'api_routes', qualityBar: 'mvp' },
    deployment: { subdomain: 'demo', envRequirements: [], previewEnabled: true, productionEnabled: false },
    readiness: {
      score: 50,
      hasPages: true,
      hasNavigation: true,
      hasPrimaryFlow: true,
      hasCoreContent: false,
      hasRequiredDataModel: true,
      hasAuthConfigured: true,
      hasIntegrationConfig: true,
      blockers: [],
    },
  } as AppSpec;
}

test('create project -> add section -> navigate away/back keeps section', async () => {
  const projectId = 'p1';
  const persistence = createInMemoryPersistence();
  const store = new ProjectEditorStore(projectId, createSpec(projectId), persistence);

  await store.addSection('home', {
    id: 'sec_1',
    type: 'hero',
    name: 'Hero',
    components: [{ id: 'c1', type: 'Hero', name: 'Hero', props: { title: 'Hello' } }],
    props: {},
  });

  const rehydrated = new ProjectEditorStore(projectId, createSpec(projectId), persistence);
  await rehydrated.hydrate('navigation');

  assert.equal(rehydrated.getState().spec.structure.pages[0].sections.length, 1);
});

test('add section in playground-compatible flow passes build section validation', async () => {
  const projectId = 'p2';
  const persistence = createInMemoryPersistence();
  const store = new ProjectEditorStore(projectId, createSpec(projectId), persistence);

  await store.addSection('home', {
    id: 'sec_2',
    type: 'custom',
    name: 'Features',
    components: [{ id: 'c2', type: 'Features', name: 'Features', props: { items: ['A'] } }],
    props: {},
  });

  const result = validateSpecIntegrity(store.getState().spec);
  assert.equal(result.valid, true);
});

test('plan chat persists by project across route change', async () => {
  const projectId = 'p3';
  const persistence = createInMemoryPersistence();
  const store = new ProjectEditorStore(projectId, createSpec(projectId), persistence);

  await store.setPlanChat([
    { id: 'm1', role: 'user', content: 'build a CRM', createdAt: '2026-01-01T00:00:00.000Z' },
    { id: 'm2', role: 'assistant', content: 'done', createdAt: '2026-01-01T00:00:01.000Z' },
  ]);

  const nextRoute = new ProjectEditorStore(projectId, createSpec(projectId), persistence);
  await nextRoute.hydrate('plan');
  assert.equal(nextRoute.getState().planChat.length, 2);
});

test('existing project does not revert to Acme template during editor actions', async () => {
  const projectId = 'p4';
  const persistence = createInMemoryPersistence();
  const spec = createSpec(projectId);
  spec.meta.name = 'Real Product';
  const store = new ProjectEditorStore(projectId, spec, persistence);

  await store.switchPage('home');
  await store.addSection('home', {
    id: 'sec_3',
    type: 'hero',
    name: 'Custom Hero',
    components: [{ id: 'c3', type: 'Hero', name: 'Hero', props: { title: 'Real Product' } }],
    props: {},
  });

  assert.equal(store.getState().spec.meta.name, 'Real Product');
  assert.equal(store.getState().spec.structure.pages[0].name, 'Home');
});
