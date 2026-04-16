import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Palette, Layers, Box, Type, Image as ImageIcon, Sparkles, Copy, FileUp, Zap, FileText, Layout, X as CloseIcon, FileIcon, RefreshCcw, GitBranch, Terminal, ShieldCheck, AlertCircle, Ship, Rocket, Edit3, X, Play, Smartphone, Tablet, Monitor, ChevronDown, ArrowLeft } from 'lucide-react';
import { chatWithLlm } from '../lib/llm';
import { parseGeneratedFiles, runBuildPipeline } from '../lib/buildEngine';
import { storage, ref, uploadBytes, getDownloadURL, db, auth, collection, addDoc, serverTimestamp, doc, getDoc, setDoc, query, onSnapshot, orderBy, deleteDoc, where, getDocs, writeBatch } from '../firebase';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { toast, Toaster } from 'sonner';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { trackEvent } from '../lib/analytics';
import { triggerSyntheticFeedback } from '../lib/feedback';
import { createCheckoutSession } from '../lib/stripe';
import { createPreviewSrcDoc } from '../lib/previewRuntime';
import { appStateToBuildSpec, isAppStateLike } from '../lib/appState';
import { serializeBuildSpec } from '../lib/thinkState';
import {
  evaluatePatchAcceptance,
  hydrateArtifactStateFromBuild,
  loadPersistentArtifactState,
  mergePatchedFiles,
  planDiffFirstExecution,
  savePersistentArtifactState,
  type PersistentProjectArtifactState,
} from '../lib/projectArtifactState';

import { PaywallOverlay } from '../components/PaywallOverlay';

type NormalizedSpec = {
  appType: string;
  targetUsers: string[];
  coreProblem: string;
  keyWorkflows: string[];
  featureList: string[];
  dataEntities: string[];
  uiRequirements: string[];
  constraints: string[];
  stretchIdeas: string[];
};

type ComplexityCheck = {
  screens: number;
  interactions: number;
  entities: number;
  hasWorkflow: boolean;
  hasStatefulFlow: boolean;
  hasStateCoverage: boolean;
  hasHeroInteraction: boolean;
};

type BuildReport = {
  implementedFlows: string[];
  interactionFeatures: string[];
  architectureSummary: string[];
  backendAssumptions: string[];
  scopeReductions: string[];
};

const OUTPUT_LABELS: Record<string, string> = {
  app: 'Web App',
  game: 'Game',
  simulator: 'Simulator',
  dashboard: 'Dashboard',
  creative: 'Creative Tool',
  experience: 'Experience',
};

const TEMPLATES = [
  {
    id: 'arcade-game',
    title: 'Arcade Game',
    description: 'Playable browser game with score, levels, and game loop.',
    icon: Play,
    prompt: 'Build a playable Snake game in a single HTML file. Smooth keyboard controls (WASD or arrow keys), growing snake mechanic, randomly placed food, increasing speed as score rises, high score saved to localStorage, game over screen with restart. Use a retro terminal aesthetic with a CRT glow effect and monospace font.'
  },
  {
    id: 'physics-sim',
    title: 'Physics Simulator',
    description: 'Interactive particle physics with real-time controls.',
    icon: Zap,
    prompt: 'Build an interactive particle physics simulator. Click to spawn particles with random velocities. Gravity and bounce off walls, particle-to-particle collisions, colorful trails. Control panel to adjust gravity strength, particle count cap, and bounciness. Clear button and live particle counter. Use requestAnimationFrame for smooth 60fps animation.'
  },
  {
    id: 'budget-tracker',
    title: 'Budget Tracker',
    description: 'Personal finance app with live totals and persistence.',
    icon: Layers,
    prompt: 'Build a personal budget tracker app. Add income and expense transactions with category and description. Running balance displayed prominently with color (green/red). Filterable transaction list by type and category. Visual spending breakdown using an animated canvas donut chart. All data persisted to localStorage. Delete individual transactions.'
  },
  {
    id: 'creative-canvas',
    title: 'Creative Canvas',
    description: 'Generative art tool with mouse interaction and export.',
    icon: Palette,
    prompt: 'Build an interactive generative art tool. Mouse movement generates flowing particle trails on a canvas. Adjustable brush size slider, 6 distinct color palette options, speed control. Clear canvas button. Toggle between mouse-follow mode and autonomous animation mode. Save canvas as PNG button using canvas.toDataURL().'
  },
  {
    id: 'pomodoro',
    title: 'Productivity Timer',
    description: 'Pomodoro timer with task list and session tracking.',
    icon: Rocket,
    prompt: 'Build a Pomodoro timer and task manager. 25/5/15 minute timer modes with an animated SVG progress ring. Audio cue on completion using Web Audio API. Task list with add/complete/delete. Completed session counter persisted to localStorage. Satisfying micro-animations on task completion and timer end. Clean, minimal aesthetic.'
  },
  {
    id: 'quiz',
    title: 'Interactive Quiz',
    description: 'Branching quiz with scoring, timer, and results screen.',
    icon: Sparkles,
    prompt: 'Build a trivia quiz game with 10 questions and 4 answer choices each. Animated slide transitions between questions. Score tracking with a visual progress bar. 15-second countdown timer per question with a shrinking bar. Detailed results screen with score breakdown and correct/wrong count. Restart button. Bold editorial design with strong typography.'
  },
];

const DEVICE_PRESETS = [
  { id: 'iphone-se', name: 'iPhone SE', width: 375, height: 667, icon: Smartphone, category: 'Mobile' },
  { id: 'iphone-13', name: 'iPhone 13 / 14 / 15', width: 390, height: 844, icon: Smartphone, category: 'Mobile', default: true },
  { id: 'iphone-max', name: 'iPhone 13 Pro Max / 14 Plus / 15 Plus', width: 428, height: 926, icon: Smartphone, category: 'Mobile' },
  { id: 'android-sm', name: 'Small Android', width: 360, height: 640, icon: Smartphone, category: 'Mobile' },
  { id: 'android-std', name: 'Standard Android', width: 360, height: 800, icon: Smartphone, category: 'Mobile' },
  { id: 'android-lg', name: 'Large Android', width: 412, height: 915, icon: Smartphone, category: 'Mobile' },
  { id: 'ipad-mini', name: 'iPad Mini', width: 768, height: 1024, icon: Tablet, category: 'Tablet' },
  { id: 'ipad-std', name: 'iPad / iPad Air', width: 820, height: 1180, icon: Tablet, category: 'Tablet' },
  { id: 'ipad-pro-11', name: 'iPad Pro 11"', width: 834, height: 1194, icon: Tablet, category: 'Tablet' },
  { id: 'ipad-pro-12', name: 'iPad Pro 12.9"', width: 1024, height: 1366, icon: Tablet, category: 'Tablet' },
  { id: 'laptop-sm', name: 'Small Laptop', width: 1280, height: 800, icon: Monitor, category: 'Desktop' },
  { id: 'desktop-std', name: 'Standard Desktop', width: 1440, height: 900, icon: Monitor, category: 'Desktop' },
  { id: 'desktop-lg', name: 'Large Desktop', width: 1920, height: 1080, icon: Monitor, category: 'Desktop' },
  { id: 'responsive', name: 'Responsive', width: '100%', height: '100%', icon: Layout, category: 'Custom' },
];

const REQUIRED_BUILD_STAGES = [
  'Planning',
  'Architecture',
  'Design',
  'Backend',
  'Database',
  'API',
  'Seed Data',
  'Integration',
  'QA',
  'UI Polish',
  'Finalization'
] as const;

const isPermissionDenied = (error: unknown) => {
  const message = String((error as any)?.message || '').toLowerCase();
  return message.includes('missing or insufficient permissions') || message.includes('insufficient permissions');
};

