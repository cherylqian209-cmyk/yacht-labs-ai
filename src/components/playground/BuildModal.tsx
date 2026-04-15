import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X, CheckCircle2, Circle, Loader2, Layers, Database,
  Globe, Server, Zap, FileCode2, Box,
} from 'lucide-react';
import type { UISchema } from '../../lib/playgroundSchema';

interface BuildModalProps {
  schema: UISchema;
  onClose: () => void;
}

type Stage = {
  id: string;
  label: string;
  detail: string;
  duration: number; // ms
  icon: React.FC<{ size?: number; className?: string }>;
};

const STAGES: Stage[] = [
  { id: 'analyze', label: 'Analyzing app structure', detail: 'Parsing pages, components, and data models…', duration: 900, icon: FileCode2 },
  { id: 'plan', label: 'Planning architecture', detail: 'Generating API routes and DB schema…', duration: 1200, icon: Server },
  { id: 'backend', label: 'Generating backend', detail: 'Scaffolding Express + Prisma services…', duration: 1800, icon: Database },
  { id: 'frontend', label: 'Building frontend', detail: 'Compiling React + Tailwind components…', duration: 2000, icon: Layers },
  { id: 'deploy', label: 'Configuring deployment', detail: 'Setting up Vercel + environment vars…', duration: 1300, icon: Globe },
  { id: 'done', label: 'App is ready', detail: 'Your full-stack application is live.', duration: 0, icon: Zap },
];

function deriveAppSummary(schema: UISchema) {
  const page = schema.pages[schema.activePageIndex];
  const allTypes = new Set(page?.components.map((c) => c.type) ?? []);

  const pages = schema.pages.map((p) => ({
    name: p.name,
    components: p.components.map((c) => c.type),
  }));

  const hasAuth = allTypes.has('LoginForm');
  const hasDB = allTypes.has('DataTable') || allTypes.has('MetricCards');
  const hasPayments = allTypes.has('Pricing');

  const backend: string[] = [];
  if (hasAuth) backend.push('Auth (email + OAuth)');
  if (hasDB) backend.push('PostgreSQL via Prisma');
  if (hasPayments) backend.push('Stripe integration');
  backend.push('REST API (Express)');
  backend.push('Vercel deployment');

  return { pages, backend, hasAuth, hasDB, hasPayments };
}

