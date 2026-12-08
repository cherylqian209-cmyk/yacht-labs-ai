import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { TrendingUp, ArrowRight, MessageSquare, Layout, FileText, Sparkles, X, Copy, CheckCircle2, Send } from 'lucide-react';
import { toast } from 'sonner';

interface GrowthPanelProps {
  project: any;
}

export default function GrowthPanel({ project }: GrowthPanelProps) {
  const [selectedAction, setSelectedAction] = useState<any>(null);

  const recommendations = [
    {
      id: 'rec1',
      title: 'Review Outreach Drafts',
      description: '3 new personalized follow-ups generated from recent lead signals.',
      type: 'outreach',
      icon: MessageSquare,
      color: 'blue',
      details: {
        title: 'Lead Follow-up Batch',
        items: [
          { id: 'art1', recipient: 'Sarah Chen', content: 'Hi Sarah, I saw your post about scaling engineering teams. Yacht Labs helps automate the repetitive parts of that process...' },
          { id: 'art2', recipient: 'Marcus Johnson', content: 'Marcus, noticed you were looking for better ways to track competitor updates. We just added a manual signal tracker...' },
          { id: 'art3', recipient: 'Alicia Lopez', content: 'Alicia, your recent landing page refresh looks great. I synthesized a few variants that might help with conversion...' }
        ]
      }
    },
    {
      id: 'rec2',
      title: 'Review Landing Page Revision',
      description: 'New hero section and CTA variants based on your current website copy.',
      type: 'landing_page',
      icon: Layout,
      color: 'purple',
      details: {
        title: 'Landing Page Refresh',
        variants: [
          { label: 'Hero', content: 'Synthesize Your Growth with Yacht Labs' },
          { label: 'Subhead', content: 'Turn manual signals into reviewable artifacts in seconds.' },
          { label: 'CTA', content: 'Start Your Assist Mode' }
        ]
      }
    },
    {
      id: 'rec3',
      title: 'Open Competitor Brief',
      description: 'Synthesized response to Competitor X\'s recent pricing update.',
      type: 'competitor',
      icon: FileText,
      color: 'amber',
      details: {
        title: 'Competitor Response Brief',
        summary: 'Competitor X launched a new enterprise tier at $499/mo.',
        risks: 'Potential churn for our mid-market users who need advanced reporting.',
        positioning: 'Emphasize our "Zero-Config" approach and lower entry price point.'
      }
    }
  ];

  const handleAction = (rec: any) => {
    setSelectedAction(rec);
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success('Copied to clipboard');
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-600/20 rounded-xl flex items-center justify-center text-blue-500">
              <TrendingUp size={24} />
            </div>
            <h2 className="text-xl font-sans font-medium text-zinc-100">Growth Recommendations</h2>
          </div>
          <p className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest italic">Next actions synthesized from your project signals</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {recommendations.map((rec, i) => (
          <motion.div 
            key={rec.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className="p-6 bg-zinc-900/30 border border-zinc-800 rounded-[24px] space-y-4 group hover:border-zinc-700 transition-all cursor-pointer"
            onClick={() => handleAction(rec)}
          >
            <div className={`w-12 h-12 bg-${rec.color}-600/20 rounded-2xl flex items-center justify-center text-${rec.color}-500`}>
              <rec.icon size={24} />
            </div>
            <div>
              <h3 className="text-sm font-mono uppercase tracking-widest text-zinc-100">{rec.title}</h3>
              <p className="text-xs text-zinc-500 mt-2 leading-relaxed">{rec.description}</p>
            </div>
            <div className="flex items-center gap-2 text-[10px] font-mono uppercase text-zinc-400 group-hover:text-zinc-100 transition-colors pt-2">
              Review Action <ArrowRight size={12} />
            </div>
          </motion.div>
        ))}
      </div>

      <AnimatePresence>
        {selectedAction && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/90 backdrop-blur-md"
              onClick={() => setSelectedAction(null)}
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative bg-zinc-950 border border-zinc-800 p-8 rounded-[32px] w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
            >
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-4">
                  <div className={`w-12 h-12 bg-${selectedAction.color}-600/20 rounded-2xl flex items-center justify-center text-${selectedAction.color}-500`}>
                    <selectedAction.icon size={24} />
                  </div>
                  <div>
                    <h2 className="text-xl font-mono uppercase tracking-tighter text-zinc-100">{selectedAction.details.title}</h2>
                    <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-mono">Synthesized Artifact Review</p>
                  </div>
                </div>
                <button onClick={() => setSelectedAction(null)} className="text-zinc-500 hover:text-zinc-100 p-2">
                  <X size={24} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto space-y-6 pr-2 custom-scrollbar">
                {selectedAction.type === 'outreach' && (
                  <div className="space-y-4">
                    {selectedAction.details.items.map((item: any) => (
                      <div key={item.id} className="p-6 bg-zinc-900/50 border border-zinc-800 rounded-2xl space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-mono text-blue-500 uppercase tracking-widest font-bold">To: {item.recipient}</span>
                          <button 
                            onClick={() => handleCopy(item.content)}
                            className="p-2 hover:bg-zinc-800 rounded-lg text-zinc-500 hover:text-zinc-100 transition-all"
                          >
                            <Copy size={14} />
                          </button>
                        </div>
                        <p className="text-xs text-zinc-300 leading-relaxed italic">"{item.content}"</p>
                        <div className="flex justify-end gap-3 pt-2">
                          <button className="px-4 py-2 bg-zinc-800 rounded-lg text-[10px] font-mono uppercase text-zinc-400 hover:text-zinc-100 transition-all">Mark Sent</button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {selectedAction.type === 'landing_page' && (
                  <div className="space-y-4">
                    {selectedAction.details.variants.map((variant: any, i: number) => (
                      <div key={i} className="p-6 bg-zinc-900/50 border border-zinc-800 rounded-2xl space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-mono text-purple-500 uppercase tracking-widest font-bold">{variant.label}</span>
                          <button 
                            onClick={() => handleCopy(variant.content)}
                            className="p-2 hover:bg-zinc-800 rounded-lg text-zinc-500 hover:text-zinc-100 transition-all"
                          >
                            <Copy size={14} />
                          </button>
                        </div>
                        <p className="text-sm text-zinc-100 font-medium">{variant.content}</p>
                      </div>
                    ))}
                  </div>
                )}

                {selectedAction.type === 'competitor' && (
                  <div className="space-y-6">
                    <div className="p-6 bg-zinc-900/50 border border-zinc-800 rounded-2xl space-y-4">
                      <div>
                        <h4 className="text-[10px] font-mono text-amber-500 uppercase tracking-widest mb-2">Summary</h4>
                        <p className="text-sm text-zinc-300">{selectedAction.details.summary}</p>
                      </div>
                      <div>
                        <h4 className="text-[10px] font-mono text-red-500 uppercase tracking-widest mb-2">Risks</h4>
                        <p className="text-sm text-zinc-300">{selectedAction.details.risks}</p>
                      </div>
                      <div>
                        <h4 className="text-[10px] font-mono text-green-500 uppercase tracking-widest mb-2">Positioning Response</h4>
                        <p className="text-sm text-zinc-300 italic">"{selectedAction.details.positioning}"</p>
                      </div>
                    </div>
                    <button 
                      onClick={() => handleCopy(JSON.stringify(selectedAction.details, null, 2))}
                      className="w-full py-4 bg-zinc-900 border border-zinc-800 rounded-xl text-xs font-mono uppercase text-zinc-400 hover:text-zinc-100 transition-all flex items-center justify-center gap-2"
                    >
                      <Copy size={14} /> Copy Full Brief
                    </button>
                  </div>
                )}
              </div>

              <div className="mt-8 pt-6 border-t border-zinc-900 flex justify-end gap-4">
                <button 
                  onClick={() => setSelectedAction(null)}
                  className="px-8 py-3 bg-zinc-100 text-zinc-950 rounded-xl font-mono uppercase text-xs tracking-widest font-bold hover:bg-white transition-all"
                >
                  Complete Review
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