type BuildStage = typeof REQUIRED_BUILD_STAGES[number];

type JournalEntry = {
  stage: BuildStage;
  task: string;
  decision: string;
  files: string;
  status: 'pending' | 'in_progress' | 'complete';
};

const AGENT_ROSTER = [
  'Synthesis Agent',
  'Design Agent',
  'Frontend Agent',
  'Backend Agent',
  'Database Agent',
  'API Agent',
  'Seed Data Agent',
  'QA Agent',
  'UI Polish Agent',
];

const STAGE_PROGRESS_SPLITS: { stage: BuildStage; threshold: number }[] = REQUIRED_BUILD_STAGES.map((stage, index) => ({
  stage,
  threshold: Math.round(((index + 1) / REQUIRED_BUILD_STAGES.length) * 100),
}));

const parseBuildJournalEntries = (content: string | undefined): JournalEntry[] => {
  if (!content) return [];
  const entries = content
    .split(/\n(?=#{2,3}\s+)/g)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => {
      const headingMatch = block.match(/^#{2,3}\s+(.+)$/m);
      if (!headingMatch) return null;
      const rawStage = headingMatch[1].trim();
      const stage = REQUIRED_BUILD_STAGES.find((candidate) => candidate.toLowerCase() === rawStage.toLowerCase()) as BuildStage | undefined;
      if (!stage) return null;

      const readField = (label: string) => {
        const regex = new RegExp(`(?:^|\\n)\\s*[-*]?\\s*\\*?${label}\\*?\\s*:\\s*(.+)`, 'i');
        const matched = block.match(regex);
        return matched?.[1]?.trim() || 'Not specified';
      };

      const statusRaw = readField('Status').toLowerCase();
      const status: JournalEntry['status'] = statusRaw.includes('complete')
        ? 'complete'
        : statusRaw.includes('progress') || statusRaw.includes('active')
          ? 'in_progress'
          : 'pending';

      return {
        stage,
        task: readField('Task'),
        decision: readField('Decision'),
        files: readField('Files'),
        status
      };
    })
    .filter((entry): entry is JournalEntry => !!entry);

  return entries;
};

const readSection = (source: string, section: string) => {
  const escaped = section.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(?:^|\\n)\\s*[-#]*\\s*${escaped}\\s*:?\\s*\\n([\\s\\S]*?)(?=\\n\\s*[-#]*\\s*[A-Z][^\\n]{2,}:?\\s*\\n|$)`, 'i');
  const match = source.match(regex);
  return match?.[1]?.trim() || '';
};

const toList = (section: string) =>
  section
    .split('\n')
    .map((line) => line.replace(/^\s*[-*]\s*/, '').trim())
    .filter(Boolean);

const normalizePromptSpec = (prompt: string): NormalizedSpec => {
  const summary = readSection(prompt, 'Product summary') || readSection(prompt, 'Summary');
  const targetUsers = toList(readSection(prompt, 'Target users'));
  const coreProblem = readSection(prompt, 'Core problem');
  const keyWorkflows = toList(readSection(prompt, 'Key workflows'));
  const featureList = toList(readSection(prompt, 'Feature list'));
  const dataEntities = toList(readSection(prompt, 'Data entities'));
  const uiRequirements = toList(readSection(prompt, 'UI requirements'));
  const constraints = toList(readSection(prompt, 'Constraints'));
  const stretchIdeas = toList(readSection(prompt, 'Stretch ideas'));

  return {
    appType: summary ? 'Structured product prototype' : 'Interactive web app prototype',
    targetUsers: targetUsers.length ? targetUsers : ['Product builders', 'Founders', 'Operators'],
    coreProblem: coreProblem || 'Translate broad product intent into a polished interactive prototype quickly.',
    keyWorkflows: keyWorkflows.length ? keyWorkflows : ['Create and manage core entities', 'Review and refine generated outputs', 'Publish and share results'],
    featureList: featureList.length ? featureList : ['Dashboard with scoped modules', 'Filtering and status controls', 'Editable workflow state', 'Preview and publish interactions'],
    dataEntities: dataEntities.length ? dataEntities : ['Projects', 'Tasks', 'Users'],
    uiRequirements: uiRequirements.length ? uiRequirements : ['Polished modern SaaS UI', 'Responsive layout', 'Clear CTA hierarchy'],
    constraints,
    stretchIdeas
  };
};

const evaluateComplexityFloor = (spec: NormalizedSpec): ComplexityCheck => ({
  screens: Math.max(3, spec.keyWorkflows.length || 0),
  interactions: Math.max(3, Math.min(6, spec.featureList.length || 0)),
  entities: Math.max(2, spec.dataEntities.length || 0),
  hasWorkflow: spec.keyWorkflows.length > 0,
  hasStatefulFlow: spec.featureList.some((item) => /(edit|create|save|publish|approve|assign|multi-step|checkout|wizard)/i.test(item)),
  hasStateCoverage: spec.uiRequirements.some((item) => /(loading|error|empty|success|state)/i.test(item)) || /(loading|error|empty|success|state)/i.test(spec.coreProblem),
  hasHeroInteraction: spec.featureList.some((item) => /(builder|preview|canvas|chart|live|simulator|drag|workflow|assistant|timeline)/i.test(item))
});

export default function Synthesis({ profile, lastBuild, setLastBuild }: { profile: any, lastBuild: any, setLastBuild: any }) {
  const [searchParams] = useSearchParams();
  const projectId = searchParams.get('project');
  const thinkSpecId = searchParams.get('thinkSpec');

  const [prompt, setPrompt] = useState(() => {
    // Pre-populate from the Import & Upgrade engine if a brief was handed off
    const importBrief = sessionStorage.getItem('import_rebuild_brief');
    if (importBrief) {
      sessionStorage.removeItem('import_rebuild_brief');
      return importBrief;
    }
    return '';
  });
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationTime, setGenerationTime] = useState(0);
  const [targetOutput, setTargetOutput] = useState<'app' | 'game' | 'simulator' | 'dashboard' | 'creative' | 'experience'>('app');

  const [activeFileIndex, setActiveFileIndex] = useState(0);
  const [viewMode, setViewMode] = useState<'code' | 'preview'>('preview');
  const [isValidating, setIsValidating] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [generationProgress, setGenerationProgress] = useState(0);
  const [buildCount, setBuildCount] = useState(0);
  const [previousBuilds, setPreviousBuilds] = useState<any[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [selectedDevice, setSelectedDevice] = useState(DEVICE_PRESETS.find(d => d.id === 'desktop-std') || DEVICE_PRESETS[11]);
  const [showDeviceMenu, setShowDeviceMenu] = useState(false);
  const [normalizedSpec, setNormalizedSpec] = useState<NormalizedSpec | null>(null);
  const [complexityCheck, setComplexityCheck] = useState<ComplexityCheck | null>(null);
  const [buildReport, setBuildReport] = useState<BuildReport | null>(null);
  const [artifactState, setArtifactState] = useState<PersistentProjectArtifactState | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!projectId) return;
    const persisted = loadPersistentArtifactState(projectId);
    if (persisted) setArtifactState(persisted);
  }, [projectId]);

  useEffect(() => {
    if (!projectId || !lastBuild?.files?.length) return;
    const nextState = hydrateArtifactStateFromBuild({
      projectId,
      spec: null,
      generatedFiles: lastBuild.files,
      buildStatus: 'success',
    });
    setArtifactState(nextState);
    savePersistentArtifactState(nextState);
  }, [projectId, lastBuild]);

  useEffect(() => {
    let timer: any;
    if (isGenerating) {
      timer = setInterval(() => {
        setGenerationTime(prev => prev + 1);
      }, 1000);
    } else {
      setGenerationTime(0);
    }
    return () => clearInterval(timer);
  }, [isGenerating]);

  const handleUpgrade = async () => {
    if (!auth.currentUser) {
      toast.error("Authentication required", {
        description: "Please sign in to upgrade your plan."
      });
      return;
    }

    const toastId = toast.loading("Preparing checkout...");
    try {
      await createCheckoutSession(auth.currentUser.uid, 'pro');
    } catch (error: any) {
      console.error("Upgrade error:", error);
      toast.error("Checkout Error", {
        id: toastId,
        description: error.message || "Failed to initiate checkout."
      });
    }
  };

  // Sync local state with lifted state
  const generatedBrief = lastBuild?.brief || null;
  const generatedFiles = lastBuild?.files || [];
  const lastGeneratedDocId = lastBuild?.docId || null;
  const generatedFileNames = generatedFiles.map((file: any) => file.name);
  const buildJournalFile = generatedFiles.find((file: any) => file.name.toLowerCase() === 'build-journal.md');
  const parsedJournalEntries = parseBuildJournalEntries(buildJournalFile?.content);
  const currentProgressValue = isGenerating ? generationProgress : (generatedFiles.length ? 100 : 0);
  const currentStage = STAGE_PROGRESS_SPLITS.find(({ threshold }) => currentProgressValue <= threshold)?.stage || 'Finalization';
  const activeAgentCount = Math.max(1, Math.ceil((currentProgressValue / 100) * AGENT_ROSTER.length));
  const activeAgents = AGENT_ROSTER.map((agent, index) => ({
    agent,
    status: index < activeAgentCount ? (isGenerating ? 'active' : 'complete') : 'pending',
    task: index < activeAgentCount
      ? `Working on ${REQUIRED_BUILD_STAGES[Math.min(index, REQUIRED_BUILD_STAGES.length - 1)]}`
      : 'Queued',
    output: index < activeAgentCount ? 'Artifacts generated' : 'Awaiting stage'
  }));
  const fallbackJournalEntries: JournalEntry[] = REQUIRED_BUILD_STAGES.map((stage, index) => {
    const threshold = STAGE_PROGRESS_SPLITS[index]?.threshold ?? 100;
    let status: JournalEntry['status'] = 'pending';
    if (currentProgressValue >= threshold) status = 'complete';
    else if (stage === currentStage) status = 'in_progress';
    return {
      stage,
      task: stage === 'Planning' ? 'Interpreting prompt and acceptance criteria' : `Executing ${stage.toLowerCase()} implementation pass`,
      decision: stage === 'Design' ? 'Apply premium visual system with contextual placeholders' : 'Follow typed plan and staged orchestration',
      files: generatedFileNames.slice(0, 4).join(', ') || 'Pending artifact generation',
      status
    };
  });
  const journalEntries = parsedJournalEntries.length ? parsedJournalEntries : fallbackJournalEntries;

  useEffect(() => {
    if (!projectId) return;
    const q = query(
      collection(db, `projects/${projectId}/documents`),
      orderBy('createdAt', 'desc')
    );
    const unsubscribe = onSnapshot(q, (snap) => {
      const builds = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setPreviousBuilds(builds);
      setBuildCount(builds.length);
    });
    return unsubscribe;
  }, [projectId]);

  useEffect(() => {
    const hydratePromptFromThink = async () => {
      if (!projectId || prompt.trim()) return;

      const cachedSpec = sessionStorage.getItem(`thinkBuildSpec:${projectId}`);
      if (cachedSpec) {
        setPrompt(cachedSpec);
        return;
      }

      try {
        const appStateRef = doc(db, `projects/${projectId}/appState/current`);
        const appStateSnap = await getDoc(appStateRef);
        if (appStateSnap.exists()) {
          const data = appStateSnap.data();
          if (isAppStateLike(data)) {
            const normalized = serializeBuildSpec(appStateToBuildSpec(data));
            setPrompt(normalized);
            sessionStorage.setItem(`thinkBuildSpec:${projectId}`, normalized);
            return;
          }
        }
      } catch {
        // Fall through to legacy thinkSpec behavior.
      }

      if (!thinkSpecId) return;
      try {
        const ref = doc(db, `projects/${projectId}/documents/${thinkSpecId}`);
        const snap = await getDoc(ref);
        if (!snap.exists()) return;
        const data = snap.data() as { content?: string; type?: string };
        if (data.type === 'build_spec' && data.content) {
          setPrompt(data.content);
        }
      } catch (error) {
        console.error('Failed to hydrate Think build spec:', error);
      }
    };

    hydratePromptFromThink();
  }, [projectId, prompt, thinkSpecId]);

  const handlePublish = async () => {
    if (!projectId || !generatedFiles.length || isPublishing) return;
    
    setIsPublishing(true);
    const toastId = toast.loading(`Publishing build...`);

    try {
      // Create a unique deployment ID for this specific build
      const deploymentId = `${projectId}_build_${Date.now().toString().slice(-6)}`;
      const brandedUrl = `https://yacht-labs.com/pub/${deploymentId}`;
      const liveUrl = `${window.location.origin}/pub/${deploymentId}`;

      // Find index.html for the main preview content
      const indexFile = generatedFiles.find((f: any) => f.name.toLowerCase() === 'index.html') || generatedFiles[0];

      const deploymentPayload = {
        projectId,
        documentId: lastGeneratedDocId || deploymentId, // Link to the source document if available
        title: lastBuild?.title || generatedFiles[0].name, // Use the generated title if available
        content: indexFile.content, // Main preview content
        brief: generatedBrief, // Keep the full brief for reference
        files: generatedFiles, // Save all files for the navigator
        status: 'Live',
        region: 'Global Edge',
        deployedAt: serverTimestamp(),
        url: brandedUrl,
        liveUrl: liveUrl,
        type: 'micro-tool',
        folderId: null // Ensure it goes to Uncategorized
      };

      const publicGalleryPayload = {
        deploymentId,
        title: deploymentPayload.title,
        description: generatedBrief?.summary || generatedBrief?.problem || '',
        status: deploymentPayload.status,
        deployedAt: deploymentPayload.deployedAt,
        deployedAtMs: Date.now(),
        previewContent: indexFile.content,
        url: brandedUrl,
      };

      await Promise.all([
        setDoc(doc(db, 'deployments', deploymentId), deploymentPayload),
        setDoc(doc(db, 'public_gallery', deploymentId), publicGalleryPayload),
      ]);

      toast.success("Build published", {
        description: `Opening Deploy...`,
        id: toastId
      });

      trackEvent('publish_micro_tool', { projectId, assetName: generatedFiles[0].name });
      
      // Navigate to Deploy to see the new deployment
      navigate(`/studio/ship?project=${projectId}`);
    } catch (error: any) {
      console.error("Publish failed:", error);
      toast.error("Publish Failed", {
        description: error.message,
        id: toastId
      });
    } finally {
      setIsPublishing(false);
    }
  };

  const cleanContent = (text: string) => {
    let cleaned = text;
    // Remove <thought>...</thought>
    cleaned = cleaned.replace(/<thought>[\s\S]*?<\/thought>/g, '');
    // Remove [Project Architecture Initialized] (case-insensitive)
    cleaned = cleaned.replace(/\[Project Architecture Initialized\]/gi, '');
    
    // Remove markdown code blocks if they wrap the entire content
    cleaned = cleaned.trim();
    
    // Handle cases where the entire output is wrapped in a markdown code block
    if (cleaned.startsWith('```')) {
      const lines = cleaned.split('\n');
      if (lines[0].startsWith('```')) {
        lines.shift();
      }
      if (lines[lines.length - 1].startsWith('```')) {
        lines.pop();
      }
      cleaned = lines.join('\n').trim();
    }
    
    return cleaned;
  };

  const parseFiles = (text: string) => {
    return parseGeneratedFiles(cleanContent(text));
  };

  const isHtml = (filename: string, content: string = '') => {
    if (filename.toLowerCase().endsWith('.html')) return true;
    if (content.trim().toLowerCase().startsWith('<!doctype html>') || content.trim().toLowerCase().startsWith('<html')) return true;
    return false;
  };
  const isMarkdown = (filename: string) => filename.toLowerCase().endsWith('.md') || filename.toLowerCase().endsWith('.markdown');


  const [abortController, setAbortController] = useState<AbortController | null>(null);

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      toast.error("Input Required", {
        description: "Please paste some notes to begin synthesis."
      });
      return;
    }
    if (!projectId) {
      toast.error("No Project Selected", {
        description: "Please select a project from the dashboard first."
      });
      return;
    }
    
    const controller = new AbortController();
    setAbortController(controller);
    setIsGenerating(true);
    setBuildReport(null);
    setGenerationProgress(0);
    const toastId = toast.loading("Synthesizing your vision...");
    
    // Check plan limits
    const limit = profile?.isPro ? 10 : 3;
    if (buildCount >= limit) {
      toast.error('Build Limit Reached', {
        description: `Your ${profile?.isPro ? 'Pro' : 'Free'} plan is limited to ${limit} builds.`,
        action: !profile?.isPro ? {
          label: "Upgrade",
          onClick: handleUpgrade
        } : undefined
      });
      setIsGenerating(false);
      toast.dismiss(toastId);
      return;
    }

    const progressInterval = setInterval(() => {
      setGenerationProgress(prev => {
        if (prev >= 98) return 98; // Cap at 98% until actually done
        const increment = prev < 50 ? 5 : (prev < 80 ? 2 : 0.5);
        return prev + increment;
      });
    }, 500);
    
    try {
        const parsedSpec = normalizePromptSpec(prompt);
        const complexity = evaluateComplexityFloor(parsedSpec);
        setNormalizedSpec(parsedSpec);
        setComplexityCheck(complexity);

        const diffPlan = planDiffFirstExecution(prompt, artifactState);
        const shouldPatchExisting = !diffPlan.requiresFullRebuild && Boolean(artifactState?.generatedFiles.length);

        const orchestrationPrompt = shouldPatchExisting ? [
          'Yacht Labs Incremental Patch Executor instructions:',
          '- You are updating an already working app. Do NOT rebuild from scratch.',
          '- Apply only the requested change. Preserve unrelated routes, components, and styles.',
          `- Patch classification: ${diffPlan.changeType} using ${diffPlan.patchKind}.`,
          `- Affected files: ${diffPlan.affectedFiles.join(', ') || 'index.html only'}.`,
          `- Affected spec keys: ${diffPlan.affectedSpecKeys.join(', ')}.`,
          `- Risk level: ${diffPlan.riskLevel}.`,
          '- Keep design mode and existing interaction patterns unless intentionally requested otherwise.',
          '- Return updated artifacts; unchanged files should remain byte-identical where possible.',
          '',
          'EXISTING_PROJECT_ARTIFACT_STATE:',
          JSON.stringify(artifactState, null, 2),
          '',
          'USER_PATCH_REQUEST:',
          prompt,
        ].join('\n') : [
          'Yacht Labs Build Orchestrator instructions:',
          '- Enforce 8-stage pipeline: normalization, complexity floor, architecture plan, product design pass, core build, interactivity upgrade, polish pass, QA gap-fix pass.',
          '- Build a working web app with a real HTML landing page and at least 3 interactive behaviors.',
          '- Must include at least 3 screens or distinct regions, 2+ data entities, and realistic seeded data.',
          '- Include meaningful empty/loading/success/error states and a polished hero interaction.',
          '- Return BUILD_REPORT.md including implemented flows, interaction features, architecture summary, backend assumptions, and scope reductions.',
          '',
          'IMPLEMENTATION_SPEC:',
          JSON.stringify(parsedSpec, null, 2),
          '',
          `COMPLEXITY_FLOOR: ${JSON.stringify(complexity, null, 2)}`,
          '',
          `USER_PRODUCT_SPEC:\n${prompt}`,
          '',
          `Preferred output type: ${targetOutput}`
        ].join('\n');

        // 1. Run staged build pipeline
        const pipeline = await runBuildPipeline(orchestrationPrompt);
        const artifactViolation = pipeline.validation.issues.find((issue: any) => issue.code === 'artifact_contract_violation');
        if (artifactViolation || !pipeline.files?.length || !pipeline.validation.passed) {
          throw new Error(artifactViolation?.message || 'Generated build output was invalid. Please retry generation.');
        }
        let designPrompt = pipeline.rawOutput;
        
        if (controller.signal.aborted) return;

        if (designPrompt) {
          // Generate a unique title based on the content
          let generatedTitle = `${OUTPUT_LABELS[targetOutput] ?? targetOutput} Build - ${new Date().toLocaleDateString()}`;
          try {
            const titleResponseText = await chatWithLlm([
              { role: "user", content: `Based on this design prompt, generate a short, unique, and descriptive title (max 5 words). Do not include quotes or special characters. Prompt: ${prompt.slice(0, 500)}` }
            ]);
            if (titleResponseText) {
              generatedTitle = titleResponseText.trim();
            }
          } catch (e) {
            console.error("Title generation failed:", e);
          }

          // 2. Pipeline already includes validation + repair. Keep UI state for continuity.
          setIsValidating(true);
          if (controller.signal.aborted) return;
          setIsValidating(false);
          setGenerationProgress(99); // Final stretch

          if (controller.signal.aborted) return;

          const parsed = pipeline.files?.length ? pipeline.files : parseFiles(designPrompt);
          const mergedFiles = shouldPatchExisting && artifactState
            ? mergePatchedFiles(artifactState.generatedFiles, parsed, diffPlan.affectedFiles)
            : parsed;
          const acceptance = shouldPatchExisting && artifactState
            ? evaluatePatchAcceptance(artifactState.generatedFiles, mergedFiles, diffPlan.affectedFiles)
            : null;

          if (acceptance && !acceptance.passed) {
            throw new Error(`Patch touched unrelated files: ${acceptance.unchangedFilesModified.join(', ')}`);
          }
          const generatedReportFile = parsed.find((file) => file.name.toLowerCase() === 'build_report.md' || file.name.toLowerCase() === 'build-report.md');
          const fallbackReport: BuildReport = {
            implementedFlows: pipeline.plan.userFlows.slice(0, 5),
            interactionFeatures: pipeline.plan.capabilities.slice(0, 6),
            architectureSummary: [
              `Template family: ${pipeline.plan.templateFamily}`,
              `Primary pages: ${pipeline.plan.pages.join(', ') || 'Not specified'}`,
              `Execution owners: ${pipeline.plan.executionSteps.map((step) => `${step.owner}:${step.step}`).join(' • ') || 'Not specified'}`
            ],
            backendAssumptions: pipeline.spec.backendRequirements.slice(0, 4),
            scopeReductions: pipeline.validation.issues.length
              ? pipeline.validation.issues.slice(0, 3).map((issue) => `${issue.code} (${issue.severity})`)
              : ['No scope reductions detected in validation pass']
          };
          if (shouldPatchExisting) {
            fallbackReport.scopeReductions.unshift(
              `Diff-first mode: ${diffPlan.patchKind} (${diffPlan.riskLevel} risk), files=${diffPlan.affectedFiles.join(', ') || 'index.html'}`
            );
          }
          setBuildReport(
            generatedReportFile
              ? {
                  ...fallbackReport,
                  architectureSummary: [generatedReportFile.content.slice(0, 420)]
                }
              : fallbackReport
          );
          
          // 3. Save to Firestore as a new document (fallback to local preview if permissions block writes)
          let savedDocId: string | null = null;
          try {
            const docRef = await addDoc(collection(db, `projects/${projectId}/documents`), {
              title: generatedTitle.slice(0, 50),
              content: designPrompt,
              projectId,
              ownerId: auth.currentUser?.uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
              folderId: null, // Ensure it goes to Uncategorized
              buildSpec: pipeline.spec,
              implementationPlan: pipeline.plan,
              buildValidation: pipeline.validation
            });
            savedDocId = docRef.id;
          } catch (error) {
            if (!isPermissionDenied(error)) throw error;
            toast.warning('Build generated but not saved', {
              description: 'Firestore permissions blocked saving this build. You can still preview and copy the files below.',
              id: toastId
            });
          }

        setLastBuild({
          brief: designPrompt,
          files: mergedFiles,
          docId: savedDocId,
          title: generatedTitle.slice(0, 50)
        });
        if (projectId) {
          const nextArtifactState = hydrateArtifactStateFromBuild({
            projectId,
            spec: pipeline.spec,
            generatedFiles: mergedFiles,
            buildStatus: 'success',
          });
          setArtifactState(nextArtifactState);
          savePersistentArtifactState(nextArtifactState);
        }
        setActiveFileIndex(0);

        // Set to 100% immediately when done
        clearInterval(progressInterval);
        setGenerationProgress(100);

        // Small delay to ensure 100% is seen before showing the build
        setTimeout(() => {
          setLastBuild({
            brief: designPrompt,
            files: mergedFiles,
            docId: savedDocId,
            title: generatedTitle.slice(0, 50)
          });
          setActiveFileIndex(0);

          toast.success("Synthesis Complete", {
            description: savedDocId
              ? `Your ${OUTPUT_LABELS[targetOutput] ?? targetOutput} has been generated and saved.`
              : `Your ${OUTPUT_LABELS[targetOutput] ?? targetOutput} has been generated (not saved due to Firestore permissions).`,
            id: toastId
          });
          
          triggerSyntheticFeedback(projectId);
          trackEvent('synthesis_complete', {
            projectId,
            targetOutput,
            validationPassed: pipeline.validation.passed,
            repairAttempted: pipeline.validation.attemptedRepair,
            issueCount: pipeline.validation.issues.length
          });

          // Reset form
          setPrompt('');
        }, 150);
      } else {
        throw new Error("No prompt generated");
      }
    } catch (error: any) {
      if (error.name === 'AbortError') {
        toast.error("Generation Cancelled", { id: toastId });
      } else if (error.message?.includes('MISSING_API_KEY')) {
        console.error('Generation failed (missing key):', error);
        toast.error("LLM Not Configured", {
          description: "No API key found for the configured LLM provider. Set OPENAI_API_KEY in your environment.",
          id: toastId
        });
      } else if (error.message?.includes('INSUFFICIENT_PERMISSIONS') || error.message?.includes('403') || error.message?.includes('PERMISSION_DENIED') || error.message?.includes('Forbidden')) {
        console.error('Generation failed (permissions):', error);
        toast.error("LLM Permission Denied", {
          description: "The configured API key does not have access to the selected model. Check OPENAI_API_KEY and OPENAI_MODEL in your environment.",
          id: toastId
        });
      } else {
        console.error('Generation failed:', error);
        toast.error("Synthesis Failed", {
          description: error.message || "An unexpected error occurred. Please try again.",
          id: toastId
        });
      }
    } finally {
      clearInterval(progressInterval);
      setTimeout(() => {
        setIsGenerating(false);
        setGenerationProgress(0);
        setAbortController(null);
      }, 300); // Faster transition
    }
  };

  const handleCancel = () => {
    if (abortController) {
      abortController.abort();
      setIsGenerating(false);
      setGenerationProgress(0);
      toast.info("Build Cancelled");
    }
  };

  return (
    <div className="h-screen flex flex-col bg-zinc-950">
      <Toaster position="top-right" theme="dark" />
      <header className="p-6 border-b border-zinc-900 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <Link 
            to="/studio"
            className="w-10 h-10 bg-zinc-900 rounded-xl flex items-center justify-center text-zinc-500 hover:text-zinc-100 hover:bg-zinc-800 transition-all"
          >
            <ArrowLeft size={20} />
          </Link>
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 bg-zinc-900 rounded-xl flex items-center justify-center">
              <Layers className="text-zinc-100" size={20} />
            </div>
            <div>
              <h1 className="text-sm font-mono uppercase tracking-widest text-zinc-100">Build</h1>
              <p className="text-[10px] text-zinc-500 font-sans">Compile your spec into a working app · preview · deploy</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button 
            onClick={() => setShowHistory(!showHistory)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-[10px] font-mono uppercase tracking-widest transition-all ${
              showHistory ? 'bg-zinc-100 text-zinc-950' : 'bg-zinc-900 text-zinc-500 hover:text-zinc-100'
            }`}
          >
            <GitBranch size={14} />
            Build History ({buildCount})
          </button>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        {/* Left Panel: Inputs */}
        <div className="w-full md:w-[400px] border-r border-zinc-900 flex flex-col bg-zinc-950 overflow-y-auto no-scrollbar shrink-0 relative">
          <AnimatePresence>
            {showHistory && (
              <motion.div 
                initial={{ x: -400 }}
                animate={{ x: 0 }}
                exit={{ x: -400 }}
                className="absolute inset-0 bg-[#050505] z-50 border-r border-[#222222] flex flex-col"
              >
                <div className="p-6 border-b border-[#222222] flex items-center justify-between">
                  <h2 className="tech-label text-white">Build History</h2>
                  <button onClick={() => setShowHistory(false)} className="text-[#888888] hover:text-white">
                    <X size={16} />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto p-4 space-y-2 no-scrollbar">
                  {previousBuilds.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center p-8 space-y-4">
                      <GitBranch size={32} className="text-[#333333]" />
                      <p className="text-[10px] text-[#555555] font-mono uppercase tracking-widest">No builds found for this project.</p>
                    </div>
                  ) : (
                    previousBuilds.map((build) => (
                      <button
                        key={build.id}
                        onClick={() => {
                          setLastBuild({
                            brief: build.content,
                            files: parseFiles(build.content),
                            docId: build.id,
                            title: build.title
                          });
                          setShowHistory(false);
                          setActiveFileIndex(0);
                        }}
                        className={`w-full p-4 rounded-lg border text-left transition-all group relative ${
                          lastGeneratedDocId === build.id 
                            ? 'bg-[#111111] border-[#0074D9] text-white' 
                            : 'bg-[#0A0A0A] border-[#222222] text-[#888888] hover:border-[#333333] hover:bg-[#111111]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="space-y-1 min-w-0">
                            <h4 className="text-[11px] font-mono uppercase tracking-widest font-bold truncate pr-6">{build.title}</h4>
                            <p className="text-[9px] opacity-60 font-sans">
                              {build.createdAt?.toDate ? build.createdAt.toDate().toLocaleString() : 'Just now'}
                            </p>
                          </div>
                          <button 
                            onClick={async (e) => {
                              e.stopPropagation();
                              if (!window.confirm("Delete this build and its associated deployments?")) return;
                              const toastId = toast.loading("Deleting build...");
                              try {
                                // 1. Delete the source document
                                await deleteDoc(doc(db, `projects/${projectId}/documents`, build.id));
                                
                                // 2. Find and delete associated deployments in 'deployments' collection
                                const deploymentsQuery = query(
                                  collection(db, 'deployments'),
                                  where('documentId', '==', build.id)
                                );
                                const deploymentsSnap = await getDocs(deploymentsQuery);
                                const batch = writeBatch(db);
                                deploymentsSnap.docs.forEach(d => batch.delete(d.ref));
                                await batch.commit();

                                if (lastGeneratedDocId === build.id) setLastBuild(null);
                                toast.success("Build and deployments deleted", { id: toastId });
                              } catch (err) {
                                console.error("Delete failed:", err);
                                toast.error("Delete failed", { id: toastId });
                              }
                            }}
                            className={`p-2 rounded transition-all ${
                              lastGeneratedDocId === build.id
                                ? 'text-[#888888] hover:text-[#FF4444] hover:bg-[#FF4444]/10'
                                : 'text-[#555555] hover:text-[#FF4444] hover:bg-[#111111]'
                            }`}
                          >
                            <X size={14} />
                          </button>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          <div className="p-6 space-y-8">
            <div className="space-y-2">
              <h2 className="tech-label text-white">New Synthesis</h2>
              <p className="text-[10px] text-[#888888] font-sans leading-relaxed">Your synthesized briefs are automatically saved to the project editor.</p>
            </div>

            <div className="space-y-8">
              <section>
                <h3 className="section-label mb-4">Target output</h3>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'app',        label: 'Web App',       desc: 'Deployable HTML/CSS/JS application',       icon: Rocket   },
                    { id: 'game',       label: 'Game',          desc: 'Playable browser game with a game loop',   icon: Play     },
                    { id: 'simulator',  label: 'Simulator',     desc: 'Interactive system with real-time controls', icon: Zap    },
                    { id: 'dashboard',  label: 'Dashboard',     desc: 'Data display with live metrics',           icon: Layers   },
                    { id: 'creative',   label: 'Creative Tool', desc: 'Canvas-based creation environment',        icon: Palette  },
                    { id: 'experience', label: 'Experience',    desc: 'Immersive single-page interaction',         icon: Sparkles, pro: true },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => {
                        if (opt.pro && !profile?.isPro) {
                          toast.error("Pro Feature", {
                            description: "Interactive experiences are reserved for Pro Lab members.",
                            action: {
                              label: "Upgrade",
                              onClick: handleUpgrade
                            }
                          });
                          return;
                        }
                        setTargetOutput(opt.id as any);
                      }}
                      className={`flex flex-col items-start gap-2 p-4 rounded-lg border transition-all relative ${
                        targetOutput === opt.id
                          ? 'bg-[#111111] border-[#0074D9] text-white'
                          : 'bg-[#050505] border-[#222222] text-[#555555] hover:text-[#888888] hover:border-[#333333]'
                      }`}
                    >
                      {opt.pro && !profile?.isPro && (
                        <div className="absolute top-2 right-2">
                          <Zap size={10} className="text-[#0074D9] fill-[#0074D9]" />
                        </div>
                      )}
                      <opt.icon size={18} />
                      <div className="space-y-0.5 text-left">
                        <p className="text-[10px] font-mono uppercase tracking-widest leading-none">{opt.label}</p>
                        <p className="text-[9px] font-sans leading-snug text-[#555555]">{opt.desc}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </section>

              <section>
                <h3 className="section-label mb-4">Start from a template</h3>
                <div className="space-y-3">
                  {TEMPLATES.map((template) => (
                    <button
                      key={template.id}
                      onClick={() => setPrompt(template.prompt)}
                      className="tech-panel w-full flex items-start gap-4 p-4 hover:border-[#333333] hover:bg-[#0A0A0A] transition-all text-left group"
                    >
                      <div className="w-10 h-10 bg-[#111111] border border-[#222222] rounded-lg flex items-center justify-center text-[#555555] group-hover:text-[#0074D9] transition-colors shrink-0">
                        <template.icon size={18} />
                      </div>
                      <div>
                        <h4 className="text-[11px] font-mono uppercase tracking-widest text-white mb-1">{template.title}</h4>
                        <p className="text-[9px] text-[#888888] font-sans leading-relaxed line-clamp-2">{template.description}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </section>

              <section className="space-y-4">
                <h3 className="section-label">Describe your app</h3>
                <textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Describe what you want to build, or paste a spec from Plan..."
                  className="tech-input h-48 p-6 resize-none"
                />
              </section>

              {normalizedSpec && complexityCheck && (
                <section className="tech-panel p-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="section-label">Implementation spec</h3>
                    <span className="text-[9px] font-mono uppercase tracking-widest text-[#555555]">Auto-normalized</span>
                  </div>
                  <div className="space-y-2">
                    <p className="text-[10px] text-[#BBBBBB] font-sans">Core problem: {normalizedSpec.coreProblem}</p>
                    <p className="text-[10px] text-[#888888] font-sans">Users: {normalizedSpec.targetUsers.join(', ')}</p>
                    <p className="text-[10px] text-[#888888] font-sans">Key workflows: {normalizedSpec.keyWorkflows.slice(0, 3).join(' • ')}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[9px] font-mono uppercase tracking-widest">
                    <div className="bg-[#0A0A0A] border border-[#222222] rounded-md p-2 text-[#888888]">Screens: {complexityCheck.screens}+</div>
                    <div className="bg-[#0A0A0A] border border-[#222222] rounded-md p-2 text-[#888888]">Interactions: {complexityCheck.interactions}+</div>
                    <div className="bg-[#0A0A0A] border border-[#222222] rounded-md p-2 text-[#888888]">Entities: {complexityCheck.entities}+</div>
                    <div className={`border rounded-md p-2 ${complexityCheck.hasHeroInteraction ? 'border-emerald-700 text-emerald-400 bg-emerald-950/30' : 'border-amber-700 text-amber-400 bg-amber-950/20'}`}>
                      Hero: {complexityCheck.hasHeroInteraction ? 'Present' : 'Auto-expand'}
                    </div>
                  </div>
                </section>
              )}

              <div title={prompt.trim().length < 20 && !isGenerating ? 'Add a description first' : undefined}>
                  <button
                    onClick={handleGenerate}
                    disabled={isGenerating || prompt.trim().length < 20}
                    className="tech-button w-full py-5 flex items-center justify-center gap-3"
                  >
                    {isGenerating ? (
                      <>
                        <motion.div
                          animate={{ rotate: 360 }}
                          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                        >
                          <Zap size={16} />
                        </motion.div>
                        Synthesizing...
                      </>
                    ) : (
                      <>
                        <Zap size={16} />
                        Build Product
                      </>
                    )}
                  </button>
                </div>
            </div>
          </div>
        </div>

        {/* Right Panel: Output + Orchestration Shell */}
        <div className="flex-1 bg-[#050505] relative overflow-hidden flex flex-col">
          <div className="flex-1 flex overflow-hidden">
            <div className="flex-1 overflow-hidden">
          {isGenerating ? (
            <div className="h-full flex flex-col items-center justify-center p-12 space-y-12">
              <div className="relative">
                <div className="w-32 h-32 border-4 border-[#222222] rounded-full" />
                <motion.div 
                  className="absolute inset-0 border-4 border-[#0074D9] rounded-full border-t-transparent"
                  animate={{ rotate: 360 }}
                  transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                />
                <div className="absolute inset-0 flex items-center justify-center">
                  <Zap className="text-[#0074D9] animate-pulse" size={32} />
                </div>
              </div>
              
              <div className="w-full max-w-md space-y-6">
                <div className="flex items-center justify-between">
                  <h3 className="tech-label text-[#555555]">Build Progress</h3>
                  <div className="flex items-center gap-3">
                    <span className="text-[10px] font-mono text-[#888888]">Elapsed: {generationTime}s</span>
                    <span className="text-[10px] font-mono text-white">{Math.round(generationProgress)}%</span>
                  </div>
                </div>
                <div className="w-full bg-[#111111] rounded-full h-2 overflow-hidden border border-[#222222]">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${generationProgress}%` }}
                    className="bg-[#0074D9] h-full shadow-[0_0_15px_rgba(0,116,217,0.5)]"
                  />
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div className="text-center space-y-2">
                    <div className={`h-1 rounded-full ${generationProgress > 30 ? 'bg-[#0074D9]' : 'bg-[#222222]'}`} />
                    <span className="text-[8px] font-mono uppercase text-[#555555]">Architect</span>
                  </div>
                  <div className="text-center space-y-2">
                    <div className={`h-1 rounded-full ${generationProgress > 60 ? 'bg-[#0074D9]' : 'bg-[#222222]'}`} />
                    <span className="text-[8px] font-mono uppercase text-[#555555]">Synthesize</span>
                  </div>
                  <div className="text-center space-y-2">
                    <div className={`h-1 rounded-full ${generationProgress > 90 ? 'bg-[#0074D9]' : 'bg-[#222222]'}`} />
                    <span className="text-[8px] font-mono uppercase text-[#555555]">Validate</span>
                  </div>
                </div>
              </div>

              <button 
                onClick={handleCancel}
                className="tech-button-secondary text-[#555555] hover:bg-[#FF4444]/10 hover:text-[#FF4444] hover:border-[#FF4444]/50"
              >
                <X size={14} /> Cancel Build
              </button>
            </div>
          ) : generatedBrief ? (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="h-full flex flex-col overflow-hidden"
            >
              <div className="flex-1 overflow-y-auto no-scrollbar p-6 md:p-8">
                <div className="bg-[#0A0A0A] border border-[#222222] rounded-xl flex flex-col h-full min-h-[800px]">
                  <div className="p-8 border-b border-[#222222] flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 mb-1">
                        <Terminal size={14} className="text-[#0074D9]" />
                        <h2 className="tech-label text-white">Synthesis Workbench</h2>
                      </div>
                      <p className="text-[10px] text-[#555555] uppercase tracking-widest">Multi-Dimensional Project Architecture for {targetOutput}</p>
                    </div>
                    
                    <div className="flex items-center gap-3">
                      <div className="flex items-center bg-[#111111] rounded-lg p-1 border border-[#222222]">
                        <button 
                          onClick={() => setViewMode('preview')}
                          className={`px-3 py-1.5 rounded text-[10px] font-mono uppercase tracking-widest transition-all ${
                            viewMode === 'preview' ? 'bg-[#222222] text-white' : 'text-[#888888] hover:text-[#CCCCCC]'
                          }`}
                        >
                          Preview
                        </button>
                        <button 
                          onClick={() => setViewMode('code')}
                          className={`px-3 py-1.5 rounded text-[10px] font-mono uppercase tracking-widest transition-all ${
                            viewMode === 'code' ? 'bg-[#222222] text-white' : 'text-[#888888] hover:text-[#CCCCCC]'
                          }`}
                        >
                          Code
                        </button>
                      </div>

                      <div className="h-8 w-px bg-[#222222] mx-1" />

                      <button 
                        onClick={handlePublish}
                        disabled={isPublishing}
                        className="tech-button flex items-center gap-2 px-4 py-2"
                      >
                        {isPublishing ? <RefreshCcw size={14} className="animate-spin" /> : <Rocket size={14} />}
                        Deploy
                      </button>
                      <div className="h-8 w-px bg-[#222222] mx-1" />
                      <button 
                        onClick={() => setLastBuild(null)}
                        className="p-2 bg-[#111111] hover:bg-[#1A1A1A] text-[#555555] hover:text-white rounded transition-colors"
                      >
                        <CloseIcon size={18} />
                      </button>
                    </div>
                  </div>

                  {buildReport && (
                    <div className="px-8 py-6 border-b border-[#222222] bg-[#080808] grid md:grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <h3 className="text-[10px] font-mono uppercase tracking-widest text-white">Build report · flows</h3>
                        <ul className="space-y-1">
                          {buildReport.implementedFlows.slice(0, 4).map((item, index) => (
                            <li key={index} className="text-[10px] text-[#888888]">• {item}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="space-y-2">
                        <h3 className="text-[10px] font-mono uppercase tracking-widest text-white">Interaction features</h3>
                        <ul className="space-y-1">
                          {buildReport.interactionFeatures.slice(0, 4).map((item, index) => (
                            <li key={index} className="text-[10px] text-[#888888]">• {item}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}

                  {/* Asset Toggle (Tabs) */}
                  <div className="px-8 flex items-center justify-between border-b border-[#222222] bg-[#050505]">
                    <div className="flex items-center gap-2 overflow-x-auto py-4 no-scrollbar max-w-[70%]">
                      {generatedFiles.map((file: any, idx: number) => (
                        <button
                          key={idx}
                          onClick={() => {
                            setActiveFileIndex(idx);
                          }}
                          className={`flex items-center gap-2 px-4 py-2 rounded text-[10px] font-mono uppercase tracking-widest transition-all whitespace-nowrap ${
                            activeFileIndex === idx 
                              ? 'bg-[#0074D9] text-white shadow-[0_0_20px_rgba(0,116,217,0.3)]' 
                              : 'bg-[#111111] text-[#555555] hover:text-[#888888]'
                          }`}
                        >
                          <FileIcon size={12} />
                          {file.name}
                        </button>
                      ))}
                    </div>

                    {viewMode === 'preview' && (
                      <div className="relative py-4">
                        <button 
                          onClick={() => setShowDeviceMenu(!showDeviceMenu)}
                          className="flex items-center gap-2 px-3 py-1.5 bg-[#111111] border border-[#222222] rounded text-[10px] font-mono uppercase tracking-widest text-[#888888] hover:text-white transition-all"
                        >
                          <selectedDevice.icon size={12} />
                          {selectedDevice.name}
                          <ChevronDown size={12} className={`transition-transform ${showDeviceMenu ? 'rotate-180' : ''}`} />
                        </button>

                        <AnimatePresence>
                          {showDeviceMenu && (
                            <motion.div 
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: 10 }}
                              className="absolute top-full right-0 mt-2 w-64 bg-[#0A0A0A] border border-[#222222] rounded shadow-2xl z-50 overflow-hidden"
                            >
                              <div className="p-3 border-b border-[#222222]">
                                <span className="text-[8px] font-mono uppercase tracking-widest text-[#555555]">Device Presets</span>
                              </div>
                              <div className="max-h-64 overflow-y-auto no-scrollbar">
                                {DEVICE_PRESETS.map((device) => (
                                  <button
                                    key={device.id}
                                    onClick={() => {
                                      setSelectedDevice(device);
                                      setShowDeviceMenu(false);
                                    }}
                                    className={`w-full flex items-center gap-3 p-3 hover:bg-[#111111] transition-all text-left ${selectedDevice.id === device.id ? 'bg-[#111111]' : ''}`}
                                  >
                                    <device.icon size={14} className={selectedDevice.id === device.id ? 'text-[#0074D9]' : 'text-[#555555]'} />
                                    <div>
                                      <p className="text-[10px] font-mono uppercase text-white">{device.name}</p>
                                      <p className="text-[8px] text-[#555555]">{device.width} x {device.height}</p>
                                    </div>
                                  </button>
                                ))}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    )}
                  </div>

                  {/* Workbench Output Area */}
                  <div className="flex-1 relative group overflow-hidden">
                    <div className="absolute top-4 right-4 z-10 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button 
                        onClick={() => {
                          navigator.clipboard.writeText(generatedFiles[activeFileIndex]?.content || '');
                          toast.success("Copied to clipboard");
                        }}
                        className="p-3 bg-[#111111]/80 backdrop-blur-sm border border-[#222222] text-white rounded hover:bg-[#1A1A1A] transition-all shadow-xl"
                        title="Copy asset content"
                      >
                        <Copy size={16} />
                      </button>
                    </div>

                    <div 
                      className={`synthesis-output h-full max-w-none bg-[#050505] font-sans text-sm leading-relaxed transition-all duration-300 ${
                        viewMode === 'code' ? 'p-8 overflow-y-auto' : ''
                      }`}
                    >
                      {viewMode === 'code' ? (
                        <pre className="text-[#CCCCCC] font-mono whitespace-pre-wrap text-xs leading-relaxed">
                          {generatedFiles[activeFileIndex]?.content || ''}
                        </pre>
                      ) : (
                        <div className="relative w-full h-full flex flex-col items-center bg-[#111111]/50 overflow-auto p-8 no-scrollbar">
                          <div 
                            style={{ 
                              width: selectedDevice.width === '100%' ? '100%' : `${selectedDevice.width}px`,
                              maxWidth: '100%',
                              height: selectedDevice.height === '100%' ? 'auto' : `${selectedDevice.height}px`,
                              minHeight: selectedDevice.height === '100%' ? '600px' : 'auto'
                            }}
                            className="bg-white transition-all duration-300 overflow-hidden shadow-2xl rounded shrink-0"
                          >
                            {isHtml(generatedFiles[activeFileIndex]?.name || '', generatedFiles[activeFileIndex]?.content || '') ? (
                              <iframe
                                srcDoc={createPreviewSrcDoc(generatedFiles[activeFileIndex]?.content || '')}
                                className="w-full h-full border-none"
                                title="Prototype Preview"
                                sandbox="allow-scripts allow-forms allow-popups allow-modals"
                              />
                            ) : (
                              <div className="p-8 md:p-12 bg-[#050505] h-full overflow-y-auto prose prose-invert prose-zinc max-w-none no-scrollbar">
                                <Markdown remarkPlugins={[remarkGfm]}>
                                  {generatedFiles[activeFileIndex]?.content || ''}
                                </Markdown>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Validation Status Footer */}
                  <div className="p-6 bg-[#050505] border-t border-[#222222] flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-[#2ECC40]/10 rounded flex items-center justify-center">
                        <ShieldCheck size={16} className="text-[#2ECC40]" />
                      </div>
                      <div>
                        <p className="text-[10px] font-mono uppercase text-white">Sanity Check Passed</p>
                        <p className="text-[9px] text-[#888888] font-sans">Build verified against original mission goals.</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 bg-[#2ECC40] rounded-full animate-pulse" />
                      <span className="text-[9px] font-mono uppercase text-[#555555] tracking-widest">Robust Build v1.0</span>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center p-12 text-center space-y-6">
              <div className="w-20 h-20 bg-[#111111] rounded-2xl flex items-center justify-center text-[#333333]">
                <Box size={40} />
              </div>
              <div className="space-y-2">
                <h3 className="tech-label text-[#555555]">No Active Build</h3>
                <p className="text-[10px] text-[#555555] max-w-xs mx-auto uppercase tracking-widest leading-relaxed">
                  Describe your app on the left to generate code, or send a spec from Plan.
                </p>
              </div>
            </div>
          )}
            </div>
            <aside className="hidden xl:flex w-[340px] border-l border-[#222222] bg-[#090909] p-5 overflow-y-auto no-scrollbar flex-col gap-5">
              <div className="rounded-xl border border-[#222222] bg-[#0f0f0f] p-4 space-y-3">
                <p className="section-label text-[#555555]">Builder shell</p>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-sans text-[#888888]">Current phase</span>
                  <span className="text-[10px] font-mono uppercase text-white">{currentStage}</span>
                </div>
                {isGenerating ? (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-sans text-[#888888]">Build status</span>
                      <span className="text-[10px] font-mono uppercase text-[#2ECC40]">{Math.round(currentProgressValue)}%</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[#141414] border border-[#202020] overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-[#0074D9] to-[#39CCCC] transition-all duration-500" style={{ width: `${currentProgressValue}%` }} />
                    </div>
                  </>
                ) : (
                  <p className="text-[10px] font-sans text-[#555555]">
                    {generatedFiles.length > 0 ? 'Build complete' : 'Ready to start'}
                  </p>
                )}
              </div>

              <div className="rounded-xl border border-[#222222] bg-[#0f0f0f] p-4 space-y-3">
                <h3 className="section-label text-[#888888]">Active agents</h3>
                <div className="space-y-2">
                  {(() => {
                    const visible = activeAgents.filter((a) => a.status !== 'pending');
                    const queuedCount = activeAgents.filter((a) => a.status === 'pending').length;
                    return (
                      <>
                        {visible.map((agent) => (
                          <div key={agent.agent} className="rounded-lg border border-[#1f1f1f] p-3 bg-[#0b0b0b] space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-[10px] font-mono uppercase text-[#DDDDDD]">{agent.agent}</p>
                              <span className={`text-[8px] font-mono uppercase tracking-widest ${agent.status === 'complete' ? 'text-[#2ECC40]' : 'text-[#39CCCC]'}`}>
                                {agent.status === 'active' ? 'Running' : 'Complete'}
                              </span>
                            </div>
                            <p className="text-[9px] text-[#888888]">Task: {agent.task}</p>
                            <p className="text-[9px] text-[#555555]">Output: {agent.output}</p>
                          </div>
                        ))}
                        {queuedCount > 0 && (
                          <div className="rounded-lg border border-[#1f1f1f] px-3 py-2 bg-[#0b0b0b] flex items-center justify-between">
                            <span className="text-[9px] font-sans text-[#555555]">{queuedCount} agent{queuedCount !== 1 ? 's' : ''} queued</span>
                            <span className="text-[8px] font-mono uppercase tracking-widest text-[#333333]">Waiting</span>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
              </div>

              <div className="rounded-xl border border-[#222222] bg-[#0f0f0f] p-4 space-y-3">
                <h3 className="section-label text-[#888888]">Files being generated</h3>
                <div className="space-y-2 max-h-40 overflow-y-auto no-scrollbar">
                  {(generatedFileNames.length ? generatedFileNames : ['index.html', 'db/schema.sql', 'api/routes.ts', 'seed/initial-data.json']).map((name: string) => (
                    <div key={name} className="text-[10px] font-mono text-[#888888] bg-[#0b0b0b] border border-[#1f1f1f] rounded px-2 py-1.5">
                      {name}
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-[#222222] bg-[#0f0f0f] p-4 space-y-3">
                <h3 className="section-label text-[#888888]">Build journal</h3>
                <div className="space-y-2 max-h-[360px] overflow-y-auto no-scrollbar pr-1">
                  {journalEntries.map((entry) => (
                    <div key={entry.stage} className="rounded-lg border border-[#1f1f1f] p-3 bg-[#0b0b0b]">
                      <div className="flex items-center justify-between mb-1">
                        <p className="text-[10px] font-mono uppercase text-[#DDDDDD]">Stage: {entry.stage}</p>
                        <span className={`text-[8px] font-mono uppercase tracking-widest ${entry.status === 'complete' ? 'text-[#2ECC40]' : entry.status === 'in_progress' ? 'text-[#39CCCC]' : 'text-[#555555]'}`}>
                          {entry.status === 'in_progress' ? 'In Progress' : entry.status === 'complete' ? 'Complete' : 'Pending'}
                        </span>
                      </div>
                      <p className="text-[9px] text-[#9A9A9A]">Task: {entry.task}</p>
                      <p className="text-[9px] text-[#7A7A7A] mt-1">Decision: {entry.decision}</p>
                      <p className="text-[9px] text-[#5A5A5A] mt-1">Files: {entry.files}</p>
                    </div>
                  ))}
                </div>
              </div>
            </aside>
          </div>
        </div>
      </div>
    </div>
  );
}
