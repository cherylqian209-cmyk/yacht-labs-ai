import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Link2,
  ArrowRight,
  Loader2,
  AlertTriangle,
  Lightbulb,
  Zap,
  ChevronRight,
  CornerUpRight,
  RefreshCw,
  CheckCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { trackEvent } from '../lib/analytics';

type SourceType = 'github' | 'replit' | 'lovable' | 'unknown';
type Phase = 'input' | 'analyzing' | 'results';

interface Issue {
  severity: 'high' | 'medium' | 'low';
  issue: string;
  fix: string;
}

interface FeatureSuggestion {
  priority: 'high' | 'medium' | 'low';
  feature: string;
  rationale: string;
}

interface AnalysisResult {
  projectName: string;
  detectedStack: string[];
  summary: string;
  uiIssues: Issue[];
  backendIssues: Issue[];
  featureSuggestions: FeatureSuggestion[];
  upgradeRoadmap: string[];
  rebuildBrief: string;
}

const STATUS_MESSAGES = [
  'Detecting source...',
  'Fetching project content...',
  'Analyzing architecture...',
  'Auditing UI against Laws of UX...',
  'Reviewing backend structure...',
  'Generating feature suggestions...',
  'Compiling upgrade plan...',
];

const EXAMPLE_URLS = [
  'https://github.com/facebook/create-react-app',
  'https://github.com/vercel/next.js',
  'https://github.com/tailwindlabs/tailwindcss',
];

const SOURCE_CONFIG: Record<SourceType, { label: string; color: string; bg: string }> = {
  github: { label: 'GitHub', color: '#4CAF50', bg: '#4CAF5022' },
  replit: { label: 'Replit', color: '#F26207', bg: '#F2620722' },
  lovable: { label: 'Lovable', color: '#EC4899', bg: '#EC489922' },
  unknown: { label: 'URL', color: '#666666', bg: '#66666622' },
};

const SEVERITY_CONFIG: Record<'high' | 'medium' | 'low', { color: string; label: string }> = {
  high: { color: '#FF4444', label: 'HIGH' },
  medium: { color: '#FF9800', label: 'MED' },
  low: { color: '#4CAF50', label: 'LOW' },
};

function detectSource(url: string): SourceType {
  try {
    const normalized = url.startsWith('http') ? url : `https://${url}`;
    const u = new URL(normalized);
    const host = u.hostname.toLowerCase();
    if (host === 'github.com' || host === 'www.github.com') return 'github';
    if (host === 'replit.com' || host === 'www.replit.com') return 'replit';
    if (host === 'lovable.dev' || host === 'lovable.app' || host === 'www.lovable.dev') return 'lovable';
    return 'unknown';
  } catch {
    return 'unknown';
  }
}

