import React, { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { useAppState } from '../context/AppStateContext';
import type { AppSpec, BuildLogEntry, BuildStep, DeploymentRecord } from '../lib/appSpec';
import { blankAppSpec, computeReadiness, normalizeSpec } from '../lib/appSpec';
import { runBuildPipeline } from '../lib/buildEngine';
import { createPreviewSrcDoc } from '../lib/previewRuntime';
import { applyPatches } from '../lib/specPatch';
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

function formatAssistantSummary(response: BuilderAgentSuccessResponse): string {
  return `${response.message.content} (${response.spec.readiness.blockers.length} blockers)`;
}

export default function Builder() {
  const { projectId } = useParams<{ projectId: string }>();
  const { spec, latestBuild, latestDeployment, patchSpecBatch, saveBuild, saveDeployment, saving } = useAppState();

  const [input, setInput] = useState('');
  const [chat, setChat] = useState<BuilderChatMessage[]>([]);
  const [previewHtml, setPreviewHtml] = useState<string>('');
  const [previewState, setPreviewState] = useState<BuilderPreviewState>('empty');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isBuilding, setIsBuilding] = useState(false);
  const [isDeploying, setIsDeploying] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [buildFailure, setBuildFailure] = useState<string | null>(null);
  const [lastPrompt, setLastPrompt] = useState<string>('');

  const readiness = useMemo(() => computeReadiness(spec), [spec]);
  const canRunBuild = readiness.score >= BUILDER_READINESS_THRESHOLD;
  const buildStatus = latestBuild?.status ?? (isBuilding ? 'building' : 'idle');


  useEffect(() => {
    if (previewState === 'empty' && spec) {
      setPreviewState('preview_ready');
    }
  }, [previewState, spec]);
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
      const message = payload.ok ? 'Spec request failed.' : payload.error.message;
      throw new Error(message);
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
      const payload = await requestSpec(prompt, spec);

      await patchSpecBatch(payload.patches, 'plan');

      pushChat({
        id: `assistant_${Date.now()}`,
        role: 'assistant',
        content: formatAssistantSummary(payload),
        createdAt: new Date().toISOString(),
      });

      setInput('');

      const fallbackSpec = normalizeSpec({
        id: `spec_${projectId}`,
        ...blankAppSpec(projectId, 'Untitled app'),
      } as AppSpec);
      const nextSpec = normalizeSpec(applyPatches(spec ?? fallbackSpec, payload.patches, 'plan'));

      if (payload.spec.readiness.score >= BUILDER_READINESS_THRESHOLD) {
        await runBuild(nextSpec, prompt);
      } else {
        setPreviewState('preview_ready');
      }

      toast.success('Builder turn complete', {
        description: `Spec v${payload.spec.version} • readiness ${payload.spec.readiness.score}%`,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Builder turn failed.';
      setInlineError(message);
      setPreviewState(spec ? 'preview_ready' : 'empty');
      pushChat({
        id: `assistant_error_${Date.now()}`,
        role: 'assistant',
        content: `Error: ${message}`,
        createdAt: new Date().toISOString(),
        error: true,
      });
      console.error('[Builder] handleSubmit failed:', error);
    } finally {
      setIsSubmitting(false);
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
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={onComposerKeyDown}
            placeholder="Describe the app to build..."
            className="w-full h-24 bg-[#0d0d0d] border border-[#222] rounded-lg p-3 text-sm text-white"
          />
          {inlineError && <p className="text-xs text-red-400">{inlineError}</p>}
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
          <p className="text-[10px] uppercase tracking-widest text-[#888] mb-1">Spec</p>
          <p className="text-sm text-[#ddd]">{spec ? spec.metadata.name : 'No spec'}</p>
          <p className="text-xs text-[#888] mt-1">Version: {spec?.version ?? 0}</p>
        </div>

        <div className="bg-[#0c0c0c] border border-[#1f1f1f] rounded-lg p-3">
          <p className="text-[10px] uppercase tracking-widest text-[#888] mb-1">Readiness</p>
          <p className="text-xl font-semibold">{readiness.score}%</p>
          <p className="text-xs text-[#888] mt-1">{readiness.blockers.length} blockers</p>
          {readiness.blockers.length > 0 && (
            <ul className="mt-2 space-y-1 text-xs text-[#f0b78a] list-disc pl-4">
              {readiness.blockers.map((blocker) => (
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
    </div>
  );
}
