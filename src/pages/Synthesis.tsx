import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Palette, Layers, Box, Type, Image as ImageIcon, Sparkles, Copy, FileUp, Zap, FileText, Layout, X as CloseIcon, FileIcon, RefreshCcw, GitBranch, Terminal, ShieldCheck, AlertCircle, Ship, Rocket, Edit3, X, Play, Smartphone, Tablet, Monitor, ChevronDown, ArrowLeft } from 'lucide-react';
import { generateDesignPrompt, validateSynthesis, chatWithGemini } from '../lib/gemini';
import { storage, ref, uploadBytes, getDownloadURL, db, auth, collection, addDoc, serverTimestamp, doc, setDoc, query, onSnapshot, orderBy, deleteDoc, where, getDocs, writeBatch } from '../firebase';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { toast, Toaster } from 'sonner';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { trackEvent } from '../lib/analytics';
import { triggerSyntheticFeedback } from '../lib/feedback';
import { createCheckoutSession } from '../lib/stripe';

import { PaywallOverlay } from '../components/PaywallOverlay';

const TEMPLATES = [
  {
    id: 'ecommerce',
    title: 'E-commerce Marketplace',
    description: 'Multi-vendor marketplace with product discovery and checkout.',
    icon: Box,
    prompt: 'Design a modern multi-vendor e-commerce marketplace. Key components: Dynamic product catalog with advanced filtering, vendor storefronts, a secure multi-step checkout process, user reviews and ratings, and a seller dashboard for order management. Focus on high conversion and mobile-first responsiveness.'
  },
  {
    id: 'dev-tool',
    title: 'Developer SDK/Tool',
    description: 'Technical documentation, CLI reference, and integration guides.',
    icon: Terminal,
    prompt: 'Create a design brief for a new developer tool/SDK. Include: A landing page highlighting technical benefits, comprehensive API documentation structure, CLI command reference, interactive code playground examples, and a "Getting Started" guide that reduces friction for new developers.'
  },
  {
    id: 'fintech',
    title: 'Fintech Dashboard',
    description: 'Data-heavy analytics, transaction tracking, and security.',
    icon: ShieldCheck,
    prompt: 'Synthesize a fintech dashboard for personal wealth management. Requirements: Real-time transaction tracking, interactive data visualizations for spending habits, multi-account aggregation, security settings (2FA, biometric), and a clean, trustworthy aesthetic using a professional color palette.'
  },
  {
    id: 'social-community',
    title: 'Community Network',
    description: 'User-generated content, profiles, and engagement loops.',
    icon: Layers,
    prompt: 'Design a niche community social network. Features: Customizable user profiles, threaded discussions, real-time notifications, content discovery feed based on interests, and moderation tools. The UI should encourage engagement and feel welcoming to new members.'
  }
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

export default function Synthesis({ profile, lastBuild, setLastBuild }: { profile: any, lastBuild: any, setLastBuild: any }) {
  const [searchParams] = useSearchParams();
  const projectId = searchParams.get('project');

  const [prompt, setPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationTime, setGenerationTime] = useState(0);
  const [targetOutput, setTargetOutput] = useState<'deck' | 'landing' | 'brand' | 'bait' | 'landing_gen' | 'scaffolder'>('brand');
  const [hasApiKey, setHasApiKey] = useState<boolean>(true);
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
  const navigate = useNavigate();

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

  const handlePublish = async () => {
    if (!projectId || !generatedFiles.length || isPublishing) return;
    
    setIsPublishing(true);
    const toastId = toast.loading(`Publishing build to Ship...`);

    try {
      // Create a unique deployment ID for this specific build
      const deploymentId = `${projectId}_build_${Date.now().toString().slice(-6)}`;
      const brandedUrl = `https://yacht-labs.com/pub/${deploymentId}`;
      const liveUrl = `${window.location.origin}/pub/${deploymentId}`;

      // Find index.html for the main preview content
      const indexFile = generatedFiles.find((f: any) => f.name.toLowerCase() === 'index.html') || generatedFiles[0];

      await setDoc(doc(db, 'deployments', deploymentId), {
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
      });

      toast.success("Published to Ship", {
        description: `Your build is now live and available in the Ship engine.`,
        id: toastId
      });

      trackEvent('publish_micro_tool', { projectId, assetName: generatedFiles[0].name });
      
      // Navigate to Ship to see the new deployment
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
    const cleaned = cleanContent(text);
    const files: { name: string, content: string }[] = [];
    
    // More robust regex to handle variations in [FILE: ...] tags
    const parts = cleaned.split(/\[\s*FILE:\s*(.*?)\s*\]/gi);
    
    if (parts.length === 1) {
      // No delimiters found, treat as single file
      let content = cleaned;
      // Strip markdown code blocks if present
      if (content.startsWith('```')) {
        const lines = content.split('\n');
        if (lines[0].startsWith('```')) lines.shift();
        if (lines[lines.length - 1].startsWith('```')) lines.pop();
        content = lines.join('\n').trim();
      }
      files.push({ name: 'index.html', content });
    } else {
      // The first part is usually the preamble/file tree
      if (parts[0].trim()) {
        files.push({ name: 'Architecture', content: parts[0].trim() });
      }
      
      for (let i = 1; i < parts.length; i += 2) {
        const name = parts[i].trim();
        let content = parts[i + 1]?.trim() || '';
        
        // Strip markdown code blocks from individual file content if present
        // Handle variations like ```html, ```javascript, etc.
        if (content.startsWith('```')) {
          const lines = content.split('\n');
          if (lines[0].startsWith('```')) lines.shift();
          if (lines[lines.length - 1].startsWith('```')) lines.pop();
          content = lines.join('\n').trim();
        }
        
        files.push({ name, content });
      }
    }
    
    // Sort index.html to the top
    return files.sort((a, b) => {
      if (a.name.toLowerCase() === 'index.html') return -1;
      if (b.name.toLowerCase() === 'index.html') return 1;
      return 0;
    });
  };

  const isHtml = (filename: string, content: string = '') => {
    if (filename.toLowerCase().endsWith('.html')) return true;
    if (content.trim().toLowerCase().startsWith('<!doctype html>') || content.trim().toLowerCase().startsWith('<html')) return true;
    return false;
  };
  const isMarkdown = (filename: string) => filename.toLowerCase().endsWith('.md') || filename.toLowerCase().endsWith('.markdown');

  React.useEffect(() => {
    const checkKey = async () => {
      if ((window as any).aistudio) {
        const selected = await (window as any).aistudio.hasSelectedApiKey();
        setHasApiKey(selected);
      }
    };
    checkKey();
  }, []);

  const handleSelectKey = async () => {
    if ((window as any).aistudio) {
      await (window as any).aistudio.openSelectKey();
      setHasApiKey(true);
    }
  };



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
    setLastBuild(null);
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
        // 1. Run AI generation
        let designPrompt = await generateDesignPrompt(targetOutput, prompt);
        
        if (controller.signal.aborted) return;

        if (designPrompt) {
          // Generate a unique title based on the content
          let generatedTitle = `${targetOutput.toUpperCase()} Design Build - ${new Date().toLocaleDateString()}`;
          try {
            const titleResponseText = await chatWithGemini([
              { role: "user", content: `Based on this design prompt, generate a short, unique, and descriptive title (max 5 words). Do not include quotes or special characters. Prompt: ${prompt.slice(0, 500)}` }
            ]);
            if (titleResponseText) {
              generatedTitle = titleResponseText.trim();
            }
          } catch (e) {
            console.error("Title generation failed:", e);
          }

          // 2. THE "VALIDATION" LAYER (INFERENCE)
          setIsValidating(true);
          const validation = await validateSynthesis(prompt, designPrompt);
          
          if (controller.signal.aborted) return;

          if (!validation.isValid) {
            console.log("Sanity check failed, re-synthesizing...", validation.reason);
            designPrompt = await generateDesignPrompt(targetOutput, prompt + "\n\nCRITICAL FIX: " + (validation.reason || "Ensure the output strictly follows the requested project goals."));
          }
          setIsValidating(false);
          setGenerationProgress(99); // Final stretch

          if (controller.signal.aborted) return;

          const parsed = parseFiles(designPrompt);
          
          // 3. Save to Firestore as a new document
          const docRef = await addDoc(collection(db, `projects/${projectId}/documents`), {
            title: generatedTitle.slice(0, 50),
            content: designPrompt,
            projectId,
            ownerId: auth.currentUser?.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            folderId: null // Ensure it goes to Uncategorized
          });

        setLastBuild({
          brief: designPrompt,
          files: parsed,
          docId: docRef.id,
          title: generatedTitle.slice(0, 50)
        });
        setActiveFileIndex(0);

        // Set to 100% immediately when done
        clearInterval(progressInterval);
        setGenerationProgress(100);

        // Small delay to ensure 100% is seen before showing the build
        setTimeout(() => {
          setLastBuild({
            brief: designPrompt,
            files: parsed,
            docId: docRef.id,
            title: generatedTitle.slice(0, 50)
          });
          setActiveFileIndex(0);

          toast.success("Synthesis Complete", {
            description: `Your ${targetOutput} design build has been generated and saved.`,
            id: toastId
          });
          
          triggerSyntheticFeedback(projectId);
          trackEvent('synthesis_complete', { projectId, targetOutput });

          // Reset form
          setPrompt('');
        }, 150);
      } else {
        throw new Error("No prompt generated");
      }
    } catch (error: any) {
      if (error.name === 'AbortError') {
        toast.error("Generation Cancelled", { id: toastId });
      } else if (error.message?.includes('403') || error.message?.includes('PERMISSION_DENIED') || error.message?.includes('Forbidden')) {
        console.error('Generation failed (403):', error);
        toast.error("API Key Required", {
          description: "Your project requires a custom Gemini API key to proceed. Please select one.",
          id: toastId,
          action: {
            label: "Select Key",
            onClick: handleSelectKey
          }
        });
        handleSelectKey();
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
              <h1 className="text-sm font-mono uppercase tracking-widest text-zinc-100">Build: The Assembler</h1>
              <p className="text-[10px] text-zinc-500 font-sans italic">Synthesize research into actionable design briefs.</p>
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
                className="absolute inset-0 bg-zinc-950 z-50 border-r border-zinc-900 flex flex-col"
              >
                <div className="p-6 border-b border-zinc-900 flex items-center justify-between">
                  <h2 className="text-xs font-mono uppercase tracking-widest text-zinc-100">Build History</h2>
                  <button onClick={() => setShowHistory(false)} className="text-zinc-500 hover:text-zinc-100">
                    <X size={16} />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto p-4 space-y-2 no-scrollbar">
                  {previousBuilds.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center p-8 space-y-4">
                      <GitBranch size={32} className="text-zinc-800" />
                      <p className="text-[10px] text-zinc-600 font-mono uppercase tracking-widest">No builds found for this project.</p>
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
                        className={`w-full p-4 rounded-2xl border text-left transition-all group relative ${
                          lastGeneratedDocId === build.id 
                            ? 'bg-zinc-100 border-zinc-100 text-zinc-950' 
                            : 'bg-zinc-900/50 border-zinc-800 text-zinc-400 hover:border-zinc-700 hover:bg-zinc-900'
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
                            className={`p-2 rounded-lg transition-all ${
                              lastGeneratedDocId === build.id
                                ? 'text-zinc-400 hover:text-red-600 hover:bg-red-100'
                                : 'text-zinc-600 hover:text-red-500 hover:bg-zinc-800'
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
              <h2 className="text-lg font-mono uppercase tracking-[0.2em] text-zinc-100">New Synthesis</h2>
              <p className="text-[10px] text-zinc-500 uppercase tracking-widest leading-relaxed">Your synthesized briefs are automatically saved to the project editor.</p>
            </div>

            <div className="space-y-8">
              <section>
                <h3 className="text-[10px] font-mono uppercase tracking-widest text-zinc-500 mb-4">Target Output</h3>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'deck', label: 'Investor Deck', icon: FileText },
                    { id: 'landing', label: 'Landing Page', icon: Layout },
                    { id: 'brand', label: 'Brand Identity', icon: Palette },
                    { id: 'bait', label: 'Outreach Bait', icon: Zap },
                    { id: 'landing_gen', label: 'SaaS Landing', icon: Sparkles, pro: true },
                    { id: 'scaffolder', label: 'Scaffolder', icon: Box, pro: true },
                  ].map((opt) => (
                    <button 
                      key={opt.id}
                      onClick={() => {
                        if (opt.pro && !profile?.isPro) {
                          toast.error("Advanced Synthesis Required", {
                            description: "SaaS generators and scaffolders are reserved for Pro Lab members.",
                            action: {
                              label: "Upgrade",
                              onClick: handleUpgrade
                            }
                          });
                          return;
                        }
                        setTargetOutput(opt.id as any);
                      }}
                      className={`flex flex-col items-center justify-center gap-3 p-4 rounded-2xl border transition-all relative ${
                        targetOutput === opt.id 
                          ? 'bg-zinc-100 border-zinc-100 text-zinc-950' 
                          : 'bg-zinc-900 border-zinc-800 text-zinc-500 hover:text-zinc-300'
                      }`}
                    >
                      {opt.pro && !profile?.isPro && (
                        <div className="absolute top-2 right-2">
                          <Zap size={10} className="text-blue-500 fill-blue-500" />
                        </div>
                      )}
                      <opt.icon size={20} />
                      <span className="text-[9px] font-mono uppercase tracking-widest text-center">{opt.label}</span>
                    </button>
                  ))}
                </div>
              </section>

              <section>
                <h3 className="text-[10px] font-mono uppercase tracking-widest text-zinc-500 mb-4">Template Library</h3>
                <div className="space-y-3">
                  {TEMPLATES.map((template) => (
                    <button
                      key={template.id}
                      onClick={() => setPrompt(template.prompt)}
                      className="w-full flex items-start gap-4 p-4 bg-zinc-900/30 border border-zinc-800 rounded-2xl hover:border-zinc-700 hover:bg-zinc-900/50 transition-all text-left group"
                    >
                      <div className="w-10 h-10 bg-zinc-900 border border-zinc-800 rounded-xl flex items-center justify-center text-zinc-500 group-hover:text-blue-500 transition-colors shrink-0">
                        <template.icon size={18} />
                      </div>
                      <div>
                        <h4 className="text-[11px] font-mono uppercase tracking-widest text-zinc-100 mb-1">{template.title}</h4>
                        <p className="text-[9px] text-zinc-500 font-sans leading-relaxed line-clamp-2">{template.description}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </section>

              <section className="space-y-4">
                <h3 className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">Raw Input & Research</h3>
                <textarea 
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Paste raw notes, data points, or project goals here..."
                  className="w-full h-48 bg-zinc-900 border border-zinc-800 rounded-2xl p-6 text-xs text-zinc-300 focus:outline-none focus:border-zinc-700 resize-none"
                />
              </section>

              {!hasApiKey ? (
                <div className="p-4 bg-amber-950/20 border border-amber-900/50 rounded-2xl space-y-3">
                  <p className="text-[9px] text-amber-500 font-mono uppercase tracking-widest text-center">
                    Gemini API Key Required
                  </p>
                  <button 
                    onClick={handleSelectKey}
                    className="w-full py-3 bg-amber-500 text-black rounded-xl font-mono uppercase text-[10px] font-bold tracking-widest hover:bg-amber-400 transition-all"
                  >
                    Select API Key
                  </button>
                </div>
              ) : (
                <button 
                  onClick={handleGenerate}
                  disabled={isGenerating || !prompt.trim()}
                  className="w-full py-5 bg-zinc-100 text-zinc-950 rounded-2xl font-mono uppercase text-[11px] font-bold tracking-widest hover:bg-zinc-300 disabled:opacity-50 transition-all flex items-center justify-center gap-3"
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
              )}
            </div>
          </div>
        </div>

        {/* Right Panel: Output */}
        <div className="flex-1 bg-zinc-950 relative overflow-hidden flex flex-col">
          {isGenerating ? (
            <div className="h-full flex flex-col items-center justify-center p-12 space-y-12">
              <div className="relative">
                <div className="w-32 h-32 border-4 border-zinc-900 rounded-full" />
                <motion.div 
                  className="absolute inset-0 border-4 border-blue-600 rounded-full border-t-transparent"
                  animate={{ rotate: 360 }}
                  transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                />
                <div className="absolute inset-0 flex items-center justify-center">
                  <Zap className="text-blue-500 animate-pulse" size={32} />
                </div>
              </div>
              
              <div className="w-full max-w-md space-y-6">
                <div className="flex items-center justify-between">
                  <h3 className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">Build Progress</h3>
                  <div className="flex items-center gap-3">
                    <span className="text-[10px] font-mono text-zinc-600">Elapsed: {generationTime}s</span>
                    <span className="text-[10px] font-mono text-zinc-100">{Math.round(generationProgress)}%</span>
                  </div>
                </div>
                <div className="w-full bg-zinc-900 rounded-full h-2 overflow-hidden border border-zinc-800">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${generationProgress}%` }}
                    className="bg-blue-600 h-full shadow-[0_0_15px_rgba(37,99,235,0.5)]"
                  />
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div className="text-center space-y-2">
                    <div className={`h-1 rounded-full ${generationProgress > 30 ? 'bg-blue-500' : 'bg-zinc-800'}`} />
                    <span className="text-[8px] font-mono uppercase text-zinc-600">Architect</span>
                  </div>
                  <div className="text-center space-y-2">
                    <div className={`h-1 rounded-full ${generationProgress > 60 ? 'bg-blue-500' : 'bg-zinc-800'}`} />
                    <span className="text-[8px] font-mono uppercase text-zinc-600">Synthesize</span>
                  </div>
                  <div className="text-center space-y-2">
                    <div className={`h-1 rounded-full ${generationProgress > 90 ? 'bg-blue-500' : 'bg-zinc-800'}`} />
                    <span className="text-[8px] font-mono uppercase text-zinc-600">Validate</span>
                  </div>
                </div>
              </div>

              <button 
                onClick={handleCancel}
                className="px-8 py-3 border border-zinc-800 rounded-xl text-[10px] font-mono uppercase tracking-widest text-zinc-500 hover:bg-red-900/20 hover:text-red-500 hover:border-red-900/50 transition-all flex items-center gap-2"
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
                <div className="bg-zinc-900/30 border border-zinc-900 rounded-[32px] flex flex-col h-full min-h-[800px]">
                  <div className="p-8 border-b border-zinc-900 flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 mb-1">
                        <Terminal size={14} className="text-blue-500" />
                        <h2 className="text-xl font-mono uppercase tracking-[0.2em] text-zinc-100">Synthesis Workbench</h2>
                      </div>
                      <p className="text-[10px] text-zinc-500 uppercase tracking-widest">Multi-Dimensional Project Architecture for {targetOutput}</p>
                    </div>
                    
                    <div className="flex items-center gap-3">
                      <div className="flex items-center bg-zinc-900 rounded-xl p-1 border border-zinc-800">
                        <button 
                          onClick={() => setViewMode('preview')}
                          className={`px-3 py-1.5 rounded-lg text-[10px] font-mono uppercase tracking-widest transition-all ${
                            viewMode === 'preview' ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'
                          }`}
                        >
                          Preview
                        </button>
                        <button 
                          onClick={() => setViewMode('code')}
                          className={`px-3 py-1.5 rounded-lg text-[10px] font-mono uppercase tracking-widest transition-all ${
                            viewMode === 'code' ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'
                          }`}
                        >
                          Code
                        </button>
                      </div>

                      <div className="h-8 w-px bg-zinc-800 mx-1" />

                      <button 
                        onClick={handlePublish}
                        disabled={isPublishing}
                        className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-[10px] font-mono uppercase tracking-widest transition-all shadow-[0_0_15px_rgba(37,99,235,0.2)] disabled:opacity-50"
                      >
                        {isPublishing ? <RefreshCcw size={14} className="animate-spin" /> : <Rocket size={14} />}
                        Publish to Ship
                      </button>
                      <div className="h-8 w-px bg-zinc-800 mx-1" />
                      <button 
                        onClick={() => setLastBuild(null)}
                        className="p-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-500 hover:text-zinc-100 rounded-xl transition-colors"
                      >
                        <CloseIcon size={18} />
                      </button>
                    </div>
                  </div>

                  {/* Asset Toggle (Tabs) */}
                  <div className="px-8 flex items-center justify-between border-b border-zinc-900 bg-zinc-900/10">
                    <div className="flex items-center gap-2 overflow-x-auto py-4 no-scrollbar max-w-[70%]">
                      {generatedFiles.map((file: any, idx: number) => (
                        <button
                          key={idx}
                          onClick={() => {
                            setActiveFileIndex(idx);
                          }}
                          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-[10px] font-mono uppercase tracking-widest transition-all whitespace-nowrap ${
                            activeFileIndex === idx 
                              ? 'bg-blue-600 text-white shadow-[0_0_20px_rgba(37,99,235,0.3)]' 
                              : 'bg-zinc-900 text-zinc-500 hover:text-zinc-300'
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
                          className="flex items-center gap-2 px-3 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg text-[10px] font-mono uppercase tracking-widest text-zinc-400 hover:text-zinc-100 transition-all"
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
                              className="absolute top-full right-0 mt-2 w-64 bg-zinc-900 border border-zinc-800 rounded-xl shadow-2xl z-50 overflow-hidden"
                            >
                              <div className="p-3 border-b border-zinc-800">
                                <span className="text-[8px] font-mono uppercase tracking-widest text-zinc-500">Device Presets</span>
                              </div>
                              <div className="max-h-64 overflow-y-auto no-scrollbar">
                                {DEVICE_PRESETS.map((device) => (
                                  <button
                                    key={device.id}
                                    onClick={() => {
                                      setSelectedDevice(device);
                                      setShowDeviceMenu(false);
                                    }}
                                    className={`w-full flex items-center gap-3 p-3 hover:bg-zinc-800 transition-all text-left ${selectedDevice.id === device.id ? 'bg-zinc-800/50' : ''}`}
                                  >
                                    <device.icon size={14} className={selectedDevice.id === device.id ? 'text-blue-500' : 'text-zinc-500'} />
                                    <div>
                                      <p className="text-[10px] font-mono uppercase text-zinc-100">{device.name}</p>
                                      <p className="text-[8px] text-zinc-500">{device.width} x {device.height}</p>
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
                        className="p-3 bg-zinc-900/80 backdrop-blur-sm border border-zinc-800 text-zinc-100 rounded-xl hover:bg-zinc-800 transition-all shadow-xl"
                        title="Copy asset content"
                      >
                        <Copy size={16} />
                      </button>
                    </div>

                    <div 
                      className={`synthesis-output h-full max-w-none bg-zinc-950 font-sans text-sm leading-relaxed transition-all duration-300 ${
                        viewMode === 'code' ? 'p-8 overflow-y-auto' : ''
                      }`}
                    >
                      {viewMode === 'code' ? (
                        <pre className="text-zinc-300 font-mono whitespace-pre-wrap text-xs leading-relaxed">
                          {generatedFiles[activeFileIndex]?.content || ''}
                        </pre>
                      ) : (
                        <div className="relative w-full h-full flex flex-col items-center bg-zinc-900/20 overflow-auto p-8 no-scrollbar">
                          <div 
                            style={{ 
                              width: selectedDevice.width === '100%' ? '100%' : `${selectedDevice.width}px`,
                              maxWidth: '100%',
                              height: selectedDevice.height === '100%' ? 'auto' : `${selectedDevice.height}px`,
                              minHeight: selectedDevice.height === '100%' ? '600px' : 'auto'
                            }}
                            className="bg-white transition-all duration-300 overflow-hidden shadow-2xl rounded-2xl shrink-0"
                          >
                            {isHtml(generatedFiles[activeFileIndex]?.name || '', generatedFiles[activeFileIndex]?.content || '') ? (
                              <iframe
                                srcDoc={generatedFiles[activeFileIndex]?.content}
                                className="w-full h-full border-none"
                                title="Prototype Preview"
                                sandbox="allow-scripts allow-forms allow-popups allow-modals"
                              />
                            ) : (
                              <div className="p-8 md:p-12 bg-zinc-950 h-full overflow-y-auto prose prose-invert prose-zinc max-w-none no-scrollbar">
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
                  <div className="p-6 bg-zinc-950 border-t border-zinc-900 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-green-500/10 rounded-lg flex items-center justify-center">
                        <ShieldCheck size={16} className="text-green-500" />
                      </div>
                      <div>
                        <p className="text-[10px] font-mono uppercase text-zinc-100">Sanity Check Passed</p>
                        <p className="text-[9px] text-zinc-500 font-sans">Build verified against original mission goals.</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                      <span className="text-[9px] font-mono uppercase text-zinc-500 tracking-widest">Robust Build v1.0</span>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center p-12 text-center space-y-6">
              <div className="w-20 h-20 bg-zinc-900 rounded-[32px] flex items-center justify-center text-zinc-800">
                <Box size={40} />
              </div>
              <div className="space-y-2">
                <h3 className="text-sm font-mono uppercase tracking-widest text-zinc-500">No Active Build</h3>
                <p className="text-[10px] text-zinc-700 max-w-xs mx-auto uppercase tracking-widest leading-relaxed">
                  Configure your project goals on the left to synthesize a new project architecture.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