export default function Import({ profile }: { profile?: Record<string, unknown> }) {
  const navigate = useNavigate();
  const [url, setUrl] = useState('');
  const [phase, setPhase] = useState<Phase>('input');
  const [sourceType, setSourceType] = useState<SourceType>('unknown');
  const [statusIndex, setStatusIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<AnalysisResult | null>(null);

  useEffect(() => {
    setSourceType(url.trim() ? detectSource(url) : 'unknown');
  }, [url]);

  // Advance status messages while analyzing
  useEffect(() => {
    if (phase !== 'analyzing') return;
    const interval = setInterval(() => {
      setStatusIndex((i) => Math.min(i + 1, STATUS_MESSAGES.length - 1));
      setProgress((p) => Math.min(p + Math.floor(92 / STATUS_MESSAGES.length), 92));
    }, 1800);
    return () => clearInterval(interval);
  }, [phase]);

  const handleAnalyze = useCallback(async () => {
    const trimmedUrl = url.trim();
    if (!trimmedUrl) return;

    setPhase('analyzing');
    setStatusIndex(0);
    setProgress(5);
    trackEvent('import_analyze_started', { sourceType: detectSource(trimmedUrl) });

    try {
      const res = await fetch('/api/import/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: trimmedUrl }),
      });
      const data = await res.json() as { ok: boolean; analysis?: AnalysisResult; error?: { message: string } };

      if (!data.ok || !data.analysis) {
        throw new Error(data.error?.message || 'Analysis failed');
      }

      setProgress(100);
      // Brief pause so the progress bar visually completes before transitioning
      await new Promise((r) => setTimeout(r, 350));
      setResult(data.analysis);
      setPhase('results');
      trackEvent('import_analyze_success', { projectName: data.analysis.projectName });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to analyze project';
      toast.error(message);
      setPhase('input');
    }
  }, [url]);

  const handleRebuild = useCallback(() => {
    if (!result) return;
    sessionStorage.setItem('import_rebuild_brief', result.rebuildBrief);
    trackEvent('import_rebuild_triggered', { projectName: result.projectName });
    navigate('/studio/build');
    toast.success('Upgrade brief loaded — ready to build.');
  }, [result, navigate]);

  const handleReset = () => {
    setPhase('input');
    setResult(null);
    setProgress(0);
    setStatusIndex(0);
  };

  const issueCount = (result?.uiIssues.length ?? 0) + (result?.backendIssues.length ?? 0);

  return (
    <div className="min-h-screen bg-[#050505] text-white">
      <div className="max-w-5xl mx-auto px-8 py-10">

        {/* ── Page header ── */}
        <div className="mb-10">
          <div className="flex items-center gap-3 mb-5">
            <span className="font-mono text-[10px] uppercase tracking-widest text-[#0074D9] border border-[#0074D9]/40 px-2 py-0.5">
              NEW
            </span>
            <span className="font-mono text-[10px] uppercase tracking-widest text-[#444444]">
              Import &amp; Upgrade Engine
            </span>
          </div>
          <h1 className="font-mono text-4xl font-bold tracking-tighter text-white mb-3">
            Import &amp; Upgrade
          </h1>
          <p className="text-[#666666] text-sm font-mono leading-relaxed max-w-2xl">
            Paste a link from GitHub, Replit, or Lovable. We analyze the project, surface every UX
            and architecture problem, then rebuild it with modern patterns and Laws of UX enforced.
          </p>
        </div>

        {/* ── Phases ── */}
        <AnimatePresence mode="wait">

          {/* ─── Input phase ─── */}
          {phase === 'input' && (
            <motion.div
              key="input"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
            >
              {/* URL input row */}
              <div className="relative mb-5">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-[#333333] pointer-events-none">
                  <Link2 size={15} />
                </div>
                <input
                  type="url"
                  value={url}
                  autoFocus
                  onChange={(e) => setUrl(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && url.trim()) handleAnalyze(); }}
                  placeholder="https://github.com/owner/repo"
                  className="w-full bg-[#0A0A0A] border border-[#1E1E1E] focus:border-[#0074D9] text-white font-mono text-sm pl-10 pr-40 py-4 outline-none transition-colors placeholder-[#2E2E2E]"
                />
                {/* Source badge */}
                {url.trim() && (
                  <span
                    className="absolute right-24 top-1/2 -translate-y-1/2 font-mono text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 transition-all"
                    style={{
                      color: SOURCE_CONFIG[sourceType].color,
                      backgroundColor: SOURCE_CONFIG[sourceType].bg,
                    }}
                  >
                    {SOURCE_CONFIG[sourceType].label}
                  </span>
                )}
                <button
                  onClick={handleAnalyze}
                  disabled={!url.trim()}
                  className="absolute right-0 top-0 h-full px-5 bg-white text-black font-mono text-xs font-bold uppercase tracking-widest hover:bg-[#E8E8E8] disabled:opacity-25 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
                >
                  Analyze
                  <ArrowRight size={13} />
                </button>
              </div>

              {/* Supported sources */}
              <div className="flex items-center gap-5 mb-10 text-[#444444] font-mono text-[11px]">
                <span className="uppercase tracking-widest">Supports:</span>
                {(['github', 'replit', 'lovable'] as const).map((src) => (
                  <div key={src} className="flex items-center gap-1.5">
                    <div
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: SOURCE_CONFIG[src].color }}
                    />
                    <span>{SOURCE_CONFIG[src].label}</span>
                  </div>
                ))}
              </div>

              {/* Example URLs */}
              <div className="border border-[#141414] bg-[#080808] p-5">
                <p className="font-mono text-[10px] uppercase tracking-widest text-[#444444] mb-3">
                  Try an example
                </p>
                <div className="flex flex-wrap gap-2">
                  {EXAMPLE_URLS.map((ex) => (
                    <button
                      key={ex}
                      onClick={() => setUrl(ex)}
                      className="font-mono text-xs text-[#0074D9] hover:text-white border border-[#0074D9]/25 hover:border-[#0074D9]/60 px-3 py-1.5 transition-colors"
                    >
                      {ex.replace('https://', '')}
                    </button>
                  ))}
                </div>
              </div>

              {/* What happens next */}
              <div className="mt-8 grid grid-cols-3 gap-4">
                {[
                  { icon: AlertTriangle, color: '#FF9800', title: 'UI Audit', desc: 'Every UX violation flagged against Laws of UX with concrete fixes.' },
                  { icon: Zap, color: '#0074D9', title: 'Backend Review', desc: 'Architecture, patterns, and security issues identified and ranked.' },
                  { icon: Lightbulb, color: '#FFD700', title: 'Feature Suggestions', desc: 'High-impact features your users want, with rationale for each.' },
                ].map(({ icon: Icon, color, title, desc }) => (
                  <div key={title} className="p-4 border border-[#141414] bg-[#080808]">
                    <Icon size={16} className="mb-3" style={{ color }} />
                    <p className="font-mono text-xs font-bold text-white mb-1">{title}</p>
                    <p className="font-mono text-[11px] text-[#555555] leading-relaxed">{desc}</p>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {/* ─── Analyzing phase ─── */}
          {phase === 'analyzing' && (
            <motion.div
              key="analyzing"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="py-24 text-center"
            >
              <Loader2 className="w-10 h-10 text-[#0074D9] animate-spin mx-auto mb-6" />
              <p className="font-mono text-sm text-white mb-1.5">{STATUS_MESSAGES[statusIndex]}</p>
              <p className="font-mono text-xs text-[#444444] mb-10 max-w-sm mx-auto truncate">{url}</p>

              {/* Progress bar */}
              <div className="max-w-xs mx-auto">
                <div className="h-px bg-[#141414] relative overflow-hidden">
                  <motion.div
                    className="absolute inset-y-0 left-0 bg-[#0074D9]"
                    animate={{ width: `${progress}%` }}
                    transition={{ duration: 0.9, ease: 'easeOut' }}
                  />
                </div>
                <div className="flex justify-between mt-1.5">
                  <span className="font-mono text-[9px] text-[#333333] uppercase tracking-widest">Analyzing</span>
                  <span className="font-mono text-[9px] text-[#333333]">{progress}%</span>
                </div>
              </div>
            </motion.div>
          )}

          {/* ─── Results phase ─── */}
          {phase === 'results' && result && (
            <motion.div
              key="results"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
            >
              {/* Result header */}
              <div className="flex items-start justify-between mb-6">
                <div>
                  <h2 className="font-mono text-xl font-bold text-white">{result.projectName}</h2>
                  <p className="font-mono text-xs text-[#444444] mt-0.5 truncate max-w-sm">{url}</p>
                </div>
                <button
                  onClick={handleReset}
                  className="flex items-center gap-1.5 font-mono text-xs text-[#444444] hover:text-white border border-[#1E1E1E] hover:border-[#333333] px-3 py-1.5 transition-colors"
                >
                  <RefreshCw size={11} />
                  New Import
                </button>
              </div>

              {/* Project summary card */}
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05 }}
                className="bg-[#080808] border border-[#141414] p-5 mb-5"
              >
                <div className="flex flex-wrap gap-1.5 mb-3">
                  {result.detectedStack.map((tech, i) => (
                    <span
                      key={i}
                      className="font-mono text-[10px] uppercase tracking-wider text-[#777777] bg-[#111111] border border-[#1E1E1E] px-2 py-0.5"
                    >
                      {tech}
                    </span>
                  ))}
                </div>
                <p className="text-[#BBBBBB] text-sm leading-relaxed font-mono">{result.summary}</p>

                {/* Quick stats */}
                <div className="flex items-center gap-6 mt-4 pt-4 border-t border-[#141414]">
                  {[
                    { label: 'UI Issues', value: result.uiIssues.length, color: '#FF9800' },
                    { label: 'Backend Issues', value: result.backendIssues.length, color: '#0074D9' },
                    { label: 'Feature Ideas', value: result.featureSuggestions.length, color: '#FFD700' },
                    { label: 'Roadmap Steps', value: result.upgradeRoadmap.length, color: '#4CAF50' },
                  ].map(({ label, value, color }) => (
                    <div key={label}>
                      <p className="font-mono text-lg font-bold" style={{ color }}>{value}</p>
                      <p className="font-mono text-[10px] text-[#444444] uppercase tracking-widest">{label}</p>
                    </div>
                  ))}
                </div>
              </motion.div>

              {/* Issues grid */}
              <div className="grid grid-cols-2 gap-4 mb-4">

                {/* UI Audit */}
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.12 }}
                  className="bg-[#080808] border border-[#141414] p-5"
                >
                  <div className="flex items-center gap-2 mb-4">
                    <AlertTriangle size={13} className="text-[#FF9800]" />
                    <span className="font-mono text-[11px] uppercase tracking-widest text-white font-bold">
                      UI Audit
                    </span>
                    <span className="ml-auto font-mono text-[10px] text-[#444444]">
                      {result.uiIssues.length} issues
                    </span>
                  </div>
                  {result.uiIssues.length === 0 ? (
                    <div className="flex items-center gap-2 text-[#4CAF50]">
                      <CheckCircle size={13} />
                      <span className="font-mono text-xs">No major UI issues found</span>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {result.uiIssues.slice(0, 5).map((issue, i) => (
                        <div
                          key={i}
                          className="border-l-2 pl-3 py-0.5"
                          style={{ borderColor: SEVERITY_CONFIG[issue.severity].color }}
                        >
                          <span
                            className="font-mono text-[9px] font-bold uppercase tracking-widest"
                            style={{ color: SEVERITY_CONFIG[issue.severity].color }}
                          >
                            {SEVERITY_CONFIG[issue.severity].label}
                          </span>
                          <p className="font-mono text-[11px] text-[#CCCCCC] mt-0.5 leading-relaxed">
                            {issue.issue}
                          </p>
                          <p className="font-mono text-[10px] text-[#555555] mt-0.5">
                            → {issue.fix}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>

                {/* Backend Review */}
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.18 }}
                  className="bg-[#080808] border border-[#141414] p-5"
                >
                  <div className="flex items-center gap-2 mb-4">
                    <Zap size={13} className="text-[#0074D9]" />
                    <span className="font-mono text-[11px] uppercase tracking-widest text-white font-bold">
                      Backend Review
                    </span>
                    <span className="ml-auto font-mono text-[10px] text-[#444444]">
                      {result.backendIssues.length} issues
                    </span>
                  </div>
                  {result.backendIssues.length === 0 ? (
                    <div className="flex items-center gap-2 text-[#4CAF50]">
                      <CheckCircle size={13} />
                      <span className="font-mono text-xs">No major backend issues found</span>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {result.backendIssues.slice(0, 5).map((issue, i) => (
                        <div
                          key={i}
                          className="border-l-2 pl-3 py-0.5"
                          style={{ borderColor: SEVERITY_CONFIG[issue.severity].color }}
                        >
                          <span
                            className="font-mono text-[9px] font-bold uppercase tracking-widest"
                            style={{ color: SEVERITY_CONFIG[issue.severity].color }}
                          >
                            {SEVERITY_CONFIG[issue.severity].label}
                          </span>
                          <p className="font-mono text-[11px] text-[#CCCCCC] mt-0.5 leading-relaxed">
                            {issue.issue}
                          </p>
                          <p className="font-mono text-[10px] text-[#555555] mt-0.5">
                            → {issue.fix}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
              </div>

              {/* Feature Suggestions */}
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.24 }}
                className="bg-[#080808] border border-[#141414] p-5 mb-4"
              >
                <div className="flex items-center gap-2 mb-4">
                  <Lightbulb size={13} className="text-[#FFD700]" />
                  <span className="font-mono text-[11px] uppercase tracking-widest text-white font-bold">
                    Feature Suggestions
                  </span>
                  <span className="ml-auto font-mono text-[10px] text-[#444444]">
                    {result.featureSuggestions.length} ideas
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {result.featureSuggestions.slice(0, 6).map((s, i) => (
                    <div key={i} className="flex items-start gap-2.5 p-3 bg-[#0D0D0D] border border-[#161616]">
                      <div
                        className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0"
                        style={{ backgroundColor: SEVERITY_CONFIG[s.priority].color }}
                      />
                      <div>
                        <p className="font-mono text-[11px] font-semibold text-white">{s.feature}</p>
                        <p className="font-mono text-[10px] text-[#555555] mt-0.5 leading-relaxed">
                          {s.rationale}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>

              {/* Upgrade Roadmap */}
              {result.upgradeRoadmap.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.30 }}
                  className="bg-[#080808] border border-[#141414] p-5 mb-6"
                >
                  <div className="flex items-center gap-2 mb-4">
                    <ChevronRight size={13} className="text-[#0074D9]" />
                    <span className="font-mono text-[11px] uppercase tracking-widest text-white font-bold">
                      Upgrade Roadmap
                    </span>
                  </div>
                  <div className="space-y-2.5">
                    {result.upgradeRoadmap.map((step, i) => (
                      <div key={i} className="flex items-start gap-3">
                        <span className="font-mono text-[10px] text-[#0074D9] w-5 flex-shrink-0 font-bold">
                          {String(i + 1).padStart(2, '0')}
                        </span>
                        <span className="font-mono text-[11px] text-[#888888] leading-relaxed">{step}</span>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}

              {/* Rebuild CTA */}
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.36 }}
                className="flex items-center justify-between p-5 border border-[#0074D9]/30 bg-[#0074D9]/5"
              >
                <div>
                  <p className="font-mono text-sm font-bold text-white">
                    {issueCount > 0 ? `${issueCount} issues found. Ready to rebuild?` : 'Analysis complete. Ready to rebuild?'}
                  </p>
                  <p className="font-mono text-xs text-[#555555] mt-0.5">
                    Your upgrade brief is pre-loaded into Yacht Labs Build.
                  </p>
                </div>
                <button
                  onClick={handleRebuild}
                  className="flex items-center gap-2 bg-[#0074D9] text-white font-mono text-xs font-bold uppercase tracking-widest px-6 py-3 hover:bg-[#0085F5] active:bg-[#0063C0] transition-colors flex-shrink-0"
                >
                  Rebuild in Yacht Labs
                  <CornerUpRight size={13} />
                </button>
              </motion.div>
            </motion.div>
          )}

        </AnimatePresence>
      </div>
    </div>
  );
}
