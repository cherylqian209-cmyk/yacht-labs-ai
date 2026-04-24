import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Loader2, X } from 'lucide-react';
import { auth, googleProvider, signInWithPopup } from '../firebase';

const EXAMPLES = [
  'AI resume reviewer',
  'Marketplace for college tutors',
  'Personal finance dashboard',
];

const GENERATION_STEPS = [
  'Landing page generated',
  'System architecture ready',
  'Launch content created',
  'Deployment package prepared',
];

export default function Hero() {
  const [inputValue, setInputValue] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [placeholderIndex, setPlaceholderIndex] = useState(0);
  const [displayText, setDisplayText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  const [prompt, setPrompt] = useState('');
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [completedSteps, setCompletedSteps] = useState(0);
  const [isExampleMode, setIsExampleMode] = useState(false);

  const panelRef = useRef<HTMLDivElement | null>(null);
  const timeoutIds = useRef<number[]>([]);
  const navigate = useNavigate();

  const hasPrompt = useMemo(() => inputValue.trim().length > 0, [inputValue]);

  useEffect(() => {
    if (isFocused || inputValue) return;

    const currentExample = EXAMPLES[placeholderIndex];
    const typeSpeed = isDeleting ? 50 : 100;

    const timeout = window.setTimeout(() => {
      if (!isDeleting) {
        if (displayText.length < currentExample.length) {
          setDisplayText(currentExample.slice(0, displayText.length + 1));
        } else {
          timeoutIds.current.push(window.setTimeout(() => setIsDeleting(true), 1600));
        }
      } else if (displayText.length > 0) {
        setDisplayText(currentExample.slice(0, displayText.length - 1));
      } else {
        setIsDeleting(false);
        setPlaceholderIndex((prev) => (prev + 1) % EXAMPLES.length);
      }
    }, typeSpeed);

    return () => window.clearTimeout(timeout);
  }, [displayText, isDeleting, placeholderIndex, isFocused, inputValue]);

  useEffect(() => {
    if (!isPanelOpen) return;

    panelRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closePanel();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isPanelOpen]);

  useEffect(() => {
    if (!isPanelOpen) return;

    timeoutIds.current.forEach((id) => window.clearTimeout(id));
    timeoutIds.current = [];
    setCompletedSteps(0);

    GENERATION_STEPS.forEach((_, index) => {
      const timeout = window.setTimeout(() => {
        setCompletedSteps(index + 1);
        if (index === GENERATION_STEPS.length - 1) {
          setIsGenerating(false);
        }
      }, 500 + index * 320);
      timeoutIds.current.push(timeout);
    });

    return () => {
      timeoutIds.current.forEach((id) => window.clearTimeout(id));
      timeoutIds.current = [];
    };
  }, [isPanelOpen]);

  const closePanel = () => {
    setIsPanelOpen(false);
    setIsGenerating(false);
    setCompletedSteps(0);
    setIsExampleMode(false);
  };

  const handleGenerate = (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    const nextPrompt = inputValue.trim();
    if (!nextPrompt) return;

    setPrompt(nextPrompt);
    setIsExampleMode(false);
    setIsGenerating(true);
    setIsPanelOpen(true);
  };

  const handleExample = () => {
    setIsExampleMode(true);
    setPrompt('Sample idea');
    setIsGenerating(true);
    setIsPanelOpen(true);
  };

  const handleOpenStudio = async () => {
    if (!auth.currentUser) {
      try {
        await signInWithPopup(auth, googleProvider);
        navigate('/studio/build');
      } catch (error) {
        console.error('Login failed', error);
      }
      return;
    }

    navigate('/studio/build');
  };

  const isPreviewVisible = completedSteps >= GENERATION_STEPS.length;

  return (
    <section className="min-h-screen relative overflow-hidden bg-[#f8f8f7] text-black px-6">
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_top_left,_rgba(15,15,15,0.04),_transparent_55%)]" />

      <AnimatePresence>
        {isPanelOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="absolute inset-0 z-10 pointer-events-none"
          >
            <div className="absolute inset-0 bg-white/40 backdrop-blur-[2px]" />
            <div className="absolute inset-0 bg-gradient-to-l from-black/6 via-transparent to-transparent" />
          </motion.div>
        )}
      </AnimatePresence>

      <div className="relative z-20 min-h-screen max-w-[1280px] mx-auto flex items-center justify-center">
        <motion.div
          animate={
            isPanelOpen
              ? {
                  x: -88,
                  scale: 0.97,
                }
              : {
                  x: 0,
                  scale: 1,
                }
          }
          transition={{ duration: 0.45, ease: [0.2, 1, 0.2, 1] }}
          className="w-full max-w-3xl flex flex-col items-center text-center mt-16"
        >
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-5xl md:text-7xl font-mono leading-[1.1] tracking-tighter uppercase mb-6"
          >
            Ship your next product in minutes.
          </motion.h1>

          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2, duration: 0.6 }}
            className="text-lg md:text-xl font-light text-black/60 mb-12 font-mono tracking-tight"
          >
            From idea → landing page → live app → launch content.
          </motion.p>

          <motion.form
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4, duration: 0.6 }}
            onSubmit={handleGenerate}
            className="w-full max-w-2xl relative mb-6"
          >
            <div className={`relative transition-all duration-300 ${isFocused ? 'scale-[1.01]' : 'scale-100'}`}>
              <div className="relative flex flex-col sm:flex-row items-center bg-white border border-black/10 rounded-2xl overflow-hidden transition-colors p-2 gap-2 shadow-[0_10px_30px_rgba(0,0,0,0.06)]">
                <input
                  type="text"
                  aria-label="Product idea"
                  value={inputValue}
                  onChange={(event) => setInputValue(event.target.value)}
                  onFocus={() => setIsFocused(true)}
                  onBlur={() => setIsFocused(false)}
                  placeholder={isFocused ? 'What do you want to build?' : displayText || 'What do you want to build?'}
                  disabled={isGenerating && isPanelOpen}
                  className="w-full bg-transparent px-4 py-4 text-lg text-black placeholder:text-black/35 focus:outline-none disabled:opacity-50 font-mono"
                />
                <button
                  type="submit"
                  disabled={!hasPrompt}
                  className="w-full sm:w-auto px-8 py-4 bg-black text-white rounded-xl font-mono uppercase text-xs tracking-[0.18em] font-bold hover:bg-black/90 transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 group whitespace-nowrap"
                >
                  {isGenerating && isPanelOpen && !isPreviewVisible ? (
                    <>
                      <Loader2 className="animate-spin" size={16} />
                      <span>Generating...</span>
                    </>
                  ) : (
                    <>
                      Generate my product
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
            onClick={handleExample}
            className="text-xs font-mono uppercase tracking-[0.18em] text-black/50 hover:text-black transition-colors mb-16"
          >
            See example
          </motion.button>
        </motion.div>
      </div>

      <AnimatePresence>
        {isPanelOpen && (
          <motion.aside
            ref={panelRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={isExampleMode ? 'Example product generated' : 'Generating product'}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.5, ease: [0.2, 1, 0.25, 1] }}
            className="fixed right-0 top-0 z-30 h-full w-full sm:w-[460px] max-w-[520px] bg-[#fdfdfc] border-l border-black/10 shadow-[-10px_0_35px_rgba(0,0,0,0.08)] flex flex-col"
          >
            <div className="p-6 border-b border-black/10">
              <button
                aria-label="Close panel"
                onClick={closePanel}
                className="ml-auto mb-4 size-9 rounded-full border border-black/10 hover:bg-black/5 transition-colors flex items-center justify-center"
              >
                <X size={16} />
              </button>
              <h2 className="font-mono text-xl tracking-tight uppercase">
                {isExampleMode ? 'Example product generated' : 'Generating product'}
              </h2>
              <div className="mt-4 rounded-xl border border-black/10 bg-black/[0.02] px-4 py-3">
                <p className="font-mono text-xs uppercase tracking-[0.16em] text-black/45 mb-1">Prompt</p>
                <p className="font-mono text-sm text-black/75">{isExampleMode ? 'Sample idea' : prompt}</p>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <div className="space-y-3">
                {GENERATION_STEPS.map((step, index) => {
                  const isComplete = completedSteps > index;
                  return (
                    <motion.div
                      key={step}
                      initial={{ opacity: 0, x: 10 }}
                      animate={{ opacity: isComplete ? 1 : 0.5, x: 0 }}
                      transition={{ duration: 0.3, delay: index * 0.12 }}
                      className="flex items-center gap-3 rounded-xl border border-black/10 bg-white px-3 py-3"
                    >
                      <div
                        className={`size-5 rounded-full border flex items-center justify-center transition-all ${
                          isComplete ? 'border-black bg-black text-white' : 'border-black/25 text-black/30'
                        }`}
                      >
                        <Check size={12} />
                      </div>
                      <span className={`font-mono text-sm transition-colors ${isComplete ? 'text-black' : 'text-black/45'}`}>
                        {step}
                      </span>
                    </motion.div>
                  );
                })}
              </div>

              <AnimatePresence>
                {isPreviewVisible && (
                  <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                    transition={{ duration: 0.35, ease: 'easeOut' }}
                    className="rounded-2xl border border-black/10 bg-white p-5 shadow-[0_12px_30px_rgba(0,0,0,0.06)]"
                  >
                    <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-black/45 mb-2">Product</p>
                    <h3 className="font-mono text-xl uppercase tracking-tight">LaunchLens</h3>
                    <p className="font-mono text-sm text-black/75 mt-1">“Know what&apos;s working before you launch.”</p>
                    <p className="font-mono text-sm text-black/60 mt-2">
                      AI landing page analyzer for founders before they launch.
                    </p>

                    <div className="mt-4 rounded-xl border border-black/10 bg-[#f7f7f6] p-4 space-y-3">
                      <h4 className="font-mono text-sm uppercase tracking-tight">Your landing page</h4>
                      <button className="rounded-lg bg-black text-white px-3 py-2 font-mono text-xs uppercase tracking-[0.14em]">
                        Run analysis
                      </button>
                      <div className="grid grid-cols-3 gap-2">
                        {['Clarity: 92%', 'Conversion: 78%', 'Launch Readiness: 84%'].map((metric) => (
                          <div
                            key={metric}
                            className="rounded-lg border border-black/10 px-2 py-2 text-[11px] font-mono text-black/70 text-center"
                          >
                            {metric}
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="mt-4 flex gap-2 flex-wrap">
                      {['Landing Page', 'Onboarding', 'Launch Copy'].map((tab) => (
                        <span
                          key={tab}
                          className="rounded-full border border-black/15 bg-black/[0.02] px-3 py-1 text-[11px] font-mono uppercase tracking-[0.12em] text-black/70"
                        >
                          {tab}
                        </span>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="p-6 border-t border-black/10 flex flex-col sm:flex-row gap-3">
              <button
                onClick={handleOpenStudio}
                className="flex-1 rounded-xl bg-black text-white px-4 py-3 font-mono text-xs uppercase tracking-[0.16em] hover:bg-black/90 transition-colors"
              >
                Open in Studio
              </button>
              <button
                onClick={closePanel}
                className="flex-1 rounded-xl border border-black/15 bg-white px-4 py-3 font-mono text-xs uppercase tracking-[0.16em] text-black/75 hover:bg-black/[0.02] transition-colors"
              >
                Edit Prompt
              </button>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
    </section>
  );
}
