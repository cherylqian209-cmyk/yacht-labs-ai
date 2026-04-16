import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSpec, polishGeneratedOutput, renderApp, validateSpec, verifyBuild } from './appspec/generator';

test('normalizeSpec returns deterministic normalized shape', () => {
  const normalized = normalizeSpec({
    routes: [{ id: '', path: '/dashboard', title: '', recipe: 'dashboard' }],
    shell: { navigation: [{ label: ' Dashboard ', path: ' /dashboard ' }] },
  });

  assert.equal(normalized.meta.name, 'Generated App');
  assert.equal(normalized.routes[0].id, 'page-1');
  assert.equal(normalized.routes[0].title, 'dashboard');
  assert.equal(normalized.shell.navigation[0].label, 'Dashboard');
});

test('validateSpec catches required rule failures', () => {
  const normalized = normalizeSpec({
    routes: [{ id: 'r1', path: '/a', title: 'A', recipe: 'list', model: 'MissingModel' }],
    shell: { navigation: [] },
    workflows: [{ id: 'wf1', name: 'Broken', pageIds: ['missing'] }],
  });

  const issues = validateSpec(normalized);
  assert.ok(issues.some((issue) => issue.code === 'missing_nav'));
  assert.ok(issues.some((issue) => issue.code === 'workflow_page_missing'));
  assert.ok(issues.some((issue) => issue.code === 'component_model_missing'));
});

test('renderApp outputs required App Router file structure', () => {
  const normalized = normalizeSpec({
    routes: [
      { id: 'home', path: '/', title: 'Home', recipe: 'landing' },
      { id: 'settings', path: '/settings', title: 'Settings', recipe: 'settings' },
    ],
    shell: { navigation: [{ label: 'Home', path: '/' }, { label: 'Settings', path: '/settings' }] },
  });

  const rendered = renderApp(normalized);
  const paths = new Set(rendered.files.map((file) => file.path));
  assert.ok(paths.has('src/app/layout.tsx'));
  assert.ok(paths.has('src/app/page.tsx'));
  assert.ok(paths.has('src/app/(app)/layout.tsx'));
  assert.ok(paths.has('src/app/(app)/page.tsx'));
  assert.ok(paths.has('src/app/(app)/settings/page.tsx'));
  assert.ok(paths.has('src/data/seed.ts'));
  assert.ok(paths.has('src/types/generated.ts'));
});

test('polishGeneratedOutput updates spacing and CTA hierarchy', () => {
  const normalized = normalizeSpec({
    routes: [{ id: 'home', path: '/', title: 'Home', recipe: 'landing' }],
    shell: { navigation: [{ label: 'Home', path: '/' }] },
  });
  const rendered = renderApp(normalized);
  const polished = polishGeneratedOutput(normalized, rendered);
  const page = polished.files.find((file) => file.path === 'src/app/(app)/page.tsx');
  assert.ok(page);
  assert.match(page.content, /space-y-8/);
  assert.match(page.content, /Review /);
});

test('verifyBuild runs and validates required commands', () => {
  const observed: string[] = [];
  const result = verifyBuild((command) => {
    observed.push(command);
    return { status: 0, output: 'ok' };
  });

  assert.deepEqual(observed, ['npm run typecheck', 'npm run build', 'npx vercel build']);
  assert.equal(result.length, 3);
});
