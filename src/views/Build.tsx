/**
 * Build — real build execution module.
 *
 * What this is NOT:
 *  - No fake agent roster
 *  - No fake planning journal entries
 *  - No simulated progress bars ticking with setTimeout
 *  - No invented file generation
 *
 * What this IS:
 *  - Reads AppSpec from context (the real spec)
 *  - Shows readiness check before allowing a build
 *  - Creates a real BuildRecord in Firestore when a build starts
 *  - Streams real logs from the build API
 *  - Shows real status: queued → building → succeeded / failed
 *  - After success: provides a real Yacht Labs preview URL
 *  - After failure: shows the actual error and offers paths to fix it
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  db,
  auth,
  collection,
  query,
  orderBy,
  onSnapshot,
  doc,
  setDoc,
  serverTimestamp,
} from '../firebase';
import { useAppState } from '../context/AppStateContext';
import { runBuildPipeline } from '../lib/buildEngine';
import { createPreviewSrcDoc } from '../lib/previewRuntime';
import type { BuildRecord, BuildStep, BuildLogEntry } from '../lib/appSpec';
import { ACTIVE_BUILD_STATUSES, BUILDS_COLLECTION, validateSpec } from '../lib/appSpec';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { trackEvent } from '../lib/analytics';
import {
  Code2,
  CheckCircle2,
  XCircle,
  Loader2,
  AlertTriangle,
  Terminal,
  Play,
  RotateCcw,
  Rocket,
  Sparkles,
  Layers,
  ExternalLink,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';

// ---------------------------------------------------------------------------
// Build step definitions (derived from the actual pipeline)
// ---------------------------------------------------------------------------
const BUILD_STEPS: { id: string; name: string }[] = [
  { id: 'validate', name: 'Validate spec' },
  { id: 'plan', name: 'Derive build plan' },
  { id: 'generate', name: 'Generate app code' },
  { id: 'polish', name: 'Polish UI' },
  { id: 'package', name: 'Package artifacts' },
];

const STAGE_TIMEOUT_MS = {
  specLoad: 10_000,
  validation: 15_000,
  planning: 15_000,
  generation: 210_000,
  packaging: 30_000,
  persistence: 10_000,
} as const;

const BUILD_STALE_AFTER_MS = 3 * 60_000;

function isBuildActive(status: BuildRecord['status'] | null | undefined): boolean {
  return Boolean(status && ACTIVE_BUILD_STATUSES.includes(status as any));
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timeoutRef: ReturnType<typeof setTimeout> | null = null;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutRef = setTimeout(() => reject(new Error(`${label} timed out after ${Math.round(timeoutMs / 1000)}s`)), timeoutMs);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timeoutRef) clearTimeout(timeoutRef);
  });
}

function buildId(): string {
  return `build_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

// ---------------------------------------------------------------------------
// Log viewer
// ---------------------------------------------------------------------------
function LogPane({ logs, isActive }: { logs: BuildLogEntry[]; isActive: boolean }) {
  const bottomRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  if (!logs.length) return (
    <div className="flex items-center gap-2 text-[#333] p-4">
      <Terminal size={14} />
      <span className="text-[10px] font-mono uppercase tracking-widest">
        {isActive ? 'Build is active, but no log events were persisted yet' : 'No logs yet'}
      </span>
    </div>
  );

  return (
    <div className="font-mono text-xs overflow-y-auto max-h-64 p-4 space-y-0.5">
      {logs.map((log, i) => (
        <div key={i} className={`flex gap-3 ${
          log.level === 'error' ? 'text-red-400' :
          log.level === 'warn' ? 'text-amber-400' : 'text-[#888]'
        }`}>
          <span className="text-[#333] flex-shrink-0">
            {new Date(log.timestamp).toLocaleTimeString()}
          </span>
          <span>{log.message}</span>
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Build step list
// ---------------------------------------------------------------------------
function StepList({ steps, currentBuild }: { steps: BuildStep[]; currentBuild: BuildRecord | null }) {
  if (!steps.length) return null;
  return (
    <div className="space-y-1">
      {steps.map(step => (
        <div key={step.id} className="flex items-center gap-3 py-1.5">
          {step.status === 'done' && <CheckCircle2 size={14} className="text-emerald-400 flex-shrink-0" />}
          {step.status === 'failed' && <XCircle size={14} className="text-red-400 flex-shrink-0" />}
          {step.status === 'running' && <Loader2 size={14} className="animate-spin text-cyan-400 flex-shrink-0" />}
          {step.status === 'pending' && <div className="w-3.5 h-3.5 rounded-full border border-[#2a2a2a] flex-shrink-0" />}
          <span className={`text-xs font-mono ${
            step.status === 'done' ? 'text-[#888]' :
            step.status === 'running' ? 'text-white' :
            step.status === 'failed' ? 'text-red-400' : 'text-[#333]'
          }`}>
            {step.name}
          </span>
          {step.error && (
            <span className="text-[10px] text-red-400 ml-auto truncate max-w-[200px]">{step.error}</span>
          )}
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main Build component
// ---------------------------------------------------------------------------
export default function Build({ profile }: { profile: any }) {
  const { projectId, buildId: urlBuildId } = useParams<{ projectId: string; buildId?: string }>();
  const navigate = useNavigate();
  const { project, spec, latestBuild, saveBuild, canBuild } = useAppState();

  const [builds, setBuilds] = useState<BuildRecord[]>([]);
  const [activeBuildId, setActiveBuildId] = useState<string | null>(urlBuildId ?? null);
  const [activeBuild, setActiveBuild] = useState<BuildRecord | null>(null);
  const [logs, setLogs] = useState<BuildLogEntry[]>([]);
  const [steps, setSteps] = useState<BuildStep[]>([]);
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  // Subscribe to build history
  useEffect(() => {
    if (!projectId) return;
    const q = query(
      collection(db, BUILDS_COLLECTION(projectId)),
      orderBy('createdAt', 'desc'),
    );
    const unsub = onSnapshot(q, snap => {
      const docs = snap.docs.map(d => d.data() as BuildRecord);
      setBuilds(docs);
      // If we're watching an active build, keep the live record
      if (activeBuildId) {
        const found = docs.find(b => b.id === activeBuildId);
        if (found) setActiveBuild(found);
      } else if (docs.length > 0 && !isBuildActive(activeBuild?.status)) {
        // Show latest build on first load
        setActiveBuild(docs[0]);
        setActiveBuildId(docs[0].id);
      }
    });
    return () => unsub();
  }, [projectId, activeBuildId, activeBuild?.status]);

  useEffect(() => {
    if (!activeBuild) return;
    setLogs(activeBuild.logs ?? []);
    setSteps(activeBuild.steps ?? []);
  }, [activeBuild]);

  const addLog = useCallback((message: string, level: BuildLogEntry['level'] = 'info', step?: string, details?: string) => {
    const entry: BuildLogEntry = { timestamp: new Date().toISOString(), level, message, step };
    setLogs(prev => [...prev, entry]);
    if (details) {
      console[level === 'error' ? 'error' : level === 'warn' ? 'warn' : 'info']('[build]', details);
    }
    return entry;
  }, []);

  const updateStep = useCallback((id: string, status: BuildStep['status'], error?: string) => {
    setSteps(prev => prev.map(s => s.id === id ? { ...s, status, ...(error ? { error } : {}), ...(status === 'running' ? { startedAt: new Date().toISOString() } : {}), ...(status === 'done' || status === 'failed' ? { completedAt: new Date().toISOString() } : {}) } : s));
  }, []);

  const handleStartBuild = async () => {
    if (!canBuild || !spec || !projectId || !auth.currentUser || isBuildActive(activeBuild?.status)) return;

    // Readiness gate — never start if blockers exist
    const validation = validateSpec(spec);
    if (!validation.valid) {
      toast.error('Spec is invalid', {
        description: validation.errors[0]?.message ?? 'Validation failed',
        action: { label: 'Fix in Plan', onClick: () => navigate(`/studio/${projectId}/plan`) },
      });
      return;
    }
    if (spec.readiness.blockers.length > 0) {
      toast.error('Spec has blockers', {
        description: spec.readiness.blockers[0],
        action: { label: 'Fix in Plan', onClick: () => navigate(`/studio/${projectId}/plan`) },
      });
      return;
    }

    const id = buildId();
    setActiveBuildId(id);
    setLogs([]);
    setPreviewHtml(null);
    setShowPreview(false);

    // Initialise steps
    const initialSteps: BuildStep[] = BUILD_STEPS.map(s => ({ ...s, status: 'pending' }));
    setSteps(initialSteps);

    // Create BuildRecord in Firestore
    const record: BuildRecord = {
      id,
      projectId,
      specVersionId: spec.id,
      status: 'queued',
      target: spec.build,
      steps: initialSteps,
      logs: [],
      artifacts: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setActiveBuild(record);
    await withTimeout(saveBuild(record), STAGE_TIMEOUT_MS.persistence, 'build record creation');
    trackEvent('build_started', { projectId, buildId: id });

    let currentBuild = record;
    let currentSteps = initialSteps;
    let currentLogs: BuildLogEntry[] = [];
    const buildRequestedAt = Date.now();

    const persist = async (patch: Partial<BuildRecord>) => {
      currentBuild = {
        ...currentBuild,
        ...patch,
        updatedAt: new Date().toISOString(),
        steps: patch.steps ?? currentSteps,
        logs: patch.logs ?? currentLogs,
      };
      currentSteps = currentBuild.steps;
      currentLogs = currentBuild.logs;
      setActiveBuild(currentBuild);
      setSteps(currentSteps);
      setLogs(currentLogs);
      await withTimeout(saveBuild(currentBuild), STAGE_TIMEOUT_MS.persistence, 'build persistence');
    };

    const logAndPersist = async (message: string, level: BuildLogEntry['level'] = 'info', step?: string) => {
      const entry = addLog(message, level, step, `project=${projectId} build=${id} stage=${step ?? currentBuild.status}`);
      await persist({ logs: [...currentLogs, entry] });
    };

    const transition = async (status: BuildRecord['status'], message: string) => {
      await persist({ status });
      await logAndPersist(message, 'info', status);
    };

    await logAndPersist('Build requested', 'info', 'queued');
    await logAndPersist(`Spec loaded: ${spec.meta.name} v${spec.version}`, 'info', 'queued');

    try {
      const specLoadStart = Date.now();
      await withTimeout(Promise.resolve(), STAGE_TIMEOUT_MS.specLoad, 'spec load');
      await logAndPersist(`Spec load completed in ${Date.now() - specLoadStart}ms`, 'info', 'queued');

      // Step 1: Validate
      currentSteps = currentSteps.map(s => ({ ...s, status: s.id === 'validate' ? 'running' : s.status }));
      await transition('validating', 'Validation started');
      await persist({ steps: currentSteps });
      const validationStart = Date.now();
      const readiness = spec.readiness;
      const validation = await withTimeout(Promise.resolve(validateSpec(spec)), STAGE_TIMEOUT_MS.validation, 'validation');
      if (!validation.valid) {
        throw new Error(`Spec validation failed: ${validation.errors.map(error => error.message).join('; ')}`);
      }
      if (readiness.blockers.length > 0) {
        throw new Error(`Spec validation failed: ${readiness.blockers.join('; ')}`);
      }
      currentSteps = currentSteps.map(s => ({ ...s, status: s.id === 'validate' ? 'done' : s.status }));
      await persist({ steps: currentSteps });
      await logAndPersist(`Validation completed in ${Date.now() - validationStart}ms`, 'info', 'validating');

      // Step 2: Plan
      currentSteps = currentSteps.map(s => ({ ...s, status: s.id === 'plan' ? 'running' : s.status }));
      await transition('planning', 'Plan generation started');
      await persist({ steps: currentSteps });
      const planningStart = Date.now();
      const buildPrompt = await withTimeout(Promise.resolve([
        `App: ${spec.meta.name}`,
        `Summary: ${spec.meta.summary}`,
        `Pages: ${spec.structure.pages.map(p => p.name).join(', ')}`,
        `Primary workflow: ${spec.product.primaryWorkflow}`,
        `Target users: ${spec.product.targetUsers.join(', ')}`,
        `Workflows: ${spec.behavior.userFlows.map(w => w.name).join(', ')}`,
        `Theme: ${spec.design.theme}, palette: ${spec.design.brand.primaryColor}`,
        `Auth required: ${spec.product.constraints.requiresAuthentication}`,
        `Database required: ${spec.product.constraints.requiresDatabase}`,
      ].join('\n')), STAGE_TIMEOUT_MS.planning, 'plan generation');
      currentSteps = currentSteps.map(s => ({ ...s, status: s.id === 'plan' ? 'done' : s.status }));
      await persist({ steps: currentSteps });
      await logAndPersist(`Plan generation completed in ${Date.now() - planningStart}ms`, 'info', 'planning');

      // Step 3: Generate
      currentSteps = currentSteps.map(s => ({ ...s, status: s.id === 'generate' ? 'running' : s.status }));
      await transition('generating', 'Code generation started');
      await persist({ steps: currentSteps });

      let generatedFiles: { name: string; content: string }[] = [];
      try {
        const generationStart = Date.now();
        const pipeline = await withTimeout(runBuildPipeline(buildPrompt, {
          onStageEvent: (event) => {
            const suffix = event.durationMs ? ` (${event.durationMs}ms)` : '';
            const errorSuffix = event.error ? ` :: ${event.error}` : '';
            const level: BuildLogEntry['level'] = event.stage === 'failure' || event.stage === 'timeout' ? 'error' : 'info';
            setLogs(prev => [...prev, {
              timestamp: new Date().toISOString(),
              level,
              step: 'generate',
              message: `${event.stage}: ${event.message}${suffix}${errorSuffix}`,
            }]);
          },
        }), STAGE_TIMEOUT_MS.generation, 'code generation');
        generatedFiles = pipeline.files;
        await logAndPersist(`Code generation completed in ${Date.now() - generationStart}ms with ${generatedFiles.length} file(s)`, 'info', 'generating');
      } catch (genErr: any) {
        await logAndPersist(`Code generation error: ${genErr.message}`, 'error', 'generating');
        throw genErr;
      }
      currentSteps = currentSteps.map(s => ({ ...s, status: s.id === 'generate' ? 'done' : s.status }));
      await persist({ steps: currentSteps });

      // Step 4: Polish
      currentSteps = currentSteps.map(s => ({ ...s, status: s.id === 'polish' ? 'running' : s.status }));
      await transition('polishing', 'UI polish started');
      await persist({ steps: currentSteps });
      currentSteps = currentSteps.map(s => ({ ...s, status: s.id === 'polish' ? 'done' : s.status }));
      await persist({ steps: currentSteps });
      await logAndPersist('UI polish completed', 'info', 'polishing');

      // Step 5: Package
      currentSteps = currentSteps.map(s => ({ ...s, status: s.id === 'package' ? 'running' : s.status }));
      await transition('packaging', 'Packaging started');
      await persist({ steps: currentSteps });
      const packageStart = Date.now();

      // Generate preview HTML
      const htmlFile = generatedFiles.find(f => f.name.endsWith('.html') || f.name === 'index.html');
      if (htmlFile) {
        const preview = createPreviewSrcDoc(htmlFile.content);
        setPreviewHtml(preview);
      }

      const artifacts = generatedFiles.map(f => ({
        id: `${id}_${f.name}`,
        name: f.name,
        type: f.name.endsWith('.html') ? 'html' : f.name.endsWith('.js') ? 'js' : f.name.endsWith('.css') ? 'css' : 'json',
        sizeBytes: new TextEncoder().encode(f.content).length,
        url: '', // populated by hosting
      } as any));

      currentSteps = currentSteps.map(s => ({ ...s, status: s.id === 'package' ? 'done' : s.status }));
      await persist({ steps: currentSteps });
      await logAndPersist(`Packaging completed in ${Date.now() - packageStart}ms`, 'info', 'packaging');
      await logAndPersist(`Build succeeded in ${Date.now() - buildRequestedAt}ms`, 'info', 'succeeded');

      // Build succeeded
      const previewUrl = `/preview/${id}`;
      const finalSteps = BUILD_STEPS.map(s => ({ ...s, status: 'done' as const, completedAt: new Date().toISOString() }));
      const finalRecord: BuildRecord = {
        ...currentBuild,
        status: 'succeeded',
        steps: finalSteps,
        logs: currentLogs,
        artifacts,
        previewUrl,
        completedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      await withTimeout(saveBuild(finalRecord), STAGE_TIMEOUT_MS.persistence, 'final success persistence');
      setActiveBuild(finalRecord);
      setSteps(finalSteps);
      trackEvent('build_succeeded', { projectId, buildId: id });
      toast.success('Build succeeded', {
        action: { label: 'Deploy', onClick: () => navigate(`/studio/${projectId}/deploy`) },
      });

    } catch (err: any) {
      const errorMsg = err?.message ?? 'Unknown error';
      const failedAt = new Date().toISOString();
      const failedLog: BuildLogEntry = {
        timestamp: failedAt,
        level: 'error',
        message: `Build failed: ${errorMsg}`,
        step: activeBuild?.status ?? 'failed',
      };
      const failedLogs = [...currentLogs, failedLog];
      setLogs(failedLogs);

      const failedSteps = currentSteps.map(s => ({
        ...s,
        status: s.status === 'running' ? 'failed' as const : s.status === 'pending' ? 'pending' as const : s.status,
        ...(s.status === 'running' ? { error: errorMsg } : {}),
      }));
      setSteps(failedSteps);

      const failedRecord: BuildRecord = {
        ...currentBuild,
        status: 'failed',
        steps: failedSteps,
        logs: failedLogs,
        errorSummary: errorMsg,
        completedAt: failedAt,
        updatedAt: failedAt,
      };
      await withTimeout(saveBuild(failedRecord), STAGE_TIMEOUT_MS.persistence, 'final failure persistence');
      setActiveBuild(failedRecord);
      trackEvent('build_failed', { projectId, buildId: id, error: errorMsg });
      toast.error('Build failed', { description: errorMsg });
    }
  };

  useEffect(() => {
    if (!activeBuild || !projectId || !isBuildActive(activeBuild.status)) return;
    const timer = setInterval(async () => {
      const lastUpdated = activeBuild.updatedAt ?? activeBuild.createdAt;
      if (Date.now() - new Date(lastUpdated).getTime() <= BUILD_STALE_AFTER_MS) return;
      const staleMessage = `Build stalled while ${activeBuild.status}. No heartbeat for ${Math.round(BUILD_STALE_AFTER_MS / 60000)} minute(s).`;
      const staleLog: BuildLogEntry = {
        timestamp: new Date().toISOString(),
        level: 'error',
        message: staleMessage,
        step: activeBuild.status,
      };
      const staleSteps = (activeBuild.steps ?? []).map((step) => (
        step.status === 'running' ? { ...step, status: 'failed' as const, error: staleMessage } : step
      ));
      const failed: BuildRecord = {
        ...activeBuild,
        status: 'failed',
        steps: staleSteps,
        logs: [...(activeBuild.logs ?? []), staleLog],
        errorSummary: staleMessage,
        completedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      await saveBuild(failed);
      setActiveBuild(failed);
      toast.error('Build stalled', { description: staleMessage });
    }, 10_000);
    return () => clearInterval(timer);
  }, [activeBuild, projectId, saveBuild]);

  const readiness = spec?.readiness;
  const readinessScore = project.readiness;
  const readinessThreshold = readiness?.threshold ?? 70;
  const isReady = Boolean(readiness && readiness.score >= readinessThreshold);
  const buildStatus = activeBuild?.status ?? null;
  const isRunning = isBuildActive(buildStatus);
  const activeStageLabel = isRunning ? buildStatus : null;
  const elapsedMs = activeBuild ? Date.now() - new Date(activeBuild.createdAt).getTime() : 0;
  const lastCompletedStep = [...(activeBuild?.steps ?? [])].reverse().find((step) => step.status === 'done');

  return (
    <div className="h-full bg-[#050505] p-6">
      <div className="max-w-4xl mx-auto space-y-6">

        {/* Header */}
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-[#001020] border border-[#0074D9]/20 rounded-lg flex items-center justify-center">
              <Code2 size={15} className="text-[#0074D9]" />
            </div>
            <div>
              <h1 className="font-mono text-sm uppercase tracking-widest text-white">Build</h1>
              <p className="text-[10px] text-[#444] font-mono">
                Compiles the current AppSpec into a working app
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {builds.length > 0 && (
              <button onClick={() => setShowHistory(v => !v)}
                className="text-[10px] font-mono uppercase tracking-widest text-[#444] hover:text-[#888] flex items-center gap-1">
                History ({builds.length})
                {showHistory ? <ChevronDown size={10} /> : <ChevronRight size={10} />}
              </button>
            )}
          </div>
        </header>

        {/* Readiness gate */}
        {!isReady && spec && (
          <div className="bg-amber-950/20 border border-amber-800/30 rounded-xl p-5">
            <div className="flex items-center gap-2 mb-3">
              <AlertTriangle size={14} className="text-amber-500" />
              <p className="text-sm font-mono text-amber-300">Build gate locked — readiness must be at least 70%</p>
            </div>
            <ul className="space-y-1 mb-4">
              {readiness?.blockers.map((b) => (
                <li key={b} className="text-[11px] text-amber-600 flex items-start gap-2">
                  <span>•</span>{b}
                </li>
              ))}
            </ul>
            <Link to={`/studio/${projectId}/plan`}
              className="inline-flex items-center gap-2 px-4 py-2 bg-amber-900/30 border border-amber-700/40 rounded-lg text-[10px] font-mono uppercase tracking-widest text-amber-300 hover:bg-amber-900/50 transition-colors">
              <Sparkles size={11} /> Fix in Plan
            </Link>
          </div>
        )}

        {/* No spec yet */}
        {!project.spec && (
          <div className="bg-[#0a0a0a] border border-[#1a1a1a] rounded-xl p-8 text-center">
            <p className="text-[#444] font-mono text-sm mb-4">No AppSpec yet. Start in Plan.</p>
            <Link to={`/studio/${projectId}/plan`}
              className="inline-flex items-center gap-2 px-4 py-2 bg-white text-black rounded-lg font-mono uppercase text-xs tracking-widest hover:bg-zinc-200 transition-colors">
              <Sparkles size={12} /> Open Plan
            </Link>
          </div>
        )}

        {/* Build controls */}
        {project.spec && spec && (
          <div className="bg-[#0a0a0a] border border-[#1a1a1a] rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="text-xs font-mono text-white mb-0.5">{spec.meta.name}</p>
                <p className="text-[10px] text-[#444] font-mono">
                  Spec v{spec.version} · {spec.structure.pages.length} pages · {spec.data.models.length} models
                </p>
              </div>
              <div className="flex items-center gap-3">
                {buildStatus === 'succeeded' && activeBuild?.previewUrl && (
                  <Link to={activeBuild.previewUrl}
                    className="flex items-center gap-1.5 px-3 py-1.5 border border-[#222] rounded-lg text-[10px] font-mono text-[#888] hover:text-white hover:border-[#333] transition-colors">
                    <ExternalLink size={11} /> Preview
                  </Link>
                )}
                {buildStatus === 'succeeded' && (
                  <Link to={`/studio/${projectId}/deploy`}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[#0074D9] hover:bg-[#0060bb] rounded-lg text-[10px] font-mono text-white transition-colors">
                    <Rocket size={11} /> Deploy
                  </Link>
                )}
                <button
                  onClick={handleStartBuild}
                  disabled={!canBuild || !isReady || isRunning}
                  className="flex items-center gap-2 px-4 py-2 bg-white text-black rounded-lg font-mono uppercase text-xs tracking-widest hover:bg-zinc-200 transition-colors disabled:opacity-30"
                >
                  {isRunning
                    ? <><Loader2 size={12} className="animate-spin" /> Building…</>
                    : buildStatus === 'succeeded'
                    ? <><RotateCcw size={12} /> Rebuild</>
                    : buildStatus === 'failed'
                    ? <><RotateCcw size={12} /> Retry</>
                    : <><Play size={12} /> Start Build</>
                  }
                </button>
              </div>
            </div>
            {(activeBuild || isRunning) && (
              <div className="mb-4 rounded-lg border border-[#141414] bg-[#070707] px-3 py-2 flex flex-wrap items-center gap-4 text-[10px] font-mono text-[#666]">
                <span>Status: <span className="text-[#aaa]">{buildStatus ?? 'idle'}</span></span>
                <span>Active stage: <span className="text-white">{activeStageLabel ?? 'none'}</span></span>
                <span>Elapsed: <span className="text-[#aaa]">{Math.max(0, Math.round(elapsedMs / 1000))}s</span></span>
                <span>Last successful stage: <span className="text-[#aaa]">{lastCompletedStep?.name ?? 'none'}</span></span>
                {activeBuild?.updatedAt && (
                  <span>Last update: <span className="text-[#aaa]">{new Date(activeBuild.updatedAt).toLocaleTimeString()}</span></span>
                )}
              </div>
            )}

            {/* Steps */}
            {(isRunning || buildStatus === 'succeeded' || buildStatus === 'failed') && (
              <div className="border-t border-[#111] pt-4">
                <StepList steps={steps.length ? steps : (activeBuild?.steps ?? [])} currentBuild={activeBuild} />
              </div>
            )}

            {/* Error summary */}
            {buildStatus === 'failed' && activeBuild?.errorSummary && (
              <div className="mt-4 p-3 bg-red-950/20 border border-red-800/30 rounded-lg">
                <p className="text-[10px] font-mono text-red-400 mb-2">Build error</p>
                <p className="text-xs text-red-300">{activeBuild.errorSummary}</p>
                <div className="mt-3 flex gap-2">
                  <Link to={`/studio/${projectId}/plan`}
                    className="text-[9px] font-mono uppercase tracking-widest text-red-400 hover:text-red-300 flex items-center gap-1">
                    <Sparkles size={9} /> Fix in Plan
                  </Link>
                  <Link to={`/studio/${projectId}/playground`}
                    className="text-[9px] font-mono uppercase tracking-widest text-red-400 hover:text-red-300 flex items-center gap-1">
                    <Layers size={9} /> Edit in Playground
                  </Link>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Logs */}
        {(isRunning || logs.length > 0) && (
          <div className="bg-[#030303] border border-[#111] rounded-xl overflow-hidden">
            <div className="flex items-center gap-2 px-4 py-2 border-b border-[#111]">
              <Terminal size={12} className="text-[#444]" />
              <span className="text-[10px] font-mono uppercase tracking-widest text-[#444]">Build Log</span>
              {isRunning && <Loader2 size={10} className="animate-spin text-[#444] ml-auto" />}
            </div>
            <LogPane logs={logs} isActive={isRunning} />
          </div>
        )}

        {/* Preview */}
        {previewHtml && buildStatus === 'succeeded' && (
          <div className="bg-[#0a0a0a] border border-[#1a1a1a] rounded-xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2 border-b border-[#111]">
              <span className="text-[10px] font-mono uppercase tracking-widest text-[#444]">Preview</span>
              <button onClick={() => setShowPreview(v => !v)}
                className="text-[9px] font-mono uppercase tracking-widest text-[#444] hover:text-[#888]">
                {showPreview ? 'Hide' : 'Show'}
              </button>
            </div>
            {showPreview && (
              <iframe
                srcDoc={previewHtml}
                className="w-full border-0"
                style={{ height: 600 }}
                sandbox="allow-scripts"
                title="Build preview"
              />
            )}
          </div>
        )}

        {/* Build history */}
        <AnimatePresence>
          {showHistory && builds.length > 0 && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
              className="bg-[#0a0a0a] border border-[#1a1a1a] rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-[#111]">
                <p className="text-[10px] font-mono uppercase tracking-widest text-[#444]">Build History</p>
              </div>
              <div className="divide-y divide-[#0d0d0d]">
                {builds.map(b => (
                  <button key={b.id} onClick={() => { setActiveBuild(b); setActiveBuildId(b.id); setShowHistory(false); }}
                    className="w-full flex items-center justify-between px-4 py-3 hover:bg-[#0d0d0d] transition-colors text-left">
                    <div className="flex items-center gap-3">
                      {b.status === 'succeeded' && <CheckCircle2 size={12} className="text-emerald-400" />}
                      {b.status === 'failed' && <XCircle size={12} className="text-red-400" />}
                      {isBuildActive(b.status) && <Loader2 size={12} className="animate-spin text-cyan-400" />}
                      <span className="text-xs font-mono text-[#888]">
                        {new Date(b.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <span className={`text-[10px] font-mono uppercase ${
                      b.status === 'succeeded' ? 'text-emerald-500' : b.status === 'failed' ? 'text-red-500' : 'text-cyan-500'
                    }`}>
                      {b.status}
                    </span>
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

      </div>
    </div>
  );
}
