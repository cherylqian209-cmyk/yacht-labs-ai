import test from 'node:test';
import assert from 'node:assert/strict';
import { enforcePremiumBuildBaseline, inferAppCategory, normalizeGeneratedHtml, parseGeneratedArtifactsStrict, parseGeneratedFiles, runBuildPipeline, selectScaffoldFamily, validateGeneratedApp } from './buildEngine';

test('inferAppCategory maps representative prompts', () => {
  assert.equal(inferAppCategory('Build an internal KPI dashboard for ops teams'), 'dashboard');
  assert.equal(inferAppCategory('Create a social app with feed and groups'), 'social');
  assert.equal(inferAppCategory('Make a playable arcade game'), 'game');
  assert.equal(inferAppCategory('Need a SaaS billing workspace for teams'), 'saas');
});

test('selectScaffoldFamily chooses deterministic scaffold families', () => {
  assert.equal(selectScaffoldFamily('Build a CRM pipeline tool for outbound sales'), 'crm_pipeline');
  assert.equal(selectScaffoldFamily('Create an AI workspace for prompt management'), 'ai_workspace');
  assert.equal(selectScaffoldFamily('Need a marketplace for creators'), 'marketplace');
});

test('parseGeneratedFiles extracts [FILE] blocks and prioritizes index.html', () => {
  const raw = `[FILE: app.js]\nconsole.log('ok');\n[FILE: index.html]\n<!doctype html><html><body>Hi</body></html>`;
  const files = parseGeneratedFiles(raw);
  assert.equal(files[0].name.toLowerCase(), 'index.html');
  assert.equal(files.length, 2);
});

test('parseGeneratedArtifactsStrict accepts tagged artifact payload', () => {
  const raw = `BUILD_ARTIFACT_START
[FILE: index.html]
<!doctype html><html><body><main>Hi</main><script>console.log('ok')</script></body></html>
BUILD_ARTIFACT_END`;
  const result = parseGeneratedArtifactsStrict(raw);
  assert.equal(result.error, undefined);
  assert.equal(result.files[0].name, 'index.html');
});

test('parseGeneratedArtifactsStrict recovers tagged payload wrapped with prose', () => {
  const raw = `### Changes Made
BUILD_ARTIFACT_START
[FILE: index.html]
<!doctype html><html><body>Hi</body></html>
BUILD_ARTIFACT_END
- Added updates`;
  const result = parseGeneratedArtifactsStrict(raw);
  assert.equal(result.error, undefined);
  assert.equal(result.files[0].name, 'index.html');
});

test('parseGeneratedArtifactsStrict recovers markdown fenced html response', () => {
  const raw = '```html\n<!doctype html><html><body>Hi<script>console.log(1)</script></body></html>\n```';
  const result = parseGeneratedArtifactsStrict(raw);
  assert.equal(result.error, undefined);
  assert.equal(result.files.length, 1);
  assert.equal(result.files[0].name, 'index.html');
});

test('parseGeneratedArtifactsStrict rejects malformed markers', () => {
  const raw = `BUILD_ARTIFACT_START
[FILE: index.html]
<!doctype html><html><body>Hi</body></html>`;
  const result = parseGeneratedArtifactsStrict(raw);
  assert.ok(result.error);
});

test('parseGeneratedArtifactsStrict accepts valid json schema', () => {
  const raw = JSON.stringify({
    files: [{ path: 'index.html', content: '<!doctype html><html><body><main>Hello</main><script>console.log(1)</script></body></html>' }]
  });
  const result = parseGeneratedArtifactsStrict(raw);
  assert.equal(result.error, undefined);
  assert.equal(result.files.length, 1);
});

test('parseGeneratedArtifactsStrict falls back to marker payload when json parse fails', () => {
  const raw = `{"files":[{"path":"index.html","content":"<!doctype html><html><body>Broken json"}
BUILD_ARTIFACT_START
[FILE: index.html]
<!doctype html><html><body>From markers</body></html>
BUILD_ARTIFACT_END`;
  const result = parseGeneratedArtifactsStrict(raw);
  assert.equal(result.error, undefined);
  assert.match(result.files[0].content, /From markers/);
});

test('parseGeneratedArtifactsStrict recovers html with prose before document', () => {
  const raw = `Summary:
<!doctype html><html><body><main>Hello</main><script>console.log(1)</script></body></html>`;
  const result = parseGeneratedArtifactsStrict(raw);
  assert.equal(result.error, undefined);
  assert.equal(result.files[0].name, 'index.html');
});

