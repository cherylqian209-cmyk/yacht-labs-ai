import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Layers, ArrowRight, MessageSquare, Layout, FileText, Sparkles, X, Copy, CheckCircle2, Send, Loader2, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';

interface TemplateLibraryProps {
  project: any;
}

export default function TemplateLibrary({ project }: TemplateLibraryProps) {
  const [selectedTemplate, setSelectedTemplate] = useState<any>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedArtifact, setGeneratedArtifact] = useState<any>(null);
  const [formData, setFormData] = useState({ sourceText: '', sourceUrl: '' });

  const templates = [
    {
      id: 'lead-follow-up',
      title: 'Lead Follow-up',
      description: 'Generate 3 short drafts from lead notes or social signals.',
      icon: MessageSquare,
      color: 'blue',
      type: 'lead',
      placeholder: 'Paste lead notes, a recent tweet, or LinkedIn post here...'
    },
    {
      id: 'landing-page-refresh',
      title: 'Landing Page Refresh',
      description: 'Generate hero, subhead, CTA, and bullets from existing copy.',
      icon: Layout,
      color: 'purple',
      type: 'website',
      placeholder: 'Paste your current landing page copy or a URL...'
    },
    {
      id: 'competitor-response',
      title: 'Competitor Response',
      description: 'Generate summary, risks, and positioning from a competitor update.',
      icon: FileText,
      color: 'amber',
      type: 'competitor',
      placeholder: 'Paste a competitor announcement, pricing update, or news article...'
    },
    {
      id: 'content-repurpose',
      title: 'Content Repurpose',
      description: 'Turn a long-form post or article into a social thread.',
      icon: Sparkles,
      color: 'green',
      type: 'content',
      placeholder: 'Paste an article, blog post, or long-form content here...'
    }
  ];

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.sourceText && !formData.sourceUrl) {
      toast.error('Please provide source text or a URL');
      return;
    }

    setIsGenerating(true);
    
    // Simulate LLM generation
    await new Promise(resolve => setTimeout(resolve, 2000));

    let artifact: any = {
      id: Math.random().toString(36).substr(2, 9),
      type: selectedTemplate.id,
      title: `${selectedTemplate.title} Artifact`,
      createdAt: new Date().toISOString()
    };

    if (selectedTemplate.id === 'lead-follow-up') {
      artifact.content = [
        "Hi, I saw your recent post about scaling engineering teams. Yacht Labs helps automate the repetitive parts of that process...",
        "Noticed you were looking for better ways to track competitor updates. We just added a manual signal tracker that might help.",
        "Your recent landing page refresh looks great. I synthesized a few variants that might help with conversion..."
      ];
    } else if (selectedTemplate.id === 'landing-page-refresh') {
      artifact.content = {
        hero: "Synthesize Your Growth with Yacht Labs",
        subhead: "Turn manual signals into reviewable artifacts in seconds.",
        cta: "Start Your Assist Mode",
        bullets: [
          "Truthful MVP structure",
          "Manual next steps",
          "No fake automation",
          "Operational honesty"
        ]
      };
    } else if (selectedTemplate.id === 'competitor-response') {
      artifact.content = {
        summary: "Competitor X launched a new enterprise tier at $499/mo.",
        risks: "Potential churn for our mid-market users who need advanced reporting.",
        positioning: "Emphasize our 'Zero-Config' approach and lower entry price point."
      };
    } else {
      artifact.content = "Repurposed content thread draft goes here...";
    }

    setGeneratedArtifact(artifact);
    setIsGenerating(false);
    toast.success('Artifact synthesized successfully');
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
            <div className="w-10 h-10 bg-purple-600/20 rounded-xl flex items-center justify-center text-purple-500">
              <Layers size={24} />
            </div>
            <h2 className="text-xl font-sans font-medium text-zinc-100">Template Library</h2>
          </div>
          <p className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest italic">Select a template to synthesize a new artifact</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {templates.map((template, i) => (
          <motion.div 
            key={template.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className="p-6 bg-zinc-900/30 border border-zinc-800 rounded-[24px] space-y-4 group hover:border-zinc-700 transition-all cursor-pointer flex flex-col h-full"
            onClick={() => {
              setSelectedTemplate(template);
              setGeneratedArtifact(null);
              setFormData({ sourceText: '', sourceUrl: '' });
            }}
          >
            <div className={`w-12 h-12 bg-${template.color}-600/20 rounded-2xl flex items-center justify-center text-${template.color}-500`}>
              <template.icon size={24} />
            </div>
            <div className="flex-1">
              <h3 className="text-sm font-mono uppercase tracking-widest text-zinc-100">{template.title}</h3>
              <p className="text-xs text-zinc-500 mt-2 leading-relaxed">{template.description}</p>
            </div>
            <div className="flex items-center gap-2 text-[10px] font-mono uppercase text-zinc-400 group-hover:text-zinc-100 transition-colors pt-2">
              Use Template <ArrowRight size={12} />
            </div>
          </motion.div>
        ))}
      </div>

      <AnimatePresence>
        {selectedTemplate && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/90 backdrop-blur-md"
              onClick={() => {
                if (!isGenerating) setSelectedTemplate(null);
              }}
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative bg-zinc-950 border border-zinc-800 p-8 rounded-[32px] w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-4">
                  <div className={`w-12 h-12 bg-${selectedTemplate.color}-600/20 rounded-2xl flex items-center justify-center text-${selectedTemplate.color}-500`}>
                    <selectedTemplate.icon size={24} />
                  </div>
                  <div>
                    <h2 className="text-xl font-mono uppercase tracking-tighter text-zinc-100">{selectedTemplate.title}</h2>
                    <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-mono">Synthesis Input</p>
                  </div>
                </div>
                <button 
                  onClick={() => setSelectedTemplate(null)} 
                  disabled={isGenerating}
                  className="text-zinc-500 hover:text-zinc-100 p-2 disabled:opacity-50"
                >
                  <X size={24} />
                </button>
              </div>

              {!generatedArtifact ? (
                <form onSubmit={handleGenerate} className="space-y-6">
                  <div className="space-y-4">
                    <div>
                      <label className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest mb-2 block">Source Text / Notes</label>
                      <textarea 
                        value={formData.sourceText}
                        onChange={(e) => setFormData({ ...formData, sourceText: e.target.value })}
                        placeholder={selectedTemplate.placeholder}
                        className="w-full h-40 bg-zinc-900/50 border border-zinc-800 rounded-2xl p-4 text-sm text-zinc-100 focus:outline-none focus:border-zinc-600 transition-all resize-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest mb-2 block">Source URL (Optional)</label>
                      <input 
                        type="url"
                        value={formData.sourceUrl}
                        onChange={(e) => setFormData({ ...formData, sourceUrl: e.target.value })}
                        placeholder="https://..."
                        className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl p-4 text-sm text-zinc-100 focus:outline-none focus:border-zinc-600 transition-all"
                      />
                    </div>
                  </div>

                  <button 
                    type="submit"
                    disabled={isGenerating}
                    className="w-full py-4 bg-zinc-100 text-zinc-950 rounded-xl font-mono uppercase text-xs tracking-widest font-bold hover:bg-white transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {isGenerating ? (
                      <>
                        <Loader2 size={16} className="animate-spin" /> Synthesizing...
                      </>
                    ) : (
                      <>
                        <Sparkles size={16} /> Generate Artifact
                      </>
                    )}
                  </button>
                </form>
              ) : (
                <div className="flex-1 overflow-y-auto space-y-6 pr-2 custom-scrollbar">
                  <div className="p-6 bg-zinc-900/50 border border-zinc-800 rounded-2xl space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-green-500">
                        <CheckCircle2 size={16} />
                        <span className="text-[10px] font-mono uppercase tracking-widest">Synthesis Complete</span>
                      </div>
                      <span className="text-[10px] font-mono text-zinc-500 uppercase">{new Date().toLocaleTimeString()}</span>
                    </div>

                    {selectedTemplate.id === 'lead-follow-up' && (
                      <div className="space-y-4">
                        {generatedArtifact.content.map((draft: string, i: number) => (
                          <div key={i} className="p-4 bg-zinc-950/50 border border-zinc-800 rounded-xl space-y-3">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-mono text-blue-500 uppercase tracking-widest">Draft {i + 1}</span>
                              <button 
                                onClick={() => handleCopy(draft)}
                                className="p-2 hover:bg-zinc-800 rounded-lg text-zinc-500 hover:text-zinc-100 transition-all"
                              >
                                <Copy size={14} />
                              </button>
                            </div>
                            <p className="text-xs text-zinc-300 italic leading-relaxed">"{draft}"</p>
                          </div>
                        ))}
                      </div>
                    )}

                    {selectedTemplate.id === 'landing-page-refresh' && (
                      <div className="space-y-4">
                        <div className="grid grid-cols-1 gap-4">
                          {Object.entries(generatedArtifact.content).map(([key, value]: [string, any]) => (
                            <div key={key} className="p-4 bg-zinc-950/50 border border-zinc-800 rounded-xl space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] font-mono text-purple-500 uppercase tracking-widest">{key}</span>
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
                        </div>
                      </div>
                    )}

                    {selectedTemplate.id === 'competitor-response' && (
                      <div className="space-y-6">
                        <div className="space-y-4">
                          <div>
                            <h4 className="text-[10px] font-mono text-amber-500 uppercase tracking-widest mb-2">Summary</h4>
                            <p className="text-sm text-zinc-300">{generatedArtifact.content.summary}</p>
                          </div>
                          <div>
                            <h4 className="text-[10px] font-mono text-red-500 uppercase tracking-widest mb-2">Risks</h4>
                            <p className="text-sm text-zinc-300">{generatedArtifact.content.risks}</p>
                          </div>
                          <div>
                            <h4 className="text-[10px] font-mono text-green-500 uppercase tracking-widest mb-2">Positioning Response</h4>
                            <p className="text-sm text-zinc-300 italic">"{generatedArtifact.content.positioning}"</p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex gap-4">
                    <button 
                      onClick={() => setGeneratedArtifact(null)}
                      className="flex-1 py-3 bg-zinc-900 border border-zinc-800 rounded-xl text-xs font-mono uppercase text-zinc-400 hover:text-zinc-100 transition-all"
                    >
                      Re-generate
                    </button>
                    <button 
                      onClick={() => setSelectedTemplate(null)}
                      className="flex-1 py-3 bg-zinc-100 text-zinc-950 rounded-xl font-mono uppercase text-xs tracking-widest font-bold hover:bg-white transition-all"
                    >
                      Finish
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
