import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, ShieldCheck, Zap, ArrowRight, Activity, Clock, Target, Sparkles, X, FileText, ExternalLink, Shield, Copy, Check } from 'lucide-react';
import { toast } from 'sonner';

interface ExecutionPortalProps {
  project: any;
}

export default function ExecutionPortal({ project }: ExecutionPortalProps) {
  const [selectedArtifact, setSelectedArtifact] = useState<any>(null);

  const artifacts = [
    { 
      id: 'art1', 
      title: 'Lead Follow-up Drafts', 
      status: 'Draft', 
      type: 'dm_draft',
      tasks: 3,
      completedTasks: 0,
      details: '3 personalized drafts for high-intent leads.',
      icon: Zap,
      color: 'blue',
      content: [
        { id: 'd1', text: 'Hi Sarah, I saw your post about scaling engineering teams...', status: 'Draft' },
        { id: 'd2', text: 'Marcus, noticed you were looking for better ways to track competitor updates...', status: 'Draft' },
        { id: 'd3', text: 'Alicia, your recent landing page refresh looks great...', status: 'Draft' }
      ]
    },
    { 
      id: 'art2', 
      title: 'Competitor Response Brief', 
      status: 'Reviewed', 
      type: 'competitor_brief',
      tasks: 1,
      completedTasks: 0,
      details: 'Synthesized response to Competitor X pricing update.',
      icon: ShieldCheck,
      color: 'green',
      content: {
        summary: 'Competitor X launched a new enterprise tier at $499/mo.',
        risks: 'Potential churn for our mid-market users who need advanced reporting.',
        positioning: 'Emphasize our "Zero-Config" approach and lower entry price point.'
      }
    },
    { 
      id: 'art3', 
      title: 'Landing Page Variants', 
      status: 'Copied', 
      type: 'landing_page_variant',
      tasks: 4,
      completedTasks: 2,
      details: 'Hero, subhead, CTA, and bullets for refresh.',
      icon: Sparkles,
      color: 'purple',
      content: {
        hero: 'Synthesize Your Growth with Yacht Labs',
        subhead: 'Turn manual signals into reviewable artifacts in seconds.',
        cta: 'Start Your Assist Mode',
        bullets: ['Truthful MVP', 'Manual next steps', 'No fake automation']
      }
    }
  ];

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success('Copied to clipboard');
  };

  const handleComplete = (id: string) => {
    toast.success('Task marked as completed');
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-green-600/20 rounded-xl flex items-center justify-center text-green-500">
              <CheckCircle2 size={24} />
            </div>
            <h2 className="text-xl font-sans font-medium text-zinc-100">Execution Portal</h2>
          </div>
          <p className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest italic">Review artifacts and complete manual next steps</p>
        </div>
        <div className="flex items-center gap-4 px-6 py-3 bg-zinc-900/50 border border-zinc-800 rounded-2xl">
          <div className="flex flex-col items-end">
            <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">Total Tasks</span>
            <span className="text-lg font-sans font-bold text-zinc-100">{artifacts.reduce((acc, art) => acc + art.tasks, 0)}</span>
          </div>
          <Activity size={24} className="text-blue-500" />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {artifacts.map((artifact, i) => (
          <motion.div 
            key={artifact.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className="p-8 bg-zinc-900/30 border border-zinc-800 rounded-[32px] space-y-6 group hover:border-zinc-700 transition-all"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className={`w-12 h-12 bg-${artifact.color}-600/20 rounded-2xl flex items-center justify-center text-${artifact.color}-500`}>
                  <artifact.icon size={24} />
                </div>
                <div>
                  <h3 className="text-sm font-mono uppercase tracking-widest text-zinc-100">{artifact.title}</h3>
                  <p className={`text-[10px] font-mono uppercase tracking-widest ${artifact.status === 'Completed' ? 'text-green-500' : 'text-blue-500'}`}>
                    {artifact.status}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <span className="text-2xl font-sans font-bold text-zinc-100">{artifact.completedTasks}/{artifact.tasks}</span>
                <p className="text-[8px] font-mono uppercase text-zinc-500">Tasks Done</p>
              </div>
            </div>

            <div className="h-1.5 w-full bg-zinc-950 rounded-full overflow-hidden">
              <motion.div 
                initial={{ width: 0 }}
                animate={{ width: `${(artifact.completedTasks / artifact.tasks) * 100}%` }}
                className={`h-full bg-${artifact.color}-500`}
              />
            </div>

            <div className="p-4 bg-zinc-950/50 border border-zinc-900 rounded-xl">
              <p className="text-xs text-zinc-400 leading-relaxed italic">
                "{artifact.details}"
              </p>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-zinc-900">
              <div className="flex items-center gap-2 text-[10px] font-mono text-zinc-600 uppercase">
                <Clock size={12} />
                Generated: 2h ago
              </div>
              <button 
                onClick={() => setSelectedArtifact(artifact)}
                className="flex items-center gap-2 text-[10px] font-mono uppercase text-zinc-400 hover:text-zinc-100 transition-colors"
              >
                View Artifact <ArrowRight size={12} />
              </button>
            </div>
          </motion.div>
        ))}
      </div>

      <AnimatePresence>
        {selectedArtifact && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/90 backdrop-blur-md"
              onClick={() => setSelectedArtifact(null)}
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative bg-zinc-950 border border-zinc-800 p-8 rounded-[32px] w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
            >
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-4">
                  <div className={`w-12 h-12 bg-${selectedArtifact.color}-600/20 rounded-2xl flex items-center justify-center text-${selectedArtifact.color}-500`}>
                    <selectedArtifact.icon size={24} />
                  </div>
                  <div>
                    <h2 className="text-xl font-mono uppercase tracking-tighter text-zinc-100">{selectedArtifact.title}</h2>
                    <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-mono">Artifact Review & Execution</p>
                  </div>
                </div>
                <button onClick={() => setSelectedArtifact(null)} className="text-zinc-500 hover:text-zinc-100 p-2">
                  <X size={24} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto space-y-6 pr-2 custom-scrollbar">
                {selectedArtifact.type === 'dm_draft' && (
                  <div className="space-y-4">
                    {selectedArtifact.content.map((draft: any) => (
                      <div key={draft.id} className="p-6 bg-zinc-900/50 border border-zinc-800 rounded-2xl space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-mono text-blue-500 uppercase tracking-widest font-bold">Draft</span>
                          <div className="flex gap-2">
                            <button 
                              onClick={() => handleCopy(draft.text)}
                              className="p-2 hover:bg-zinc-800 rounded-lg text-zinc-500 hover:text-zinc-100 transition-all"
                            >
                              <Copy size={14} />
                            </button>
                            <button 
                              onClick={() => handleComplete(draft.id)}
                              className="p-2 hover:bg-zinc-800 rounded-lg text-zinc-500 hover:text-green-500 transition-all"
                            >
                              <Check size={14} />
                            </button>
                          </div>
                        </div>
                        <p className="text-xs text-zinc-300 leading-relaxed italic">"{draft.text}"</p>
                      </div>
                    ))}
                  </div>
                )}

                {selectedArtifact.type === 'competitor_brief' && (
                  <div className="p-6 bg-zinc-900/50 border border-zinc-800 rounded-2xl space-y-4">
                    <div>
                      <h4 className="text-[10px] font-mono text-amber-500 uppercase tracking-widest mb-2">Summary</h4>
                      <p className="text-sm text-zinc-300">{selectedArtifact.content.summary}</p>
                    </div>
                    <div>
                      <h4 className="text-[10px] font-mono text-red-500 uppercase tracking-widest mb-2">Risks</h4>
                      <p className="text-sm text-zinc-300">{selectedArtifact.content.risks}</p>
                    </div>
                    <div>
                      <h4 className="text-[10px] font-mono text-green-500 uppercase tracking-widest mb-2">Positioning Response</h4>
                      <p className="text-sm text-zinc-300 italic">"{selectedArtifact.content.positioning}"</p>
                    </div>
                    <div className="pt-4 flex gap-4">
                      <button 
                        onClick={() => handleCopy(JSON.stringify(selectedArtifact.content, null, 2))}
                        className="flex-1 py-3 bg-zinc-800 rounded-xl text-[10px] font-mono uppercase text-zinc-400 hover:text-zinc-100 transition-all flex items-center justify-center gap-2"
                      >
                        <Copy size={12} /> Copy Brief
                      </button>
                      <button 
                        onClick={() => handleComplete(selectedArtifact.id)}
                        className="flex-1 py-3 bg-zinc-100 text-zinc-950 rounded-xl text-[10px] font-mono uppercase font-bold hover:bg-white transition-all flex items-center justify-center gap-2"
                      >
                        <Check size={12} /> Mark Complete
                      </button>
                    </div>
                  </div>
                )}

                {selectedArtifact.type === 'landing_page_variant' && (
                  <div className="space-y-4">
                    {Object.entries(selectedArtifact.content).map(([key, value]: [string, any]) => (
                      <div key={key} className="p-6 bg-zinc-900/50 border border-zinc-800 rounded-2xl space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-mono text-purple-500 uppercase tracking-widest font-bold">{key}</span>
                          <button 
                            onClick={() => handleCopy(Array.isArray(value) ? value.join('\n') : value)}
                            className="p-2 hover:bg-zinc-800 rounded-lg text-zinc-500 hover:text-zinc-100 transition-all"
                          >
                            <Copy size={14} />
                          </button>
                        </div>
                        {Array.isArray(value) ? (
                          <ul className="space-y-1">
                            {value.map((item, i) => (
                              <li key={i} className="text-xs text-zinc-300 flex items-center gap-2">
                                <div className="w-1 h-1 bg-purple-500 rounded-full" /> {item}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-sm text-zinc-100 font-medium">{value}</p>
                        )}
                      </div>
                    ))}
                    <button 
                      onClick={() => handleComplete(selectedArtifact.id)}
                      className="w-full py-4 bg-zinc-100 text-zinc-950 rounded-xl font-mono uppercase text-xs tracking-widest font-bold hover:bg-white transition-all"
                    >
                      Mark All Variants Complete
                    </button>
                  </div>
                )}
              </div>

              <div className="mt-8 pt-6 border-t border-zinc-900 flex justify-between items-center">
                <div className="flex items-center gap-2 text-[10px] font-mono text-zinc-600 uppercase">
                  <Shield size={12} />
                  Manual Execution Mode
                </div>
                <button 
                  onClick={() => setSelectedArtifact(null)}
                  className="px-8 py-3 bg-zinc-900 border border-zinc-800 rounded-xl text-xs font-mono uppercase text-zinc-400 hover:text-zinc-100 transition-all"
                >
                  Close Review
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <div className="p-8 bg-zinc-900/50 border border-zinc-800 rounded-[32px] flex items-center justify-between">
        <div className="flex items-center gap-6">
          <div className="w-16 h-16 bg-blue-600/10 rounded-full flex items-center justify-center text-blue-500 border border-blue-500/20">
            <Sparkles size={32} />
          </div>
          <div>
            <h3 className="text-lg font-sans font-medium text-zinc-100">Manual Execution Mode</h3>
            <p className="text-xs text-zinc-500 mt-1">Yacht Labs synthesizes the artifacts, but you control the final delivery. No autonomous actions without your review.</p>
          </div>
        </div>
        <div className="px-8 py-3 bg-zinc-900 border border-zinc-800 rounded-xl font-mono uppercase text-xs tracking-widest text-zinc-500">
          Assist Mode Active
        </div>
      </div>
    </div>
  );
}
