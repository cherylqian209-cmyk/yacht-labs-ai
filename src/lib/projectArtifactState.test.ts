import test from 'node:test';
import assert from 'node:assert/strict';

import {
  classifyUserRequest,
  evaluatePatchAcceptance,
  hydrateArtifactStateFromBuild,
  mergePatchedFiles,
  planDiffFirstExecution,
} from './projectArtifactState';

test('classifyUserRequest maps representative requests to expected change types', () => {
  assert.equal(classifyUserRequest('make this feel more like Linear'), 'style');
  assert.equal(classifyUserRequest('this dashboard is too empty'), 'layout');
  assert.equal(classifyUserRequest('add filters to the projects page'), 'feature');
  assert.equal(classifyUserRequest('fix the broken submit button'), 'bugfix');
});

test('planDiffFirstExecution prefers incremental patching when artifacts exist', () => {
  const state = hydrateArtifactStateFromBuild({
    projectId: 'p1',
    spec: { appName: 'Ops Console' },
    generatedFiles: [
      { name: 'index.html', content: '<html><body>Home</body></html>' },
      { name: 'projects.html', content: '<html><body>Projects</body></html>' },
      { name: 'styles.css', content: 'body{color:#111;}' },
    ],
    buildStatus: 'success',
  });

  const plan = planDiffFirstExecution('add filters to the projects page', state);

  assert.equal(plan.requiresFullRebuild, false);
  assert.equal(plan.changeType, 'feature');
  assert.equal(plan.patchKind, 'FeaturePatch');
  assert.ok(plan.affectedFiles.includes('projects.html'));
});

test('mergePatchedFiles only updates affected files and acceptance catches regressions', () => {
  const existing = [
    { name: 'index.html', content: '<h1>Home</h1>' },
    { name: 'projects.html', content: '<h1>Projects</h1>' },
  ];
  const patch = [{ name: 'projects.html', content: '<h1>Projects + Filters</h1>' }];

  const merged = mergePatchedFiles(existing, patch, ['projects.html']);
  assert.equal(merged.find((f) => f.name === 'projects.html')?.content, '<h1>Projects + Filters</h1>');
  assert.equal(merged.find((f) => f.name === 'index.html')?.content, '<h1>Home</h1>');

  const acceptance = evaluatePatchAcceptance(existing, merged, ['projects.html']);
  assert.equal(acceptance.passed, true);

  const regressed = [
    { name: 'index.html', content: '<h1>Unexpected change</h1>' },
    { name: 'projects.html', content: '<h1>Projects + Filters</h1>' },
  ];
  const failed = evaluatePatchAcceptance(existing, regressed, ['projects.html']);
  assert.equal(failed.passed, false);
  assert.deepEqual(failed.unchangedFilesModified, ['index.html']);
});
