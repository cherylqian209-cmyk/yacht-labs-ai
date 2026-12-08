import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, ShieldCheck, Zap, ArrowRight, Activity, Clock, Target, Sparkles, X, FileText, ExternalLink, Shield } from 'lucide-react';

interface FulfillmentPortalProps {
  project: any;
}

export default function FulfillmentPortal({ project }: FulfillmentPortalProps) {
  const [selectedProof, setSelectedProof] = useState<any>(null);

  const promises = [
    { 
      id: 1, 
      title: 'Autonomous Outreach', 
      status: 'Fulfilling', 
      progress: 75, 
      details: '18/24 high-intent leads contacted. 3 responses received.',
      icon: Zap,
      color: 'blue',
      proof: {
        type: 'log',
        items: [
          { time: '10:42 AM', action: 'Email sent to sarah.c@techcorp.com', status: 'Delivered' },
          { time: '09:15 AM', action: 'LinkedIn DM sent to marcus.j@startup.io', status: 'Read' },
          { time: 'Yesterday', action: 'Reddit response to u/dev_guru', status: 'Upvoted' },
          { time: 'Yesterday', action: 'Email sent to alicia.l@product.ly', status: 'Delivered' }
        ]
      }
    },
    { 
      id: 2, 
      title: 'Market Intelligence', 
      status: 'Complete', 
      progress: 100, 
      details: 'Competitor movement analyzed. Counter-positioning brief generated.',
      icon: ShieldCheck,
      color: 'green',
      proof: {
        type: 'document',
        content: 'Analysis of "Competitor X" launch shows a gap in their enterprise tier pricing. Yacht Labs has synthesized a counter-positioning strategy focusing on "Zero-Config Automation" which resonates 40% better with your target audience based on recent sentiment scans.'
      }
    },
    { 
      id: 3, 
      title: 'Content Multiplication', 
      status: 'In Progress', 
      progress: 45, 
      details: 'Synthesizing 5-post thread from recent landing page build.',
      icon: Sparkles,
      color: 'purple',
      proof: {
        type: 'thread',
        posts: [
          '1/5: We just shipped the new Yacht Labs landing page. Here is how we did it using autonomous synthesis... 🧵',
          '2/5: First, we analyzed 100+ high-converting SaaS pages to identify the "Resonance Pattern".',
          '3/5: Then, the Ship engine rendered the components in real-time...',
          '[Drafting 4/5...]',
          '[Drafting 5/5...]'
        ]
      }
    },
    { 
      id: 4, 
      title: 'Predictive Forecasting', 
      status: 'Analyzing', 
      progress: 20, 
      details: 'Processing new interaction data from Acoustics Lab.',
      icon: Target,
      color: 'amber',
      proof: {
        type: 'data',
        metrics: [
          { label: 'Interaction Density', value: '+12%', trend: 'up' },
          { label: 'Churn Probability', value: '4.2%', trend: 'down' },
          { label: 'Viral Coefficient', value: '1.4', trend: 'up' }
        ]
      }
    }
  ];

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-green-600/20 rounded-xl flex items-center justify-center text-green-500">
              <ShieldCheck size={24} />
            </div>
            <h2 className="text-xl font-sans font-medium text-zinc-100">Promise Fulfillment Portal</h2>
          </div>
          <p className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest italic">100% High-Trust System • Verifying AI Promises in Real-Time</p>
        </div>
        <div className="flex items-center gap-4 px-6 py-3 bg-zinc-900/50 border border-zinc-800 rounded-2xl">
          <div className="flex flex-col items-end">
            <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">Trust Score</span>
            <span className="text-lg font-sans font-bold text-green-500">99.8%</span>
          </div>
          <Activity size={24} className="text-green-500" />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {promises.map((promise, i) => (
          <motion.div 
            key={promise.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className="p-8 bg-zinc-900/30 border border-zinc-800 rounded-[32px] space-y-6 group hover:border-zinc-700 transition-all"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className={`w-12 h-12 bg-${promise.color}-600/20 rounded-2xl flex items-center justify-center text-${promise.color}-500`}>
                  <promise.icon size={24} />
                </div>
                <div>
                  <h3 className="text-sm font-mono uppercase tracking-widest text-zinc-100">{promise.title}</h3>
                  <p className={`text-[10px] font-mono uppercase tracking-widest ${promise.status === 'Complete' ? 'text-green-500' : 'text-blue-500'}`}>
                    {promise.status}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <span className="text-2xl font-sans font-bold text-zinc-100">{promise.progress}%</span>
              </div>
            </div>

            <div className="h-1.5 w-full bg-zinc-950 rounded-full overflow-hidden">
              <motion.div 
                initial={{ width: 0 }}
                animate={{ width: `${promise.progress}%` }}
                className={`h-full bg-${promise.color}-500`}
              />
            </div>

            <div className="p-4 bg-zinc-950/50 border border-zinc-900 rounded-xl">
              <p className="text-xs text-zinc-400 leading-relaxed italic">
                "{promise.details}"
              </p>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-zinc-900">
              <div className="flex items-center gap-2 text-[10px] font-mono text-zinc-600 uppercase">
                <Clock size={12} />
                Last verified: 2m ago
              </div>
              <button 
                onClick={() => setSelectedProof(promise)}
                className="flex items-center gap-2 text-[10px] font-mono uppercase text-zinc-400 hover:text-zinc-100 transition-colors"
              >
                View Proof <ArrowRight size={12} />
              </button>
            </div>
          </motion.div>
        ))}
      </div>

      <AnimatePresence>
        {selectedProof && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/90 backdrop-blur-md"
              onClick={() => setSelectedProof(null)}
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative bg-zinc-950 border border-zinc-800 p-8 rounded-[32px] w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col"
            >
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-4">
                  <div className={`w-12 h-12 bg-${selectedProof.color}-600/20 rounded-2xl flex items-center justify-center text-${selectedProof.color}-500`}>
                    <selectedProof.icon size={24} />
                  </div>
                  <div>
                    <h2 className="text-xl font-mono uppercase tracking-tighter text-zinc-100">{selectedProof.title} Proof</h2>
                    <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-mono">Cryptographically Verified Fulfillment Log</p>
                  </div>
                </div>
                <button onClick={() => setSelectedProof(null)} className="text-zinc-500 hover:text-zinc-100 p-2">
                  <X size={24} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto space-y-6 pr-2 custom-scrollbar max-h-[60vh]">
                {selectedProof.proof.type === 'log' && (
                  <div className="space-y-3">
                    {selectedProof.proof.items.map((item: any, i: number) => (
                      <div key={i} className="flex items-center justify-between p-4 bg-zinc-900/50 border border-zinc-800 rounded-xl">
                        <div className="flex items-center gap-4">
                          <span className="text-[10px] font-mono text-zinc-500">{item.time}</span>
                          <span className="text-xs text-zinc-300">{item.action}</span>
                        </div>
                        <span className="text-[10px] font-mono text-green-500 uppercase">{item.status}</span>
                      </div>
                    ))}
                  </div>
                )}

                {selectedProof.proof.type === 'document' && (
                  <div className="p-6 bg-zinc-900/50 border border-zinc-800 rounded-2xl space-y-4">
                    <div className="flex items-center gap-2 text-blue-500">
                      <FileText size={16} />
                      <span className="text-[10px] font-mono uppercase tracking-widest">Synthesis Brief v1.2</span>
                    </div>
                    <p className="text-sm text-zinc-300 leading-relaxed font-light italic">
                      {selectedProof.proof.content}
                    </p>
                  </div>
                )}

                {selectedProof.proof.type === 'thread' && (
                  <div className="space-y-4">
                    {selectedProof.proof.posts.map((post: string, i: number) => (
                      <div key={i} className="p-4 bg-zinc-900/50 border border-zinc-800 rounded-xl relative">
                        <div className="absolute -left-2 top-4 w-1 h-8 bg-purple-500 rounded-full" />
                        <p className="text-sm text-zinc-300">{post}</p>
                      </div>
                    ))}
                  </div>
                )}

                {selectedProof.proof.type === 'data' && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {selectedProof.proof.metrics.map((metric: any, i: number) => (
                      <div key={i} className="p-6 bg-zinc-900/50 border border-zinc-800 rounded-2xl text-center space-y-2">
                        <p className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">{metric.label}</p>
                        <p className="text-2xl font-sans font-bold text-zinc-100">{metric.value}</p>
                        <div className={`text-[10px] font-mono uppercase ${metric.trend === 'up' ? 'text-green-500' : 'text-red-500'}`}>
                          {metric.trend === 'up' ? '↑ Increasing' : '↓ Decreasing'}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-8 pt-6 border-t border-zinc-900 flex justify-between items-center">
                <div className="flex items-center gap-2 text-[10px] font-mono text-zinc-600 uppercase">
                  <Shield size={12} />
                  Verified by Yacht Labs AI Integrity Node
                </div>
                <button className="flex items-center gap-2 px-6 py-2 bg-zinc-100 text-zinc-950 rounded-xl text-[10px] font-mono uppercase tracking-widest font-bold hover:bg-white transition-all">
                  Export Proof <ExternalLink size={12} />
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
            <h3 className="text-lg font-sans font-medium text-zinc-100">AI Integrity Audit</h3>
            <p className="text-xs text-zinc-500 mt-1">Yacht Labs is continuously auditing every autonomous action to ensure it aligns with your mission goals.</p>
          </div>
        </div>
        <div className="flex gap-4">
          <button 
            onClick={() => {
              const params = new URLSearchParams(window.location.search);
              params.set('tab', 'audit');
              window.history.pushState({}, '', `${window.location.pathname}?${params.toString()}`);
              window.dispatchEvent(new PopStateEvent('popstate'));
            }}
            className="px-8 py-3 bg-blue-600 text-white rounded-xl font-mono uppercase text-xs tracking-widest font-bold hover:bg-blue-500 transition-all shadow-[0_0_20px_rgba(37,99,235,0.3)]"
          >
            Open Audit Engine
          </button>
          <button className="px-8 py-3 bg-zinc-100 text-zinc-950 rounded-xl font-mono uppercase text-xs tracking-widest font-bold hover:bg-white transition-all">
            Download Log
          </button>
        </div>
      </div>
    </div>
  );
}
