import React, { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useAppState } from '../context/AppStateContext';
import type { AppSpec, BuildRecord, BuildStep, BuildLogEntry, DeploymentRecord } from '../lib/appSpec';
import type { SpecPatch } from '../lib/specPatch';
import { applyPatches } from '../lib/specPatch';
import { computeReadiness } from '../lib/appSpec';
import { runBuildPipeline } from '../lib/buildEngine';
import { createPreviewSrcDoc } from '../lib/previewRuntime';
import { toast } from 'sonner';
import { createCheckpoint } from '../lib/projectCheckpoints';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  patch?: SpecPatch[];
  state?: {
    persisted: boolean;
    readinessScore: number;
    blockerCount: number;
    buildStatus: BuildRecord['status'] | 'idle';
    deployed: boolean;
  };
}

type PlanningStage = 'idle' | 'structuring' | 'defining_pages' | 'building_ui';

const toSlug = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48) || 'app';

const readinessScore = (spec: AppSpec | null): number => {
  if (!spec) return 0;
  const readiness = computeReadiness(spec);
  const checks = [
    readiness.hasPages,
    readiness.hasNavigation,
    readiness.hasPrimaryFlow,
    readiness.hasCoreContent,
    readiness.hasRequiredDataModel,
    readiness.hasAuthConfigured,
    readiness.hasIntegrationConfig,
  ];
  const passed = checks.filter(Boolean).length;
  return Math.max(1, Math.round((passed / checks.length) * 100));
};

const makeSpecPatches = (currentSpec: AppSpec | null, userText: string): SpecPatch[] => {
  const normalized = userText.trim();
  const headline = normalized.split(/[.!?]/)[0]?.trim() || 'New app idea';
  const appName = headline
    .split(' ')
    .slice(0, 5)
    .map(token => token[0]?.toUpperCase() + token.slice(1))
    .join(' ');
  const slug = toSlug(appName);

  const patches: SpecPatch[] = [
    {
      op: 'set_metadata',
      payload: {
        name: appName,
        slug,
        summary: normalized,
      },
    },
    {
      op: 'set_product',
      payload: {
        primaryWorkflow: normalized,
        targetUsers: ['Product teams'],
        coreJobs: ['Describe idea', 'Generate working app', 'Validate outcome'],
        successCriteria: ['A usable app renders after every message'],
      },
    },
    {
      op: 'set_build_target',
      payload: {
        outputType: 'html',
        framework: 'vanilla',
        styling: 'tailwind',
        backendMode: 'none',
        qualityBar: 'mvp',
      },
    },
  ];

  if (!currentSpec || currentSpec.structure.pages.length === 0) {
    const pageId = `page_${Date.now()}`;
    patches.push(
      {
        op: 'add_page',
        payload: {
          id: pageId,
          name: 'Home',
          slug: 'home',
          purpose: 'Primary application workspace',
          sections: [],
        },
      },
      {
        op: 'add_section',
        payload: {
          pageId,
          section: {
            id: `section_${Date.now()}`,
            type: 'hero',
            name: 'Hero',
            components: [],
            props: { headline: appName, summary: normalized },
          },
        },
      },
      {
        op: 'set_navigation',
        payload: {
          primary: [{ label: 'Home', href: '/home' }],
        },
      },
    );
  }

  return patches;
};

const buildSteps: BuildStep[] = [
  { id: 'validate', name: 'Validate spec', status: 'done' },
  { id: 'plan', name: 'Generate plan', status: 'done' },
  { id: 'build', name: 'Build app', status: 'done' },
];

const planningStatusCopy: Record<PlanningStage, string> = {
  idle: 'Waiting for input',
  structuring: 'Structuring app',
  defining_pages: 'Defining pages',
  building_ui: 'Building UI',
};

