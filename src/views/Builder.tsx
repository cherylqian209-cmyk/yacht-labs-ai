import React, { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { useAppState } from '../context/AppStateContext';
import type { WriteSpecRuntimeDiagnostic } from '../context/AppStateContext';
import type { AppSpec, BuildLogEntry, BuildStep, DeploymentRecord } from '../lib/appSpec';
import { computeReadiness, normalizeSpec } from '../lib/appSpec';
import { runBuildPipeline } from '../lib/buildEngine';
import {
  mapPermissionFailureToUserMessage,
  mapCreateSpecPersistenceError,
  type BuilderPermissionErrorCode,
} from '../lib/builderErrors';
import { createPreviewSrcDoc } from '../lib/previewRuntime';
import {
  BUILDER_READINESS_THRESHOLD,
  type BuilderAgentErrorResponse,
  type BuilderAgentSuccessResponse,
  type BuilderChatMessage,
  type BuilderPreviewState,
} from '../lib/builderAgent';

const buildSteps: BuildStep[] = [
  { id: 'validate', name: 'Validate spec', status: 'done' },
  { id: 'plan', name: 'Generate implementation plan', status: 'done' },
  { id: 'build', name: 'Build app', status: 'done' },
];

const previewLabels: Record<BuilderPreviewState, string> = {
  empty: 'No prompt yet',
  generating_spec: 'Generating spec',
  preview_ready: 'Preview ready',
  build_in_progress: 'Build in progress',
  build_failed: 'Build failed',
};


type BuilderRequestFailure = Error & {
  code?: string;
  failedStage?: string;
  hint?: string;
  diagnostics?: {
    projectId: string;
    userId: string | null;
    workspaceId: string | null;
    targetWriteDestination: string;
    operation: 'insert' | 'update' | 'upsert' | 'transaction';
    runtime: 'client' | 'server';
    databaseClient: string;
    payloadKeys: string[];
    dbErrorCode: string;
    dbErrorMessage: string;
    failingConstraint: string | null;
  };
};

function toBuilderRequestFailure(payload: BuilderAgentErrorResponse): BuilderRequestFailure {
  const error = new Error(payload.error.message) as BuilderRequestFailure;
  error.code = payload.error.code;
  error.failedStage = payload.error.failedStage;
  error.hint = payload.error.hint;
  return error;
}

function formatAssistantSummary(response: BuilderAgentSuccessResponse): string {
  return `${response.message.content} (${response.spec.readiness.blockers.length} blockers)`;
}

export default function Builder() {
  const { projectId } = useParams<{ projectId: string }>();
  const { spec, latestBuild, latestDeployment, createInitialSpec, patchSpecBatch, saveBuild, saveDeployment, saving } = useAppState();

  const [input, setInput] = useState('');
  const [chat, setChat] = useState<BuilderChatMessage[]>([]);
  const [previewHtml, setPreviewHtml] = useState<string>('');
  const [previewState, setPreviewState] = useState<BuilderPreviewState>('empty');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isBuilding, setIsBuilding] = useState(false);
  const [isDeploying, setIsDeploying] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [buildFailure, setBuildFailure] = useState<string | null>(null);
  const [writeSpecDiagnostic, setWriteSpecDiagnostic] = useState<WriteSpecRuntimeDiagnostic | null>(null);
  const [lastPrompt, setLastPrompt] = useState<string>('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [checkpointModalOpen, setCheckpointModalOpen] = useState(false);
  const [checkpointName, setCheckpointName] = useState('');
  const [savingCheckpoint, setSavingCheckpoint] = useState(false);
  const [optimisticSpec, setOptimisticSpec] = useState<AppSpec | null>(null);
  const [assistantReadinessHint, setAssistantReadinessHint] = useState<{ score: number; blockers: string[] } | null>(null);
  const [projectHeadHasCurrentSpec, setProjectHeadHasCurrentSpec] = useState(false);

  const versions: Array<{ id: string; versionNumber: number; source?: { planSummary?: string } }> = [];

  const activeSpec = spec ?? optimisticSpec;
  const readiness = useMemo(() => computeReadiness(spec), [spec]);
  const displayedReadinessScore = spec ? readiness.score : (assistantReadinessHint?.score ?? readiness.score);
  const displayedReadinessBlockers = spec ? readiness.blockers : (assistantReadinessHint?.blockers ?? readiness.blockers);
  const canRunBuild = displayedReadinessScore >= BUILDER_READINESS_THRESHOLD;
  const buildStatus = latestBuild?.status ?? (isBuilding ? 'building' : 'idle');
  const mode: 'create' | 'patch' = activeSpec ? 'patch' : 'create';
  const specStatusLabel = activeSpec ? (saving ? 'Saving spec…' : 'Spec loaded') : 'Ready to create spec';
  const lastChangeSummary = chat.length > 0
    ? new Date(chat[chat.length - 1].createdAt).toLocaleString()
    : 'No agent turns yet';
  const restoreVersion = async (_versionId: string): Promise<void> => {
    throw new Error('Version restore is not available in this view.');
  };
  const handleSaveCheckpoint = async (): Promise<void> => {
    setSavingCheckpoint(true);
    try {
      toast.info('Checkpointing is not available in this view.');
      setCheckpointModalOpen(false);
      setCheckpointName('');
    } finally {
      setSavingCheckpoint(false);
    }
  };


  useEffect(() => {
    if (previewState === 'empty' && activeSpec) {
      setPreviewState('preview_ready');
    }
  }, [previewState, activeSpec]);

  useEffect(() => {
    if (spec) {
      setOptimisticSpec(spec);
      setAssistantReadinessHint(null);
      setProjectHeadHasCurrentSpec(true);
    }
  }, [spec]);

  const logLifecycle = (stage: string, status: 'success' | 'failure', extra?: Record<string, unknown>) => {
    console.info('[builder.lifecycle]', { stage, status, ...(extra ?? {}) });
  };
  const pushChat = (message: BuilderChatMessage) => {
    setChat((prev) => [...prev, message]);
  };

  const requestSpec = async (prompt: string, currentSpec: AppSpec | null): Promise<BuilderAgentSuccessResponse> => {
    const response = await fetch('/api/builder/spec', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt, projectId, currentSpec }),
    });

    const payload = (await response.json()) as BuilderAgentSuccessResponse | BuilderAgentErrorResponse;
    if (!response.ok || !payload.ok) {
      if (!payload.ok) {
        throw toBuilderRequestFailure(payload);
      }
      throw new Error('Spec request failed.');
    }

    if (payload.diagnostics) {
      console.info('[Builder] createSpec diagnostics', payload.diagnostics);
    }

    return payload;
  };

  const runBuild = async (activeSpec: AppSpec, prompt: string): Promise<void> => {
    if (!projectId) throw new Error('Missing project id for build.');

    setIsBuilding(true);
    setPreviewState('build_in_progress');
    setBuildFailure(null);

    const buildId = `build_${Date.now()}`;
    const logs: BuildLogEntry[] = [
      {
        timestamp: new Date().toISOString(),
        level: 'info',
        message: 'Build triggered from Builder agent turn.',
      },
    ];

    try {
      const result = await runBuildPipeline(`${prompt}\n\nSpec summary: ${activeSpec.metadata.summary}`);
      const html = result.files.find((file) => file.name === 'index.html')?.content ?? '';
      if (html) {
        setPreviewHtml(createPreviewSrcDoc(html));
      }
      setPreviewState('preview_ready');

      await saveBuild({
        id: buildId,
        projectId,
        specVersionId: activeSpec.id,
        status: 'succeeded',
        target: activeSpec.build,
        steps: buildSteps,
        logs: [
          ...logs,
          {
            timestamp: new Date().toISOString(),
            level: 'info',
            message: `Build succeeded with ${result.files.length} generated files.`,
          },
        ],
        artifacts: result.files.map((file) => ({
          id: `artifact_${file.name}`,
          name: file.name,
          type: file.name.endsWith('.html')
            ? 'html'
            : file.name.endsWith('.css')
              ? 'css'
              : file.name.endsWith('.js')
                ? 'js'
                : 'json',
          sizeBytes: file.content.length,
          url: `memory://${buildId}/${file.name}`,
        })),
        previewUrl: `memory://${buildId}/index.html`,
        createdAt: new Date().toISOString(),
        completedAt: new Date().toISOString(),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Build failed unexpectedly.';
      setBuildFailure(message);
      setPreviewState('build_failed');
      console.error('[Builder] runBuild failed:', error);

      await saveBuild({
        id: buildId,
        projectId,
        specVersionId: activeSpec.id,
        status: 'failed',
        target: activeSpec.build,
        steps: [{ id: 'build', name: 'Build app', status: 'failed', error: message }],
        logs: [
          ...logs,
          {
            timestamp: new Date().toISOString(),
            level: 'error',
            message,
          },
        ],
        artifacts: [],
        errorSummary: message,
        createdAt: new Date().toISOString(),
        completedAt: new Date().toISOString(),
      });

      throw error;
    } finally {
      setIsBuilding(false);
    }
  };

  const handleSubmit = async (): Promise<void> => {
    const prompt = input.trim();
    if (!prompt || !projectId || isSubmitting) return;

    setInlineError(null);
    setWriteSpecDiagnostic(null);
    setIsSubmitting(true);
    setPreviewState('generating_spec');
    setLastPrompt(prompt);

    const optimisticUserMessage: BuilderChatMessage = {
      id: `user_${Date.now()}`,
      role: 'user',
      content: prompt,
      createdAt: new Date().toISOString(),
    };
    pushChat(optimisticUserMessage);

    try {
      const payload = await requestSpec(prompt, activeSpec);

      if (activeSpec === null) {
        if (payload.mode !== 'create') {
          throw new Error('Builder mode mismatch: expected create mode for spec-less project.');
        }
        logLifecycle('create_spec', 'success', { mode: payload.mode });
        try {
          const diagnostic = await createInitialSpec(payload.specDocument, 'plan');
          setWriteSpecDiagnostic(diagnostic);
          setOptimisticSpec(normalizeSpec(payload.specDocument));
          setProjectHeadHasCurrentSpec(true);
          logLifecycle('persist_spec', 'success', { env: diagnostic.writeEnvironment, sdk: diagnostic.sdkType });
          logLifecycle('persist_project_head/current_spec', 'success', { targetPath: diagnostic.targetPath });
          logLifecycle('switch_mode_from_create_to_patch', 'success');
        } catch (persistError) {
          logLifecycle('persist_spec', 'failure');
          const mapped = mapCreateSpecPersistenceError(persistError);
          const withCode = new Error(mapped.message) as BuilderRequestFailure;
          withCode.code = mapped.code;
          withCode.failedStage = mapped.failedStage;
          withCode.hint = mapped.hint;
          withCode.diagnostics = mapped.diagnostics;
          throw withCode;
        }
      } else {
        if (payload.mode !== 'patch') {
          throw new Error('Builder mode mismatch: expected patch mode for existing spec.');
        }
        if (!payload.patches) {
          throw new Error('Patch mode response missing patches.');
        }
        await patchSpecBatch(payload.patches, 'plan');
        logLifecycle('persist_spec', 'success', { mode: payload.mode });
      }

      setAssistantReadinessHint({
        score: payload.spec.readiness.score,
        blockers: payload.spec.readiness.blockers,
      });
      logLifecycle('compute_readiness', 'success', {
        score: payload.spec.readiness.score,
        blockers: payload.spec.readiness.blockers.length,
      });
      logLifecycle('update_right_rail_state', 'success', {
        mode: activeSpec === null ? 'patch' : mode,
        specExists: true,
      });

      pushChat({
        id: `assistant_${Date.now()}`,
        role: 'assistant',
        content: formatAssistantSummary(payload),
        createdAt: new Date().toISOString(),
      });

      setInput('');

      const nextSpec = normalizeSpec(payload.specDocument);

      if (payload.spec.readiness.score >= BUILDER_READINESS_THRESHOLD) {
        logLifecycle('start_preview_build', 'success', { readiness: payload.spec.readiness.score });
        void runBuild(nextSpec, prompt)
          .then(() => logLifecycle('finish_preview_build', 'success'))
          .catch((buildError) => {
            logLifecycle('fail_preview_build', 'failure', {
              error: buildError instanceof Error ? buildError.message : String(buildError),
            });
          });
      } else {
        setPreviewState('preview_ready');
        logLifecycle('finish_preview_build', 'success', { skipped: true });
      }

      toast.success('Builder turn complete', {
        description: `Spec v${payload.spec.version} • readiness ${payload.spec.readiness.score}%`,
      });
    } catch (error) {
      const maybe = error as BuilderRequestFailure;
      const message = maybe?.code
        ? mapPermissionFailureToUserMessage(maybe.code as BuilderPermissionErrorCode)
        : (error instanceof Error ? error.message : 'Builder turn failed.');
      const diagnostics = maybe?.diagnostics;
      const detailedMessage = diagnostics
        ? `${message} (table: ${diagnostics.targetWriteDestination}, op: ${diagnostics.operation}, stage: ${maybe.failedStage ?? 'persist_spec'})`
        : message;
      setInlineError(maybe?.hint ? `${detailedMessage} — ${maybe.hint}` : detailedMessage);
      if (maybe?.code) {
        console.error('[Builder] permission failure', {
          code: maybe.code,
          failedStage: maybe.failedStage,
          hint: maybe.hint,
          diagnostics: maybe.diagnostics,
        });
      }
      setPreviewState(activeSpec ? 'preview_ready' : 'empty');
      setInput('');
      logLifecycle('fail_preview_build', 'failure', { duringSubmit: true });
      console.error('[Builder] handleSubmit failed:', error);
    } finally {
      setIsSubmitting(false);
      logLifecycle('clear_pending_submit', 'success', { isSubmitting: false });
    }
  };

  const onComposerKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void handleSubmit();
    }
  };

  const handleDeploy = async () => {
    if (!projectId || !latestBuild || latestBuild.status !== 'succeeded' || !spec || isDeploying) return;
    setIsDeploying(true);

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
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown deploy error';
      setInlineError(message);
      console.error('[Builder] deployment failed:', error);
      toast.error('Deployment failed', { description: message });
    } finally {
      setIsDeploying(false);
    }
  };

  const deployEnabled = latestBuild?.status === 'succeeded' && !isDeploying;

  return (
    <div className="h-screen grid grid-cols-12 bg-[#050505] text-white">
      <section className="col-span-3 border-r border-[#1a1a1a] flex flex-col min-h-0">
        <div className="p-4 border-b border-[#1a1a1a]">
          <h1 className="font-mono text-xs uppercase tracking-widest">Agent Chat</h1>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {chat.map((message) => (
            <div
              key={message.id}
              className={`border rounded-lg p-3 ${message.error ? 'bg-[#1a0d0d] border-[#5c1f1f]' : 'bg-[#0c0c0c] border-[#1f1f1f]'}`}
            >
              <p className="text-[10px] font-mono uppercase tracking-widest text-[#888] mb-2">{message.role}</p>
              <p className="text-sm text-[#ddd] whitespace-pre-wrap">{message.content}</p>
            </div>
          ))}
        </div>
        <form
          className="p-4 border-t border-[#1a1a1a] space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            void handleSubmit();
          }}
        >
          <textarea
            value={input}
            onChange={(event) => {
              setInput(event.target.value);
              if (inlineError) setInlineError(null);
            }}
            onKeyDown={onComposerKeyDown}
            placeholder="Describe the app to build..."
            className="w-full h-24 bg-[#0d0d0d] border border-[#222] rounded-lg p-3 text-sm text-white"
          />
          {inlineError && <p className="text-xs text-red-400">{inlineError}</p>}
          {writeSpecDiagnostic && (
            <p className="text-xs text-[#8ecbff] font-mono">
              write_spec_record diagnostic: env={writeSpecDiagnostic.writeEnvironment}, sdk={writeSpecDiagnostic.sdkType}, target={writeSpecDiagnostic.targetPath}, permission={writeSpecDiagnostic.permissionMode}
            </p>
          )}
          <p className="text-[10px] text-[#7a7a7a] font-mono">
            mode={mode} sending={String(isSubmitting)} specExists={String(Boolean(activeSpec))} projectHeadHasCurrentSpec={String(projectHeadHasCurrentSpec || Boolean(activeSpec))} readinessSource={spec ? 'spec' : (assistantReadinessHint ? 'assistant' : 'project')} previewBuildStatus={isBuilding ? 'running' : (buildFailure ? 'failed' : (previewState === 'preview_ready' ? 'success' : 'idle'))}
          </p>
          <button
            type="submit"
            disabled={isSubmitting || saving || !input.trim()}
            className="w-full bg-[#0074D9] disabled:opacity-40 disabled:cursor-not-allowed rounded-lg py-2 text-xs font-mono uppercase tracking-widest"
          >
            {isSubmitting ? 'Sending…' : 'Send'}
          </button>
        </form>
      </section>

      <section className="col-span-6 flex flex-col min-h-0">
        <div className="p-4 border-b border-[#1a1a1a] flex items-center justify-between">
          <h2 className="font-mono text-xs uppercase tracking-widest">Live App Preview</h2>
          <span className="text-[10px] text-[#777] font-mono">{previewLabels[previewState]}</span>
        </div>
        <div className="flex-1 p-4">
          {previewState === 'empty' && (
            <div className="h-full border border-dashed border-[#333] rounded-lg flex items-center justify-center text-[#666] font-mono text-xs">
              Start by sending a prompt to generate your spec.
            </div>
          )}

          {previewState === 'generating_spec' && (
            <div className="h-full border border-[#333] rounded-lg flex items-center justify-center text-[#9cc9ff] font-mono text-xs">
              Generating structured spec…
            </div>
          )}

          {previewState === 'build_in_progress' && (
            <div className="h-full border border-[#333] rounded-lg flex items-center justify-center text-[#9cc9ff] font-mono text-xs">
              Building preview artifacts…
            </div>
          )}

          {previewState === 'build_failed' && (
            <div className="h-full border border-[#5c1f1f] rounded-lg flex flex-col items-center justify-center text-[#ff8f8f] font-mono text-xs gap-3">
              <p>Build failed: {buildFailure ?? 'Unknown build error'}</p>
              <button
                onClick={() => {
                  if (spec && lastPrompt) {
                    void runBuild(spec, lastPrompt);
                  }
                }}
                className="px-3 py-1 border border-[#ff8f8f] rounded"
                disabled={!spec || !lastPrompt}
              >
                Retry build
              </button>
            </div>
          )}

          {previewState === 'preview_ready' && (
            previewHtml ? (
              <iframe
                title="live-preview"
                srcDoc={previewHtml}
                className="w-full h-full bg-white rounded-lg border border-[#222]"
                sandbox="allow-scripts allow-forms allow-modals"
              />
            ) : (
              <div className="h-full border border-[#333] rounded-lg p-6 text-[#8ab8ff] font-mono text-xs">
                Spec generated successfully. Build will run automatically once readiness reaches {BUILDER_READINESS_THRESHOLD}%.
              </div>
            )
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
          <p className="text-xl font-semibold">{displayedReadinessScore}%</p>
          <p className="text-xs text-[#888] mt-1">{displayedReadinessBlockers.length} blockers</p>
          {displayedReadinessBlockers.length > 0 && (
            <ul className="mt-2 space-y-1 text-xs text-[#f0b78a] list-disc pl-4">
              {displayedReadinessBlockers.map((blocker) => (
                <li key={blocker}>{blocker}</li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-[#0c0c0c] border border-[#1f1f1f] rounded-lg p-3">
          <p className="text-[10px] uppercase tracking-widest text-[#888] mb-1">Build</p>
          <p className="text-sm text-[#ddd]">{canRunBuild ? buildStatus : 'ready gate locked'}</p>
          {!canRunBuild && (
            <p className="text-xs text-[#888] mt-1">Needs ≥ {BUILDER_READINESS_THRESHOLD}% readiness</p>
          )}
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
            {isDeploying ? 'Deploying…' : 'Deploy latest build'}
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