test('parseGeneratedArtifactsStrict recovers html with prose after document', () => {
  const raw = `<!doctype html><html><body><main>Hello</main><script>console.log(1)</script></body></html>
Notes: deployed`;
  const result = parseGeneratedArtifactsStrict(raw);
  assert.equal(result.error, undefined);
  assert.equal(result.files[0].name, 'index.html');
});

test('parseGeneratedArtifactsStrict rejects prose interwoven in html body', () => {
  const raw = '<!doctype html><html><body><main>Here is the changelog for this build</main><script>console.log(1)</script></body></html>';
  const result = parseGeneratedArtifactsStrict(raw);
  assert.ok(result.error);
});

test('parseGeneratedArtifactsStrict rejects completely invalid mixed response', () => {
  const raw = 'Summary:\n```html\n<html><body><h1>Hi</h1>\n```\nAdditional notes: parser should fail.';
  const result = parseGeneratedArtifactsStrict(raw);
  assert.ok(result.error);
});

test('normalizeGeneratedHtml repairs malformed doctype/comment syntax', () => {
  const malformed = `@DOCTYPE html\n<html><body>@-- test --<h1>Demo</h1></body></html>`;
  const normalized = normalizeGeneratedHtml(malformed);
  assert.ok(normalized.startsWith('<!doctype html'));
  assert.ok(normalized.includes('<!-- test -->'));
});

test('validateGeneratedApp detects dead controls and placeholders', () => {
  const files = [{
    name: 'index.html',
    content: `<!doctype html><html><body>
    <button id="noop">Run</button>
    <form id="f"><input /></form>
    <p>Coming soon</p>
    <script>console.log('loaded')</script>
    </body></html>`
  }];

  const issues = validateGeneratedApp(files);
  assert.ok(issues.some((i) => i.code === 'dead_button'));
  assert.ok(issues.some((i) => i.code === 'dead_form'));
  assert.ok(issues.some((i) => i.code === 'placeholder_content'));
  assert.ok(issues.some((i) => i.code === 'unstyled_ui'));
});

test('validateGeneratedApp flags leaked builder notes and sparse shells', () => {
  const files = [{
    name: 'index.html',
    content: `<!doctype html><html><body>
      <main>
        <h1>Project Management</h1>
        <p>In this version: - Added a click event listener and simulated a backend call.</p>
      </main>
      <script>console.log('ok')</script>
    </body></html>`
  }];

  const issues = validateGeneratedApp(files);
  assert.ok(issues.some((i) => i.code === 'leaked_builder_notes'));
  assert.ok(issues.some((i) => i.code === 'low_content_density'));
});

test('validateGeneratedApp requires text input and output feedback surfaces', () => {
  const files = [{
    name: 'index.html',
    content: `<!doctype html><html><body>
      <main>
        <h1>Generator</h1>
        <button id="run">Run</button>
      </main>
      <script>
        window.addEventListener('error', () => {});
        window.addEventListener('unhandledrejection', () => {});
        document.getElementById('run').addEventListener('click', () => {});
      </script>
    </body></html>`
  }];

  const issues = validateGeneratedApp(files);
  assert.ok(issues.some((i) => i.code === 'missing_text_input_surface'));
  assert.ok(issues.some((i) => i.code === 'missing_output_feedback_surface'));
});

test('validateGeneratedApp flags shallow full-stack output when full-stack is required', () => {
  const files = [{
    name: 'index.html',
    content: `<!doctype html><html><body><main><h1>App</h1><button id="b">Go</button><script>document.getElementById('b').addEventListener('click',()=>{})</script></main></body></html>`
  }];
  const issues = validateGeneratedApp(files, { requireFullStack: true });
  assert.ok(issues.some((i) => i.code === 'shallow_fullstack'));
});

test('validateGeneratedApp catches unresolved loading, unbound nav, and missing route destination', () => {
  const files = [{
    name: 'index.html',
    content: `<!doctype html><html><body>
      <header><a href="/reports">Reports</a></header>
      <main><p>Loading...</p></main>
      <script>
        window.addEventListener('error', () => {});
        window.addEventListener('unhandledrejection', () => {});
        console.log('boot')
      </script>
    </body></html>`
  }];
  const issues = validateGeneratedApp(files);
  assert.ok(issues.some((i) => i.code === 'missing_route_destination'));
  assert.ok(issues.some((i) => i.code === 'unbound_navigation'));
});