export default function Builder() {
  const { projectId } = useParams<{ projectId: string }>();
  const {
    spec,
    latestBuild,
    latestDeployment,
    versions,
    patchSpecBatch,
    saveBuild,
    saveDeployment,
    createVersion,
    undoLastChange,
    restoreVersion,
    saving,
  } = useAppState();

  const [input, setInput] = useState('');
  const [previewHtml, setPreviewHtml] = useState<string>('');
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [building, setBuilding] = useState(false);
  const [deploying, setDeploying] = useState(false);
  const [planningStage, setPlanningStage] = useState<PlanningStage>('idle');
  const [planningSpec, setPlanningSpec] = useState<AppSpec | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [checkpointModalOpen, setCheckpointModalOpen] = useState(false);
  const [checkpointName, setCheckpointName] = useState('');
  const [savingCheckpoint, setSavingCheckpoint] = useState(false);

  const activeSpec = planningSpec ?? spec;
  const computedReadiness = useMemo(() => readinessScore(activeSpec), [activeSpec]);
  const readiness = useMemo(() => computeReadiness(activeSpec), [activeSpec]);

  const planningReadinessItems = useMemo(() => {
    if (!activeSpec) {
      return [
        { label: 'Pages defined', done: false },
        { label: 'Flows defined', done: false },
        { label: 'Data model defined', done: false },
        { label: 'UI structure defined', done: false },
      ];
    }
    return [
      { label: 'Pages defined', done: activeSpec.structure.pages.length > 0 },
      { label: 'Flows defined', done: activeSpec.behavior.userFlows.length > 0 || Boolean(activeSpec.product.primaryWorkflow?.trim()) },
      { label: 'Data model defined', done: activeSpec.data.models.length > 0 || !activeSpec.product.constraints.requiresDatabase },
      { label: 'UI structure defined', done: activeSpec.structure.pages.some(page => page.sections.length > 0) },
    ];
  }, [activeSpec]);

  const lastVersion = versions[0] ?? null;
  const lastChangeSummary = lastVersion?.source?.planSummary ?? 'No saved changes yet';
  const specStatusLabel = building
    ? planningStatusCopy[planningStage]
    : !spec
    ? 'Initializing spec'
    : 'Ready';

  const runTurn = async () => {
    if (!input.trim() || !spec || !projectId || building) return;
    const userText = input.trim();
    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: userText,
    };
    setChat(prev => [...prev, userMessage]);
    setInput('');
    setBuilding(true);
    setPlanningStage('structuring');
    setPlanningSpec(spec);

    const patch = makeSpecPatches(spec, userText);
    let persisted = false;
    let nextSpec = spec;

    try {
      setPlanningStage('defining_pages');
      setPlanningSpec(applyPatches(spec, patch.slice(0, 1), 'plan'));
      setPlanningStage('building_ui');
      const stagedSpec = applyPatches(spec, patch, 'plan');
      setPlanningSpec(stagedSpec);
      await patchSpecBatch(patch, 'plan');
      persisted = true;
      nextSpec = stagedSpec;
      await createVersion(
        nextSpec,
        {
          userRequest: userText,
          planSummary: `Applied ${patch.length} change(s): ${userText.slice(0, 88)}`,
          patchType: 'patch',
        },
        spec,
      );
    } catch (error: any) {
      toast.error('Failed to persist spec patch', {
        description: error?.message ?? 'Unknown persistence error',
      });
    }

    let buildStatus: BuildRecord['status'] | 'idle' = 'idle';
    if (persisted) {
      const buildId = `build_${Date.now()}`;
      const buildLogs: BuildLogEntry[] = [{
        timestamp: new Date().toISOString(),
        level: 'info',
        message: 'Build triggered from unified chat turn',
      }];

      try {
        const prompt = `${userText}\n\nCurrent spec summary: ${nextSpec.metadata.summary}`;
        const result = await runBuildPipeline(prompt);
        const html = result.files.find(file => file.name === 'index.html')?.content;

        if (html) {
          setPreviewHtml(createPreviewSrcDoc(html));
        }

        buildStatus = 'succeeded';
        await saveBuild({
          id: buildId,
          projectId,
          specVersionId: nextSpec.id,
          status: 'succeeded',
          target: nextSpec.build,
          steps: buildSteps,
          logs: [
            ...buildLogs,
            {
              timestamp: new Date().toISOString(),
              level: 'info',
              message: `Build succeeded with ${result.files.length} artifacts`,
            },
          ],
          artifacts: result.files.map(file => ({
            id: `artifact_${file.name}`,
            name: file.name,
            type: file.name.endsWith('.html')
              ? 'html'
              : file.name.endsWith('.js')
              ? 'js'
              : file.name.endsWith('.css')
              ? 'css'
              : 'json',
            sizeBytes: file.content.length,
            url: `memory://${buildId}/${file.name}`,
          })),
          previewUrl: `memory://${buildId}/index.html`,
          createdAt: new Date().toISOString(),
          completedAt: new Date().toISOString(),
        });
      } catch (error: any) {
        buildStatus = 'failed';
        await saveBuild({
          id: buildId,
          projectId,
          specVersionId: nextSpec.id,
          status: 'failed',
          target: nextSpec.build,
          steps: [{ id: 'build', name: 'Build app', status: 'failed', error: error?.message ?? 'Unknown error' }],
          logs: [
            ...buildLogs,
            {
              timestamp: new Date().toISOString(),
              level: 'error',
              message: error?.message ?? 'Build failed',
            },
          ],
          artifacts: [],
          errorSummary: error?.message ?? 'Build failed',
          createdAt: new Date().toISOString(),
          completedAt: new Date().toISOString(),
        });
        toast.error('Build failed', { description: error?.message ?? 'Unknown build error' });
      }
    }

    const updatedReadiness = persisted ? readinessScore(nextSpec) : computedReadiness;
    const assistantMessage: ChatMessage = {
      id: `assistant-${Date.now()}`,
      role: 'assistant',
      text: persisted
        ? 'Patch persisted. State refreshed and build triggered.'
        : 'Patch not persisted. State unchanged and build skipped.',
      patch,
      state: {
        persisted,
        readinessScore: updatedReadiness,
        blockerCount: (persisted ? computeReadiness(nextSpec) : spec.readiness).blockers.length,
        buildStatus,
        deployed: latestDeployment?.status === 'live',
      },
    };
    setChat(prev => [...prev, assistantMessage]);
    setBuilding(false);
    setPlanningStage('idle');
    setPlanningSpec(null);
  };

  const deployEnabled = latestBuild?.status === 'succeeded' && !deploying;

  const handleDeploy = async () => {
    if (!projectId || !latestBuild || latestBuild.status !== 'succeeded' || !spec) return;
    setDeploying(true);
    const deployment: DeploymentRecord = {
      id: `dep_${Date.now()}`,
      projectId,
      buildId: latestBuild.id,
      environment: 'production',
      status: 'live',
      yachtLabsUrl: `https://${spec.deployment.subdomain || spec.metadata.slug}.yacht-labs.app`,
      createdAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
    };

    try {
      await saveDeployment(deployment);
      toast.success('Deployment recorded', { description: deployment.yachtLabsUrl });
    } catch (error: any) {
      toast.error('Deployment failed', { description: error?.message ?? 'Unknown deploy error' });
    } finally {
      setDeploying(false);
    }
  };

  const handleSaveCheckpoint = async () => {
    if (!projectId || !lastVersion || !checkpointName.trim()) return;
    setSavingCheckpoint(true);
    try {
      await createCheckpoint({
        projectId,
        versionId: lastVersion.id,
        versionNumber: lastVersion.versionNumber,
        name: checkpointName.trim(),
      });
      toast.success('Checkpoint saved', {
        description: `Saved for v${lastVersion.versionNumber}`,
      });
      setCheckpointModalOpen(false);
      setCheckpointName('');
    } catch (error: any) {
      toast.error('Failed to save checkpoint', { description: error?.message ?? 'Unknown checkpoint error' });
    } finally {
      setSavingCheckpoint(false);
    }
  };

  return (
    <div className="h-screen grid grid-cols-12 bg-[#050505] text-white">
      <section className="col-span-3 border-r border-[#1a1a1a] flex flex-col min-h-0">
        <div className="p-4 border-b border-[#1a1a1a]">
          <h1 className="font-mono text-xs uppercase tracking-widest">Agent Chat</h1>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {chat.map(message => (
            <div key={message.id} className="bg-[#0c0c0c] border border-[#1f1f1f] rounded-lg p-3">
              <p className="text-[10px] font-mono uppercase tracking-widest text-[#888] mb-2">{message.role}</p>
              <p className="text-sm text-[#ddd]">{message.text}</p>
              {message.patch && (
                <pre className="mt-2 text-[11px] overflow-x-auto text-[#9cc9ff]">{JSON.stringify(message.patch, null, 2)}</pre>
              )}
              {message.state && (
                <pre className="mt-2 text-[11px] overflow-x-auto text-[#8dd4a5]">{JSON.stringify(message.state, null, 2)}</pre>
              )}
            </div>
          ))}
        </div>
        <div className="p-4 border-t border-[#1a1a1a] space-y-2">
          <textarea
            value={input}
            onChange={e => setInput(e.target.value)}
            placeholder="Describe the app to build..."
            className="w-full h-24 bg-[#0d0d0d] border border-[#222] rounded-lg p-3 text-sm text-white"
          />
          <button
            onClick={runTurn}
            disabled={building || saving || !input.trim()}
            className="w-full bg-[#0074D9] disabled:opacity-40 disabled:cursor-not-allowed rounded-lg py-2 text-xs font-mono uppercase tracking-widest"
          >
            {building ? 'Running turn…' : 'Send'}
          </button>
        </div>
      </section>

      <section className="col-span-6 flex flex-col min-h-0">
        <div className="p-4 border-b border-[#1a1a1a] flex items-center justify-between">
          <h2 className="font-mono text-xs uppercase tracking-widest">Live App Preview</h2>
          <div className="flex items-center gap-2">
            <span className="text-[10px] px-2 py-1 rounded-full bg-[#101720] border border-[#1d3d5d] text-[#8cc8ff] font-mono">
              v{activeSpec?.version ?? 1}
            </span>
            <span className="text-[10px] text-[#777] font-mono">
              {latestBuild?.status === 'succeeded' ? 'Preview is synced to latest build' : planningStatusCopy[planningStage]}
            </span>
          </div>
        </div>
        <div className="flex-1 p-4">
          {previewHtml ? (
            <iframe
              title="live-preview"
              srcDoc={previewHtml}
              className="w-full h-full bg-white rounded-lg border border-[#222]"
              sandbox="allow-scripts allow-forms allow-modals"
            />
          ) : (
            <div className="h-full border border-dashed border-[#333] rounded-lg flex flex-col items-center justify-center text-[#666] font-mono text-xs gap-3">
              <p className="text-[#9aa5b1]">{planningStatusCopy[planningStage]}</p>
              <p>{building ? 'System is preparing your app preview...' : 'Preview initializes as soon as planning starts.'}</p>
            </div>
          )}
        </div>
      </section>

      <section className="col-span-3 border-l border-[#1a1a1a] p-4 space-y-4 overflow-y-auto">
        <h2 className="font-mono text-xs uppercase tracking-widest">System State</h2>

        <div className="bg-[#0c0c0c] border border-[#1f1f1f] rounded-lg p-3">
          <p className="text-[10px] uppercase tracking-widest text-[#888] mb-1">Spec Status</p>
          <p className="text-sm text-[#ddd]">{specStatusLabel}</p>
          <p className="text-xs text-[#888] mt-1">Version: v{activeSpec?.version ?? 1}</p>
          <p className="text-xs text-[#888] mt-1">Last change: {lastChangeSummary}</p>
        </div>

        <div className="bg-[#0c0c0c] border border-[#1f1f1f] rounded-lg p-3">
          <p className="text-[10px] uppercase tracking-widest text-[#888] mb-1">Readiness</p>
          <p className="text-xl font-semibold">{computedReadiness}%</p>
          <p className="text-xs text-[#888] mt-1">{readiness.blockers.length} blockers</p>
          <ul className="mt-3 space-y-1">
            {planningReadinessItems.map((item) => (
              <li key={item.label} className="text-xs flex items-center justify-between">
                <span className="text-[#b8b8b8]">{item.label}</span>
                <span className={item.done ? 'text-[#7fe2a1]' : 'text-[#888]'}>{item.done ? 'Done' : 'Pending'}</span>
              </li>
            ))}
          </ul>
          {readiness.blockers.length > 0 && (
            <ul className="mt-3 space-y-1">
              {readiness.blockers.slice(0, 3).map((blocker) => (
                <li key={blocker} className="text-[11px] text-[#d1a56a]">• {blocker}</li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-[#0c0c0c] border border-[#1f1f1f] rounded-lg p-3 space-y-2">
          <p className="text-[10px] uppercase tracking-widest text-[#888] mb-1">Version Controls</p>
          <button
            onClick={() => undoLastChange().catch((error: any) => toast.error('Undo failed', { description: error?.message ?? 'Unknown undo error' }))}
            disabled={versions.length < 2}
            className="w-full bg-[#111] border border-[#333] disabled:opacity-40 disabled:cursor-not-allowed rounded-lg py-2 text-xs font-mono uppercase tracking-widest"
          >
            Undo
          </button>
          <button
            onClick={() => setHistoryOpen(true)}
            className="w-full bg-[#111] border border-[#333] rounded-lg py-2 text-xs font-mono uppercase tracking-widest"
          >
            Open history
          </button>
          <button
            onClick={() => setCheckpointModalOpen(true)}
            disabled={!lastVersion}
            className="w-full bg-[#111] border border-[#333] disabled:opacity-40 disabled:cursor-not-allowed rounded-lg py-2 text-xs font-mono uppercase tracking-widest"
          >
            Save checkpoint
          </button>
        </div>

        <div className="bg-[#0c0c0c] border border-[#1f1f1f] rounded-lg p-3">
          <p className="text-[10px] uppercase tracking-widest text-[#888] mb-1">Build</p>
          <p className="text-sm text-[#ddd]">{latestBuild?.status ?? 'idle'}</p>
          {latestBuild?.errorSummary && <p className="text-xs text-red-400 mt-1">{latestBuild.errorSummary}</p>}
        </div>

        <div className="bg-[#0c0c0c] border border-[#1f1f1f] rounded-lg p-3">
          <p className="text-[10px] uppercase tracking-widest text-[#888] mb-1">Deploy</p>
          <p className="text-sm text-[#ddd]">{latestDeployment?.status ?? 'not deployed'}</p>
          {latestDeployment?.yachtLabsUrl && (
            <a className="text-xs text-[#7ab8ff] break-all" href={latestDeployment.yachtLabsUrl} target="_blank" rel="noreferrer">
              {latestDeployment.yachtLabsUrl}
            </a>
          )}
          <button
            onClick={handleDeploy}
            disabled={!deployEnabled}
            className="mt-3 w-full bg-[#111] border border-[#333] disabled:opacity-40 disabled:cursor-not-allowed rounded-lg py-2 text-xs font-mono uppercase tracking-widest"
          >
            {deploying ? 'Deploying…' : 'Deploy latest build'}
          </button>
        </div>
      </section>

      {historyOpen && (
        <div className="fixed inset-0 bg-black/70 flex justify-end z-30">
          <div className="w-[420px] h-full bg-[#090909] border-l border-[#1f1f1f] p-4 overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-mono text-xs uppercase tracking-widest">Version history</h3>
              <button onClick={() => setHistoryOpen(false)} className="text-xs text-[#8f8f8f]">Close</button>
            </div>
            <div className="space-y-3">
              {versions.length === 0 ? (
                <p className="text-xs text-[#888]">Initializing spec</p>
              ) : (
                versions.map((version) => (
                  <div key={version.id} className="border border-[#1f1f1f] rounded-lg p-3">
                    <p className="text-xs text-[#d9d9d9] font-mono">v{version.versionNumber}</p>
                    <p className="text-[11px] text-[#8f8f8f] mt-1">{version.source?.planSummary ?? 'Snapshot saved'}</p>
                    <button
                      onClick={() => restoreVersion(version.id).then(() => {
                        toast.success(`Restored v${version.versionNumber}`);
                        setHistoryOpen(false);
                      }).catch((error: any) => toast.error('Restore failed', { description: error?.message ?? 'Unknown restore error' }))}
                      className="mt-2 w-full bg-[#101010] border border-[#313131] rounded-lg py-2 text-xs"
                    >
                      Restore
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {checkpointModalOpen && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-30">
          <div className="w-[360px] bg-[#090909] border border-[#1f1f1f] rounded-xl p-4">
            <h3 className="font-mono text-xs uppercase tracking-widest">Save checkpoint</h3>
            <p className="text-xs text-[#888] mt-2">Store a named restore point for the current version.</p>
            <input
              value={checkpointName}
              onChange={(event) => setCheckpointName(event.target.value)}
              placeholder="Checkpoint name"
              className="w-full mt-3 bg-[#101010] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm"
            />
            <div className="mt-4 flex items-center justify-end gap-2">
              <button onClick={() => setCheckpointModalOpen(false)} className="text-xs text-[#9a9a9a]">Cancel</button>
              <button
                onClick={handleSaveCheckpoint}
                disabled={savingCheckpoint || !checkpointName.trim()}
                className="bg-[#0074D9] disabled:opacity-40 disabled:cursor-not-allowed rounded-lg px-3 py-2 text-xs font-mono uppercase tracking-widest"
              >
                {savingCheckpoint ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
