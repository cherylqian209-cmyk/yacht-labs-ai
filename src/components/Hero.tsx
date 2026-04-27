import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Loader2, ArrowRight, CheckCircle2, Search, Zap, Code2, Rocket, Maximize2, X, Terminal, Layout, Share2 } from 'lucide-react';
import { auth, googleProvider, signInWithPopup } from '../firebase';

const EXAMPLES = [
  "AI resume reviewer and job matcher",
  "A modern marketplace for local artisans",
  "Personal finance dashboard for creators",
  "SaaS for gym owners with booking system"
];

const PREVIEW_STEPS = [
  { id: 'think', label: 'Synthesis', icon: Search, color: 'text-blue-500' },
  { id: 'build', label: 'Architecture', icon: Code2, color: 'text-purple-500' },
  { id: 'ship', label: 'Deployment', icon: Rocket, color: 'text-accent' }
];

export default function Hero() {
  const [inputValue, setInputValue] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [placeholderIndex, setPlaceholderIndex] = useState(0);
  const [displayText, setDisplayText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [previewStage, setPreviewStage] = useState<'think' | 'build' | 'ship'>('think');
  const [simulationLogs, setSimulationLogs] = useState<string[]>([]);
  
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);

  // Typing effect for placeholder
  useEffect(() => {
    if (isFocused || inputValue || showPreview) return;

    const currentExample = EXAMPLES[placeholderIndex];
    const typeSpeed = isDeleting ? 50 : 100;
    
    const timeout = setTimeout(() => {
      if (!isDeleting) {
        if (displayText.length < currentExample.length) {
          setDisplayText(currentExample.slice(0, displayText.length + 1));
        } else {
          setTimeout(() => setIsDeleting(true), 2000);
        }
      } else {
        if (displayText.length > 0) {
          setDisplayText(currentExample.slice(0, displayText.length - 1));
        } else {
          setIsDeleting(false);
          setPlaceholderIndex((prev) => (prev + 1) % EXAMPLES.length);
        }
      }
    }, typeSpeed);

    return () => clearTimeout(timeout);
  }, [displayText, isDeleting, placeholderIndex, isFocused, inputValue, showPreview]);

  const runSimulation = () => {
    setShowPreview(true);
    setIsGenerating(true);
    setPreviewStage('think');
    setSimulationLogs(['Initializing Accelerator...', 'Reading intent...', 'Synthesizing requirements...']);

    // Logic for simulation stages
    setTimeout(() => {
      setPreviewStage('build');
      setSimulationLogs(prev => [...prev, 'Intent locked.', 'Constructing system architecture...', 'Generating React components...', 'Wiring Firebase listeners...']);
    }, 2000);

    setTimeout(() => {
      setPreviewStage('ship');
      setSimulationLogs(prev => [...prev, 'Build successful.', 'Optimizing assets...', 'Deploying to global edge...', 'Live preview ready.']);
    }, 4500);
  };

  const handleGenerate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const query = inputValue.trim() || displayText;
    if (!query) return;
    
    runSimulation();
  };

  const handleExampleClick = () => {
    setInputValue(EXAMPLES[0]);
    runSimulation();
  };

  const handleFinalAction = async () => {
    if (!auth.currentUser) {
      try {
        await signInWithPopup(auth, googleProvider);
        navigate('/studio/build');
      } catch (error) {
        console.error("Login failed", error);
      }
    } else {
      navigate('/studio/build');
    }
  };

  return (
    <section className="min-h-screen relative flex flex-col items-center justify-center px-6 overflow-hidden bg-bg text-text-primary transition-colors duration-300 pt-32 pb-20">
      {/* Background Glow */}
      <div className="absolute inset-0 z-0 flex items-center justify-center pointer-events-none">
        <div className="w-[800px] h-[800px] bg-[radial-gradient(circle_at_center,_rgba(0,116,217,0.08)_0%,_transparent_60%)]" />
      </div>

      <div className="z-10 w-full max-w-5xl flex flex-col items-center text-center">
        <motion.div
          animate={showPreview ? { scale: 0.9, opacity: 0.6, y: -20 } : { scale: 1, opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.23, 1, 0.32, 1] }}
          className="flex flex-col items-center"
        >
          <motion.h1 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-5xl md:text-8xl font-mono leading-[0.95] tracking-tighter uppercase mb-8"
          >
            Stop Reading. <br />
            <span className="text-accent underline decoration-accent/20 underline-offset-[12px] decoration-1">Start shipping.</span>
          </motion.h1>

          <motion.p 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2, duration: 0.6 }}
            className="text-base md:text-lg font-light text-text-secondary mb-16 font-mono tracking-tight max-w-xl leading-relaxed"
          >
            The distance between a raw idea and a shippable product has never been shorter. Build local, ship global.
          </motion.p>

          <motion.form 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4, duration: 0.6 }}
            onSubmit={handleGenerate}
            className="w-full max-w-2xl relative mb-6"
          >
            <div className={`relative transition-all duration-300 ${isFocused ? 'scale-[1.02]' : 'scale-100'}`}>
              <div className={`absolute -inset-1 bg-gradient-to-r from-accent/20 to-purple-500/20 rounded-2xl blur-xl transition-opacity duration-300 ${isFocused ? 'opacity-100' : 'opacity-0'}`} />
              
              <div className="relative flex flex-col sm:flex-row items-center bg-surface border border-border rounded-2xl overflow-hidden focus-within:border-accent/50 transition-colors p-2 gap-2">
                <input
                  ref={inputRef}
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onFocus={() => setIsFocused(true)}
                  onBlur={() => setIsFocused(false)}
                  placeholder={isFocused ? "What do you want to build?" : displayText || "What do you want to build?"}
                  disabled={isGenerating}
                  className="w-full bg-transparent px-4 py-4 text-lg text-text-primary placeholder:text-text-muted focus:outline-none disabled:opacity-50"
                />
                <button
                  type="submit"
                  disabled={isGenerating || (!inputValue.trim() && !displayText)}
                  className="w-full sm:w-auto px-8 py-4 bg-text-primary text-bg rounded-xl font-mono uppercase text-sm tracking-widest font-bold hover:opacity-90 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 group whitespace-nowrap"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="animate-spin" size={16} />
                      <span>Synthesizing...</span>
                    </>
                  ) : (
                    <>
                      Generate
                      <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
                    </>
                  )}
                </button>
              </div>
            </div>
          </motion.form>

          <motion.button
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.6 }}
            onClick={handleExampleClick}
            disabled={isGenerating}
            className="text-xs font-mono uppercase tracking-widest text-text-muted hover:text-text-primary transition-colors mb-12 flex items-center gap-2"
          >
            <Zap size={12} className="text-accent" />
            See example
          </motion.button>
        </motion.div>

        {/* Product Preview Experience */}
        <AnimatePresence>
          {showPreview && (
            <motion.div
              initial={{ opacity: 0, y: 40, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.95 }}
              className="w-full max-w-5xl mt-8"
            >
              <div className="bg-bg border border-border rounded-[40px] overflow-hidden shadow-[0_32px_64px_-12px_rgba(0,0,0,0.5)] relative">
                {/* Header / Tabs */}
                <div className="flex items-center justify-between px-8 py-5 border-b border-border bg-surface/50 backdrop-blur-md">
                  <div className="flex items-center gap-10">
                    {PREVIEW_STEPS.map((step) => (
                      <div 
                        key={step.id}
                        className={`flex items-center gap-3 transition-all duration-500 relative ${
                          previewStage === step.id ? 'opacity-100' : 'opacity-20'
                        }`}
                      >
                        <step.icon size={12} className={step.color} />
                        <span className="text-[9px] font-mono uppercase tracking-[0.3em] font-bold text-text-primary">
                          {step.label}
                        </span>
                        {previewStage === step.id && (
                          <motion.div 
                            layoutId="active-indicator" 
                            className="absolute -bottom-5 left-0 right-0 h-0.5 bg-accent" 
                          />
                        )}
                      </div>
                    ))}
                  </div>
                  <button 
                    onClick={() => {
                      setShowPreview(false);
                      setIsGenerating(false);
                    }}
                    className="p-2 hover:bg-white/5 rounded-lg text-text-muted transition-colors"
                  >
                    <X size={16} />
                  </button>
                </div>

                {/* Content Area */}
                <div className="grid grid-cols-1 md:grid-cols-12 h-[500px]">
                  {/* Sidebar - Console / Logs */}
                  <div className="md:col-span-4 border-r border-border bg-black/40 p-6 flex flex-col font-mono text-[10px] overflow-hidden">
                    <div className="flex items-center gap-2 mb-4 text-text-muted opacity-50">
                      <Terminal size={12} />
                      <span className="uppercase tracking-widest">Synthesis Engine v4.0.2</span>
                    </div>
                    <div className="flex-1 space-y-2 overflow-y-auto custom-scrollbar">
                      {simulationLogs.map((log, i) => (
                        <motion.div 
                          key={i}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          className="flex gap-2"
                        >
                          <span className="text-accent shrink-0">›</span>
                          <span className="text-zinc-400">{log}</span>
                        </motion.div>
                      ))}
                      {previewStage !== 'ship' && (
                        <motion.div 
                          animate={{ opacity: [0.3, 1, 0.3] }}
                          transition={{ repeat: Infinity, duration: 1.5 }}
                          className="flex gap-2"
                        >
                          <span className="text-accent shrink-0">›</span>
                          <div className="w-2 h-4 bg-accent/50 animate-pulse" />
                        </motion.div>
                      )}
                    </div>
                  </div>

                  {/* Main Display - Visualization */}
                  <div className="md:col-span-8 relative bg-zinc-950 flex flex-col">
                    <AnimatePresence mode="wait">
                      {previewStage === 'think' && (
                        <motion.div
                          key="think-view"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className="absolute inset-0 flex items-center justify-center p-12 overflow-hidden"
                        >
                          <div className="absolute inset-0 pointer-events-none">
                            <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(0,116,217,0.1)_0%,transparent_70%)]" />
                          </div>
                          <div className="relative text-center space-y-6">
                            <motion.div 
                              animate={{ scale: [1, 1.05, 1], rotate: [0, 5, -5, 0] }}
                              transition={{ repeat: Infinity, duration: 4 }}
                              className="w-20 h-20 bg-accent/10 border border-accent/20 rounded-3xl flex items-center justify-center mx-auto"
                            >
                              <Search className="text-accent" size={32} />
                            </motion.div>
                            <div className="space-y-2">
                              <h3 className="text-lg font-mono uppercase tracking-widest text-white">Analyzing Intent</h3>
                              <p className="text-xs text-text-muted font-light max-w-sm mx-auto">
                                Mapping your raw concept to architectural primitives and data kinetic models.
                              </p>
                            </div>
                            <div className="flex flex-wrap justify-center gap-2">
                              {['Auth', 'Database', 'Payments', 'Edge Functions', 'CRM'].map((tag, i) => (
                                <motion.span 
                                  key={tag}
                                  initial={{ opacity: 0, scale: 0.8 }}
                                  animate={{ opacity: 1, scale: 1 }}
                                  transition={{ delay: i * 0.1 }}
                                  className="px-3 py-1 bg-white/5 border border-white/10 rounded-full text-[9px] font-mono text-zinc-400 uppercase tracking-widest"
                                >
                                  {tag}
                                </motion.span>
                              ))}
                            </div>
                          </div>
                        </motion.div>
                      )}

                      {previewStage === 'build' && (
                        <motion.div
                          key="build-view"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className="absolute inset-0 p-8 flex flex-col font-mono"
                        >
                          <div className="flex items-center justify-between mb-6">
                            <div className="flex items-center gap-2 text-zinc-500">
                              <Code2 size={12} />
                              <span className="text-[10px] uppercase tracking-widest">Main.tsx</span>
                            </div>
                            <div className="flex gap-1.5">
                              <div className="w-2 h-2 rounded-full bg-zinc-800" />
                              <div className="w-2 h-2 rounded-full bg-zinc-800" />
                              <div className="w-2 h-2 rounded-full bg-zinc-800" />
                            </div>
                          </div>
                          <div className="flex-1 bg-black/40 border border-white/5 rounded-xl p-6 overflow-hidden relative">
                            <div className="space-y-2 text-[11px] text-zinc-400">
                              <div className="text-purple-400">import <span className="text-white">React</span> from <span className="text-emerald-400">'react'</span>;</div>
                              <div className="text-purple-400">import <span className="text-white">{"{ motion }"}</span> from <span className="text-emerald-400">'framer-motion'</span>;</div>
                              <div className="h-2" />
                              <div className="text-purple-400">export default function <span className="text-blue-400">ProductApp</span>() {"{"}</div>
                              <div className="pl-4 text-purple-400">return (</div>
                              <div className="pl-8 text-zinc-500">{"<div className=\"min-h-screen bg-black\">"}</div>
                              <div className="pl-12 text-zinc-500">{"<Navbar />"}</div>
                              <div className="pl-12 text-zinc-500">{"<Hero title=\""}<span className="text-accent font-bold">Project Alpha</span>{"\" />"}</div>
                              <motion.div 
                                animate={{ opacity: [0, 1] }} 
                                transition={{ repeat: Infinity, duration: 0.8 }}
                                className="pl-12 w-2 h-4 bg-accent mt-1" 
                              />
                            </div>
                            <div className="absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-zinc-950 to-transparent" />
                          </div>
                        </motion.div>
                      )}

                      {previewStage === 'ship' && (
                        <motion.div
                          key="ship-view"
                          initial={{ opacity: 0, scale: 0.98 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0 }}
                          className="absolute inset-0 p-6 flex flex-col"
                        >
                          <div className="flex-1 bg-white border border-border shadow-2xl rounded-2xl overflow-hidden flex flex-col">
                            {/* Browser Header */}
                            <div className="h-8 bg-zinc-100 border-b border-zinc-200 flex items-center px-4 justify-between">
                              <div className="flex gap-1.5">
                                <div className="w-2 h-2 rounded-full bg-red-400" />
                                <div className="w-2 h-2 rounded-full bg-amber-400" />
                                <div className="w-2 h-2 rounded-full bg-emerald-400" />
                              </div>
                              <div className="bg-white px-8 py-0.5 rounded text-[8px] text-zinc-400 font-mono border border-zinc-200">
                                project-alpha.yacht-labs.app
                              </div>
                              <Share2 size={10} className="text-zinc-400" />
                            </div>
                            {/* Browser Content */}
                            <div className="flex-1 bg-white flex flex-col items-center justify-center p-8 overflow-hidden text-center">
                              <motion.div 
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="space-y-4"
                              >
                                <div className="w-10 h-10 bg-accent rounded-lg mx-auto" />
                                <h4 className="text-xl font-bold text-zinc-900 tracking-tight">Project Alpha</h4>
                                <p className="text-[10px] text-zinc-500 max-w-[180px] mx-auto uppercase tracking-widest leading-relaxed">Synthesized by Yacht Labs in 43 seconds.</p>
                                <div className="flex gap-2 justify-center">
                                  <div className="px-4 py-1.5 bg-zinc-900 text-white rounded-md text-[8px] font-bold uppercase tracking-widest">Get Started</div>
                                  <div className="px-4 py-1.5 border border-zinc-200 text-zinc-900 rounded-md text-[8px] font-bold uppercase tracking-widest">Learn More</div>
                                </div>
                              </motion.div>
                            </div>
                          </div>
                          
                          {/* Success Action */}
                          <motion.div 
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.5 }}
                            className="mt-6 flex justify-center"
                          >
                            <button 
                              onClick={handleFinalAction}
                              className="px-8 py-4 bg-accent text-bg rounded-xl font-mono uppercase text-sm tracking-widest font-bold hover:scale-105 transition-all shadow-xl shadow-accent/20 flex items-center gap-3 active:scale-95"
                            >
                              Finalize & Claim App
                              <ArrowRight size={18} />
                            </button>
                          </motion.div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </div>
              
              <div className="mt-6 flex items-center justify-between px-4">
                <div className="flex items-center gap-1.5">
                  <div className={`w-2 h-2 rounded-full ${previewStage === 'think' ? 'bg-accent animate-pulse' : 'bg-emerald-500'}`} />
                  <span className="text-[9px] font-mono text-text-muted uppercase tracking-[0.2em]">System Status: {previewStage === 'ship' ? 'Operation Success' : 'Processing...'}</span>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-[9px] font-mono text-text-muted/50 uppercase tracking-widest">Powered by Gemini 1.5 Pro</span>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Original Checklist (conditionally hidden to avoid clutter) */}
        {!showPreview && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.8, duration: 0.6 }}
            className="w-full max-w-lg bg-surface border border-border rounded-2xl p-6 shadow-2xl relative overflow-hidden text-left"
          >
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-accent/50 to-transparent opacity-50" />
            
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-5 h-5 rounded-full flex items-center justify-center bg-bg dark:bg-zinc-800 text-text-muted">
                  <CheckCircle2 size={14} />
                </div>
                <span className="font-mono text-sm text-text-muted">Landing page generated</span>
              </div>
              
              <div className="flex items-center gap-3">
                <div className="w-5 h-5 rounded-full flex items-center justify-center bg-bg dark:bg-zinc-800 text-text-muted">
                  <CheckCircle2 size={14} />
                </div>
                <span className="font-mono text-sm text-text-muted">System architecture ready</span>
              </div>
              
              <div className="flex items-center gap-3">
                <div className="w-5 h-5 rounded-full flex items-center justify-center bg-bg dark:bg-zinc-800 text-text-muted">
                  <CheckCircle2 size={14} />
                </div>
                <span className="font-mono text-sm text-text-muted">Launch content created</span>
              </div>
            </div>
          </motion.div>
        )}
      </div>
    </section>
  );
}