export default function BuildModal({ schema, onClose }: BuildModalProps) {
  const [phase, setPhase] = useState<'review' | 'building' | 'done'>('review');
  const [currentStage, setCurrentStage] = useState(0);
  const [completedStages, setCompletedStages] = useState<Set<number>>(new Set());

  const summary = deriveAppSummary(schema);

  // Run pipeline when building starts
  useEffect(() => {
    if (phase !== 'building') return;

    let stageIdx = 0;
    function runNext() {
      if (stageIdx >= STAGES.length - 1) {
        setCurrentStage(stageIdx);
        setCompletedStages((prev) => new Set([...prev, stageIdx - 1]));
        setPhase('done');
        return;
      }
      setCurrentStage(stageIdx);
      if (stageIdx > 0) {
        setCompletedStages((prev) => new Set([...prev, stageIdx - 1]));
      }
      const duration = STAGES[stageIdx].duration;
      stageIdx++;
      setTimeout(runNext, duration);
    }
    runNext();
  }, [phase]);

  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-50 flex items-center justify-center p-4"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      >
        {/* Backdrop */}
        <motion.div
          className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          onClick={onClose}
        />

        {/* Modal */}
        <motion.div
          className="relative w-full max-w-2xl bg-[#0d0d0d] border border-[#222] rounded-2xl shadow-2xl overflow-hidden"
          initial={{ scale: 0.95, y: 16 }}
          animate={{ scale: 1, y: 0 }}
          exit={{ scale: 0.95, y: 16 }}
          transition={{ type: 'spring', stiffness: 400, damping: 30 }}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-[#1a1a1a]">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center">
                <Box size={14} className="text-white" />
              </div>
              <span className="font-semibold text-white text-sm">
                {phase === 'review' ? 'Review & Build' : phase === 'building' ? 'Building…' : 'Build Complete'}
              </span>
            </div>
            <button
              onClick={onClose}
              className="text-[#555] hover:text-white transition-colors p-1 rounded-lg hover:bg-[#1a1a1a]"
            >
              <X size={18} />
            </button>
          </div>

          {/* Review phase */}
          {phase === 'review' && (
            <div className="p-6 grid grid-cols-2 gap-6">
              {/* Left: detected structure */}
              <div>
                <h3 className="text-xs font-semibold text-[#555] uppercase tracking-widest mb-3">
                  Detected Structure
                </h3>
                <div className="space-y-3">
                  {summary.pages.map((p, i) => (
                    <div key={i} className="bg-[#111] rounded-xl border border-[#1e1e1e] p-3">
                      <div className="text-sm font-medium text-white mb-1.5 flex items-center gap-1.5">
                        <FileCode2 size={13} className="text-indigo-400" />
                        {p.name}
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {p.components.map((type, ci) => (
                          <span key={ci} className="px-2 py-0.5 bg-[#1a1a1a] border border-[#2a2a2a] rounded-md text-[10px] font-mono text-[#888]">
                            {type}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right: suggested backend */}
              <div>
                <h3 className="text-xs font-semibold text-[#555] uppercase tracking-widest mb-3">
                  Suggested Backend
                </h3>
                <div className="space-y-2">
                  {summary.backend.map((item, i) => (
                    <div key={i} className="flex items-center gap-2.5 text-sm text-[#aaa]">
                      <CheckCircle2 size={14} className="text-emerald-500 shrink-0" />
                      {item}
                    </div>
                  ))}
                </div>

                <div className="mt-5 p-3 bg-indigo-950/40 border border-indigo-900/50 rounded-xl">
                  <p className="text-xs text-indigo-300 leading-relaxed">
                    Estimated build time: <strong>~12 seconds</strong>. We'll scaffold a full production-ready codebase you can deploy immediately.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Building / Done phase */}
          {(phase === 'building' || phase === 'done') && (
            <div className="p-6 space-y-3">
              {STAGES.map((stage, i) => {
                const isDone = completedStages.has(i) || (phase === 'done' && i === STAGES.length - 1);
                const isActive = currentStage === i && phase === 'building';
                const isPending = !isDone && !isActive;
                const Icon = stage.icon;

                return (
                  <motion.div
                    key={stage.id}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.05 }}
                    className={`flex items-start gap-3 p-3 rounded-xl transition-all duration-300 ${
                      isActive ? 'bg-indigo-950/40 border border-indigo-900/50' : 'bg-transparent'
                    }`}
                  >
                    <div className="mt-0.5 shrink-0">
                      {isDone ? (
                        <CheckCircle2 size={18} className="text-emerald-500" />
                      ) : isActive ? (
                        <Loader2 size={18} className="text-indigo-400 animate-spin" />
                      ) : (
                        <Circle size={18} className="text-[#333]" />
                      )}
                    </div>
                    <div>
                      <div className={`text-sm font-medium transition-colors ${isDone ? 'text-[#666]' : isActive ? 'text-white' : 'text-[#444]'}`}>
                        {stage.label}
                      </div>
                      {(isActive || isDone) && (
                        <div className={`text-xs mt-0.5 ${isDone ? 'text-[#444]' : 'text-[#666]'}`}>
                          {stage.detail}
                        </div>
                      )}
                    </div>
                    {isDone && i < STAGES.length - 1 && (
                      <div className="ml-auto text-[10px] text-[#333] font-mono">done</div>
                    )}
                  </motion.div>
                );
              })}

              {phase === 'done' && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3 }}
                  className="mt-4 p-4 bg-emerald-950/40 border border-emerald-900/50 rounded-xl flex items-center justify-between"
                >
                  <div>
                    <div className="text-sm font-semibold text-emerald-400">Your app is live 🎉</div>
                    <div className="text-xs text-emerald-700 mt-0.5 font-mono">
                      {schema.name.toLowerCase().replace(/[^a-z0-9]/g, '-')}.vercel.app
                    </div>
                  </div>
                  <button className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold rounded-xl transition-colors">
                    Open app →
                  </button>
                </motion.div>
              )}
            </div>
          )}

          {/* Footer actions */}
          {phase === 'review' && (
            <div className="px-6 py-4 border-t border-[#1a1a1a] flex items-center justify-between">
              <button
                onClick={onClose}
                className="px-4 py-2 text-sm text-[#555] hover:text-white transition-colors"
              >
                Keep editing
              </button>
              <button
                onClick={() => setPhase('building')}
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold rounded-xl transition-colors flex items-center gap-2"
              >
                <Zap size={14} />
                Generate full-stack app
              </button>
            </div>
          )}

          {phase === 'done' && (
            <div className="px-6 py-4 border-t border-[#1a1a1a] flex justify-end">
              <button
                onClick={onClose}
                className="px-4 py-2 text-sm text-[#555] hover:text-white transition-colors"
              >
                Close
              </button>
            </div>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