test('validateGeneratedApp flags missing routes, dead CTA bindings, and broken workflow signals', () => {
  const files = [{
    name: 'index.html',
    content: `<!doctype html><html><body>
      <main><button>Get Started</button></main>
      <script>
        window.addEventListener('error', () => {});
        window.addEventListener('unhandledrejection', () => {});
      </script>
    </body></html>`
  }];

  const issues = validateGeneratedApp(files);
  assert.ok(issues.some((i) => i.code === 'missing_routes'));
  assert.ok(issues.some((i) => i.code === 'dead_cta'));
  assert.ok(issues.some((i) => i.code === 'broken_primary_workflow'));
});

test('validateGeneratedApp passes on wired interactive app shell', () => {
  const files = [{
    name: 'index.html',
    content: `<!doctype html><html><body>
      <header class="bg-slate-900 text-white p-4">
        <nav class="flex items-center justify-between">
          <h1>Workspace</h1>
          <a class="hover:text-slate-200 focus-visible:outline" href="#">Settings</a>
        </nav>
      </header>
      <main class="p-6">
      <form id="task-form"><input id="task" /><button type="submit">Add</button></form>
      <button id="clear">Clear</button>
      <ul id="list"></ul>
      <script>
        window.addEventListener('error', () => {});
        window.addEventListener('unhandledrejection', () => {});
        const list = document.getElementById('list');
        document.getElementById('task-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const li = document.createElement('li');
          li.textContent = document.getElementById('task').value || 'task';
          list.appendChild(li);
        });
        document.getElementById('clear').addEventListener('click', () => list.innerHTML = '');
      </script>
      </main>
    </body></html>`
  }];

  const issues = validateGeneratedApp(files);
  assert.equal(issues.filter((i) => i.severity === 'error').length, 0);
  assert.equal(issues.filter((i) => i.code === 'dead_button' || i.code === 'dead_form').length, 0);
  assert.equal(issues.filter((i) => i.code === 'unstyled_ui' || i.code === 'missing_interaction_states').length, 0);
});

test('validateGeneratedApp flags direct storage and unsafe navigation patterns', () => {
  const files = [{
    name: 'index.html',
    content: `<!doctype html><html><body>
      <a href="/internal">Internal</a>
      <script>
        window.addEventListener('error', () => {});
        window.addEventListener('unhandledrejection', () => {});
        localStorage.getItem('x');
        window.location.replace('/next');
      </script>
    </body></html>`
  }];

  const issues = validateGeneratedApp(files);
  assert.ok(issues.some((i) => i.code === 'direct_storage_access'));
  assert.ok(issues.some((i) => i.code === 'unsafe_location_navigation'));
  assert.ok(issues.some((i) => i.code === 'unsafe_anchor_navigation'));
});

test('enforcePremiumBuildBaseline upgrades raw html with premium shell/styles', () => {
  const files = enforcePremiumBuildBaseline([
    { name: 'index.html', content: `<h1>Demo</h1><button id="a">Go</button><script>document.getElementById('a')</script>` }
  ], 'Premium Demo');

  const html = files[0].content;
  assert.ok(/yacht-premium-baseline/.test(html));
  assert.ok(/yl-shell-header/.test(html));
  assert.ok(/fonts\.googleapis\.com/.test(html));
  assert.ok(/yacht-safe-bootstrap/.test(html));
});

test('runBuildPipeline uses deterministic premium template for budget tracker prompts', async () => {
  const result = await runBuildPipeline('Build a personal budget tracker app with income/expense transactions and localStorage.');
  const html = result.files.find((file) => file.name.toLowerCase() === 'index.html')?.content || '';

  assert.ok(/Personal Budget Tracker/.test(html));
  assert.ok(/__ylSafeStorage/.test(html));
  assert.ok(/canvas/i.test(html));
  assert.ok(/transactionForm/.test(html));
  assert.equal(result.validation.issues.filter((i) => i.severity === 'error').length, 0);
  assert.equal(typeof result.validation.buildChecks?.valid, 'boolean');
  assert.equal(typeof result.validation.qualityLoop?.finalAverage, 'number');
  assert.ok((result.validation.qualityLoop?.history.length || 0) >= 1);
  assert.equal(result.validation.stageErrors?.length, 0);
});
