import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, ArrowRight, FileText, Sparkles, X, Copy, CheckCircle2, Loader2, Globe, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

interface IntelligencePanelProps {
  project: any;
}

export default function IntelligencePanel({ project }: IntelligencePanelProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedBrief, setGeneratedBrief] = useState<any>(null);
  const [formData, setFormData] = useState({ sourceText: '', sourceUrl: '' });

  const [savedBriefs, setSavedBriefs] = useState([
    {
      id: 'b1',
      title: 'Competitor X Pricing Update',
      summary: 'Competitor X launched a new enterprise tier at $499/mo.',
      risks: 'Potential churn for our mid-market users who need advanced reporting.',
      positioning: 'Emphasize our "Zero-Config" approach and lower entry price point.',
      createdAt: '2h ago'
    }
  ]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.sourceText && !formData.sourceUrl) {
      toast.error('Please provide source text or a URL');
      return;
    }

    setIsGenerating(true);
    
    // Simulate LLM generation
    await new Promise(resolve => setTimeout(resolve, 2000));

    const brief = {
      id: Math.random().toString(36).substr(2, 9),
      title: formData.sourceUrl ? `Analysis: ${formData.sourceUrl.replace('https://', '').split('/')[0]}` : 'Competitor Update Analysis',
      summary: "Competitor analysis synthesized from provided input. They appear to be moving towards a more integrated ecosystem approach, which might impact our standalone positioning.",
      risks: "Increased friction for users who prefer modular tools; potential loss of market share in the 'Best-of-Breed' segment.",
      positioning: "Double down on our 'Modular & Truthful' messaging. Highlight how Yacht Labs integrates with existing workflows rather than replacing them.",
      createdAt: 'Just now'
    };

    setGeneratedBrief(brief);
    setIsGenerating(false);
    toast.success('Intelligence brief synthesized');
  };

  const handleSave = () => {
    if (generatedBrief) {
      setSavedBriefs([generatedBrief, ...savedBriefs]);
      setGeneratedBrief(null);
      setFormData({ sourceText: '', sourceUrl: '' });
      toast.success('Brief saved to Intelligence Lab');
    }
  };

  const handleDelete = (id: string) => {
    setSavedBriefs(savedBriefs.filter(b => b.id !== id));
    toast.success('Brief deleted');
  };

  const handleCopy = (brief: any) => {
    const text = `Title: ${brief.title}\nSummary: ${brief.summary}\nRisks: ${brief.risks}\nPositioning: ${brief.positioning}`;
    navigator.clipboard.writeText(text);
    toast.success('Brief copied to clipboard');
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-amber-600/20 rounded-xl flex items-center justify-center text-amber-500">
              <Search size={24} />
            </div>
            <h2 className="text-xl font-sans font-medium text-zinc-100">Competitive Intelligence</h2>
          </div>
          <p className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest italic">Synthesize competitor updates into actionable positioning briefs</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Input Form */}
        <div className="lg:col-span-1 space-y-6">
          <div className="p-8 bg-zinc-900/30 border border-zinc-800 rounded-[32px] space-y-6">
            <div className="flex items-center gap-3">
              <Plus size={20} className="text-amber-500" />
              <h3 className="text-sm font-mono uppercase tracking-widest text-zinc-100">Add Signal</h3>
            </div>
            
            <form onSubmit={handleGenerate} className="space-y-6">
              <div className="space-y-4">
                <div>
                  <label className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest mb-2 block">Competitor Update / Notes</label>
                  <textarea 
                    value={formData.sourceText}
                    onChange={(e) => setFormData({ ...formData, sourceText: e.target.value })}
                    placeholder="Paste competitor announcement, pricing update, or news article..."
                    className="w-full h-40 bg-zinc-950 border border-zinc-800 rounded-2xl p-4 text-sm text-zinc-100 focus:outline-none focus:border-zinc-600 transition-all resize-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest mb-2 block">Source URL (Optional)</label>
                  <div className="relative">
                    <Globe size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-600" />
                    <input 
                      type="url"
                      value={formData.sourceUrl}
                      onChange={(e) => setFormData({ ...formData, sourceUrl: e.target.value })}
                      placeholder="https://competitor.com/news"
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-4 pl-10 text-sm text-zinc-100 focus:outline-none focus:border-zinc-600 transition-all"
                    />
                  </div>
                </div>
              </div>

              <button 
                type="submit"
                disabled={isGenerating}
                className="w-full py-4 bg-zinc-100 text-zinc-950 rounded-xl font-mono uppercase text-xs tracking-widest font-bold hover:bg-white transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isGenerating ? (
                  <>
                    <Loader2 size={16} className="animate-spin" /> Analyzing...
                  </>
                ) : (
                  <>
                    <Sparkles size={16} /> Synthesize Brief
                  </>
                )}
              </button>
            </form>
          </div>
        </div>

        {/* Results & Saved Briefs */}
        <div className="lg:col-span-2 space-y-8">
          <AnimatePresence mode="wait">
            {generatedBrief ? (
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="p-8 bg-zinc-900/50 border border-amber-500/30 rounded-[32px] space-y-6"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Sparkles size={20} className="text-amber-500" />
                    <h3 className="text-sm font-mono uppercase tracking-widest text-zinc-100">Synthesized Brief</h3>
                  </div>
                  <button onClick={() => setGeneratedBrief(null)} className="text-zinc-500 hover:text-zinc-100 p-1">
                    <X size={20} />
                  </button>
                </div>

                <div className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <h4 className="text-[10px] font-mono text-amber-500 uppercase tracking-widest">Summary</h4>
                      <p className="text-sm text-zinc-300 leading-relaxed">{generatedBrief.summary}</p>
                    </div>
                    <div className="space-y-2">
                      <h4 className="text-[10px] font-mono text-red-500 uppercase tracking-widest">Risks</h4>
                      <p className="text-sm text-zinc-300 leading-relaxed">{generatedBrief.risks}</p>
                    </div>
                  </div>
                  <div className="p-6 bg-zinc-950/50 border border-zinc-800 rounded-2xl space-y-2">
                    <h4 className="text-[10px] font-mono text-green-500 uppercase tracking-widest">Positioning Response</h4>
                    <p className="text-sm text-zinc-100 italic leading-relaxed">"{generatedBrief.positioning}"</p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <button 
                    onClick={handleSave}
                    className="flex-1 py-4 bg-zinc-100 text-zinc-950 rounded-xl font-mono uppercase text-xs tracking-widest font-bold hover:bg-white transition-all flex items-center justify-center gap-2"
                  >
                    Save to Lab
                  </button>
                  <button 
                    onClick={() => handleCopy(generatedBrief)}
                    className="flex-1 py-4 bg-zinc-900 border border-zinc-800 rounded-xl text-xs font-mono uppercase text-zinc-400 hover:text-zinc-100 transition-all flex items-center justify-center gap-2"
                  >
                    <Copy size={16} /> Copy Brief
                  </button>
                </div>
              </motion.div>
            ) : (
              <div className="space-y-6">
                <h3 className="text-[10px] font-mono uppercase tracking-widest text-zinc-500 flex items-center gap-2">
                  <FileText size={12} /> Saved Intelligence Briefs
                </h3>
                
                <div className="grid grid-cols-1 gap-6">
                  {savedBriefs.map((brief) => (
                    <motion.div 
                      key={brief.id}
                      layout
                      className="p-6 bg-zinc-900/30 border border-zinc-800 rounded-2xl space-y-4 group hover:border-zinc-700 transition-all"
                    >
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-sans font-medium text-zinc-100">{brief.title}</h4>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-mono text-zinc-600 uppercase">{brief.createdAt}</span>
                          <button 
                            onClick={() => handleCopy(brief)}
                            className="p-2 text-zinc-600 hover:text-zinc-100 transition-colors"
                          >
                            <Copy size={14} />
                          </button>
                          <button 
                            onClick={() => handleDelete(brief.id)}
                            className="p-2 text-zinc-600 hover:text-red-500 transition-colors"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                      <p className="text-xs text-zinc-400 line-clamp-2 italic">"{brief.positioning}"</p>
                      <button className="text-[10px] font-mono uppercase text-amber-500 hover:text-amber-400 transition-colors flex items-center gap-2">
                        View Full Brief <ArrowRight size={12} />
                      </button>
                    </motion.div>
                  ))}
                </div>
              </div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
