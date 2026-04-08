import React, { useState, useEffect } from 'react';
import { 
  Rocket, 
  Zap, 
  Activity, 
  Globe, 
  ShieldCheck, 
  Send, 
  Loader2, 
  Share2, 
  ExternalLink,
  Copy,
  Check,
  Megaphone,
  Terminal,
  Sparkles,
  Link as LinkIcon,
  ArrowLeft,
  Folder,
  ChevronDown,
  ChevronRight,
  Monitor,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { GoogleGenAI } from "@google/genai";
import { getGeminiKey, chatWithGemini } from '../lib/gemini';
import { useSearchParams, Link } from 'react-router-dom';
import { db, auth, collection, query, where, onSnapshot, addDoc, serverTimestamp, doc, updateDoc, getDocs, limit, orderBy, deleteDoc } from '../firebase';
import { toast, Toaster } from 'sonner';
import { trackEvent } from '../lib/analytics';

const LaunchKitCard = ({ title, content, icon: Icon }: { title: string, content: string, icon: any }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(content);
    setCopied(true);
    toast.success(`${title} copied`);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-zinc-800 rounded-lg flex items-center justify-center text-zinc-400">
            <Icon size={16} />
          </div>
          <h3 className="text-[10px] font-mono uppercase tracking-widest text-zinc-100">{title}</h3>
        </div>
        <button 
          onClick={handleCopy}
          className="p-2 hover:bg-zinc-800 rounded-lg text-zinc-500 hover:text-zinc-100 transition-all"
        >
          {copied ? <Check size={16} className="text-green-500" /> : <Copy size={16} />}
        </button>
      </div>
      <div className="bg-zinc-950 rounded-xl p-4 border border-zinc-900">
        <p className="text-xs text-zinc-400 font-sans leading-relaxed whitespace-pre-wrap">{content}</p>
      </div>
    </div>
  );
};

export default function Kinetics({ profile }: { profile: any }) {
  const [searchParams] = useSearchParams();
  const projectId = searchParams.get('project');
  
  const [launchPackage, setLaunchPackage] = useState<any>(null);
  const [launchKit, setLaunchKit] = useState<any>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationTime, setGenerationTime] = useState(0);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [isSavingWebhook, setIsSavingWebhook] = useState(false);
  const [isTestingWebhook, setIsTestingWebhook] = useState(false);
  const [deployments, setDeployments] = useState<any[]>([]);
  const [selectedDeployment, setSelectedDeployment] = useState<any>(null);
  const [showDeployments, setShowDeployments] = useState(false);
  const [activeFileIndex, setActiveFileIndex] = useState(0);
  const [showSupportChat, setShowSupportChat] = useState(false);
  const [supportMessage, setSupportMessage] = useState('');
  const [isSendingSupport, setIsSendingSupport] = useState(false);

  useEffect(() => {
    if (!projectId) return;

    const q = query(
      collection(db, 'deployments'),
      where('projectId', '==', projectId),
      orderBy('deployedAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snap) => {
      const docs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setDeployments(docs);
      if (docs.length > 0 && !selectedDeployment) {
        setSelectedDeployment(docs[0]);
      }
    });

    return unsubscribe;
  }, [projectId]);

  useEffect(() => {
    if (!projectId) return;

    // Fetch the latest Launch Package from Asset Vault (Synthesis)
    const q = query(
      collection(db, `projects/${projectId}/documents`),
      where('type', '==', 'launch_package'),
      orderBy('createdAt', 'desc'),
      limit(1)
    );
    
    const unsubscribe = onSnapshot(q, (snap) => {
      if (!snap.empty) {
        setLaunchPackage(snap.docs[0].data());
      }
    });

    // Fetch project settings (webhook)
    const unsubProject = onSnapshot(doc(db, 'projects', projectId), (snap) => {
      if (snap.exists()) {
        setWebhookUrl(snap.data().webhookUrl || '');
      }
    });

    return () => {
      unsubscribe();
      unsubProject();
    };
  }, [projectId]);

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

  const handleGenerateLaunchKit = async () => {
    if (!launchPackage || isGenerating) return;
    setIsGenerating(true);
    
    const prompt = `You are a viral marketing expert. Based on this product launch package:
    
    ${launchPackage.content}
    
    Generate a "Distribution Kit" with:
    1. **Product Hunt**: A single string containing a punchy Title (max 40 chars), followed by a newline, then a Tagline (max 60 chars), followed by two newlines, then a 3-paragraph Description.
    2. **X (Twitter) Thread**: A single string containing a 5-post thread starting with a hook, explaining the problem, the solution, a demo/visual placeholder, and a CTA.
    3. **LinkedIn Post**: A single string containing a professional yet exciting announcement focused on the "Why" and the "ROI".
    
    FORMAT: Output ONLY a JSON object with keys: productHunt, xThread, linkedIn. The values MUST be strings.`;

    try {
      const response = await chatWithGemini([
        { role: 'user', content: prompt }
      ], "SYSTEM: Output ONLY valid JSON.");
      
      const kit = JSON.parse(response.replace(/```json|```/g, ''));
      setLaunchKit(kit);
      toast.success("Launch Kit Generated");
      trackEvent('launch_kit_generated', { projectId });
    } catch (error) {
      console.error("Kit generation failed:", error);
      toast.error("Generation Failed");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveWebhook = async () => {
    if (!projectId || isSavingWebhook) return;
    setIsSavingWebhook(true);
    try {
      await updateDoc(doc(db, 'projects', projectId), {
        webhookUrl: webhookUrl.trim(),
        updatedAt: serverTimestamp()
      });
      toast.success("Webhook URL saved");
    } catch (error) {
      toast.error("Failed to save webhook");
    } finally {
      setIsSavingWebhook(false);
    }
  };

  const handleTestWebhook = async () => {
    if (!webhookUrl || isTestingWebhook) return;
    setIsTestingWebhook(true);
    try {
      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event: 'test_launch',
          project: launchPackage?.title || 'Test Project',
          timestamp: new Date().toISOString()
        })
      });
      if (response.ok) toast.success("Webhook received successfully");
      else toast.error("Webhook returned error status");
    } catch (error) {
      toast.error("Webhook connection failed");
    } finally {
      setIsTestingWebhook(false);
    }
  };

  const handleSendSupport = async () => {
    if (!supportMessage.trim() || isSendingSupport) return;
    setIsSendingSupport(true);
    try {
      await addDoc(collection(db, 'support_tickets'), {
        projectId,
        userId: auth.currentUser?.uid,
        userEmail: auth.currentUser?.email,
        message: supportMessage.trim(),
        createdAt: serverTimestamp(),
        status: 'open'
      });
      toast.success("Support ticket sent", {
        description: "Our team will get back to you shortly."
      });
      setSupportMessage('');
      setShowSupportChat(false);
    } catch (error) {
      toast.error("Failed to send ticket");
    } finally {
      setIsSendingSupport(false);
    }
  };

  const handleDeleteDeployment = async (e: React.MouseEvent, deploymentId: string) => {
    e.stopPropagation();
    if (!window.confirm("Are you sure you want to delete this deployment? This will remove the live URL.")) return;

    const toastId = toast.loading("Deleting deployment...");
    try {
      await deleteDoc(doc(db, 'deployments', deploymentId));
      if (selectedDeployment?.id === deploymentId) {
        setSelectedDeployment(null);
      }
      toast.success("Deployment deleted", { id: toastId });
    } catch (error) {
      console.error("Delete deployment failed:", error);
      toast.error("Failed to delete deployment", { id: toastId });
    }
  };

  if (!projectId) {
    return (
      <div className="h-full flex items-center justify-center text-zinc-500 font-mono uppercase text-xs tracking-widest bg-zinc-950">
        Select a project from the dashboard to begin shipping.
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-zinc-950">
      <Toaster position="top-right" theme="dark" />
      <header className="p-6 border-b border-zinc-900 flex items-center justify-between bg-zinc-950/50 backdrop-blur-md">
        <div className="flex items-center gap-6">
          <Link 
            to="/studio"
            className="w-10 h-10 bg-zinc-900 rounded-xl flex items-center justify-center text-zinc-500 hover:text-zinc-100 hover:bg-zinc-800 transition-all"
          >
            <ArrowLeft size={20} />
          </Link>
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 bg-zinc-900 rounded-xl flex items-center justify-center">
              <Rocket className="text-zinc-100" size={20} />
            </div>
            <div>
              <h1 className="text-sm font-mono uppercase tracking-widest text-zinc-100">Ship: Distribution Engine</h1>
              <p className="text-[10px] text-zinc-500 font-sans italic">Deploy technical builds and automate distribution.</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="relative">
            <button 
              onClick={() => setShowDeployments(!showDeployments)}
              className="flex items-center gap-3 px-4 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-[10px] font-mono uppercase tracking-widest text-zinc-100 hover:bg-zinc-800 transition-all"
            >
              <Folder size={14} className="text-zinc-500" />
              {selectedDeployment?.title || 'No Deployments'}
              <ChevronDown size={14} className="text-zinc-500" />
            </button>

            <AnimatePresence>
              {showDeployments && (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  className="absolute top-full right-0 mt-2 w-72 bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl z-50 overflow-hidden"
                >
                  <div className="p-4 border-b border-zinc-800">
                    <h3 className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">Ship Navigator</h3>
                  </div>
                  <div className="max-h-64 overflow-y-auto no-scrollbar">
                    {deployments.length === 0 ? (
                      <div className="p-8 text-center">
                        <p className="text-[10px] font-mono uppercase text-zinc-600">No Builds Found</p>
                      </div>
                    ) : (
                      deployments.map((d) => (
                        <button
                          key={d.id}
                          onClick={() => {
                            setSelectedDeployment(d);
                            setShowDeployments(false);
                          }}
                          className={`w-full flex items-center justify-between p-4 hover:bg-zinc-800 transition-all text-left ${selectedDeployment?.id === d.id ? 'bg-zinc-800/50' : ''}`}
                        >
                          <div className="flex items-center gap-3">
                            <div className={`w-2 h-2 rounded-full ${d.status === 'Live' ? 'bg-green-500' : 'bg-zinc-600'}`} />
                            <div>
                              <p className="text-xs font-medium text-zinc-100 truncate max-w-[160px]">{d.title}</p>
                              <p className="text-[8px] font-mono uppercase text-zinc-600">{new Date(d.deployedAt?.toDate()).toLocaleDateString()}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <button 
                              onClick={(e) => handleDeleteDeployment(e, d.id)}
                              className="p-2 text-zinc-600 hover:text-red-500 hover:bg-red-950/20 rounded-lg transition-all"
                              title="Delete deployment"
                            >
                              <X size={14} />
                            </button>
                            <ChevronRight size={14} className="text-zinc-700" />
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-8 md:p-12 space-y-12 no-scrollbar">
        <div className="max-w-6xl mx-auto space-y-12">
          {selectedDeployment && (
            <section className="space-y-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                    <h3 className="text-sm font-mono uppercase tracking-widest text-zinc-100">Live Deployment: {selectedDeployment.title}</h3>
                  </div>
                  <div className="flex items-center gap-4 overflow-x-auto pb-2 no-scrollbar">
                    {(selectedDeployment.files || [{ name: 'index.html', content: selectedDeployment.content }]).map((file: any, idx: number) => (
                      <button
                        key={idx}
                        onClick={() => setActiveFileIndex(idx)}
                        className={`px-3 py-1.5 rounded-lg text-[10px] font-mono uppercase tracking-widest transition-all whitespace-nowrap border ${
                          activeFileIndex === idx 
                            ? 'bg-blue-600 border-blue-500 text-white shadow-[0_0_20px_rgba(37,99,235,0.3)]' 
                            : 'bg-zinc-900 border-zinc-800 text-zinc-500 hover:text-zinc-300 hover:border-zinc-700'
                        }`}
                      >
                        {file.name}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <div className="flex items-center gap-2 px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl">
                    <Monitor size={12} className="text-zinc-500" />
                    <span className="text-[10px] font-mono uppercase text-zinc-400">Desktop View</span>
                  </div>
                  <a 
                    href={selectedDeployment.liveUrl || `/pub/${selectedDeployment.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 px-4 py-2 bg-blue-600/10 border border-blue-500/20 text-blue-500 rounded-xl text-[10px] font-mono uppercase tracking-widest hover:bg-blue-600/20 transition-all"
                  >
                    Open Live <ExternalLink size={12} />
                  </a>
                </div>
              </div>
              <div className="w-full bg-white rounded-[32px] overflow-hidden shadow-2xl border border-zinc-900 min-h-[600px] relative z-0 group">
                {(() => {
                  const activeFile = (selectedDeployment.files || [{ name: 'index.html', content: selectedDeployment.content }])[activeFileIndex];
                  const isHtml = activeFile?.name?.toLowerCase().endsWith('.html') || activeFile?.content?.trim().toLowerCase().startsWith('<!doctype html>');
                  
                  if (isHtml) {
                    return (
                      <iframe 
                        srcDoc={activeFile.content}
                        className="w-full h-[600px] border-none relative z-0"
                        title="Deployment Preview"
                        sandbox="allow-scripts allow-forms allow-popups allow-modals"
                      />
                    );
                  } else {
                    return (
                      <div className="p-8 bg-zinc-950 h-[600px] overflow-y-auto font-mono text-xs text-zinc-300 relative z-0">
                        <pre className="whitespace-pre-wrap">{activeFile.content}</pre>
                      </div>
                    );
                  }
                })()}
              </div>
            </section>
          )}

          {/* Hero Section */}
          <section className="flex flex-col md:flex-row items-center justify-between gap-12">
            <div className="space-y-6 max-w-xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-blue-500/10 border border-blue-500/20 rounded-full">
                <Sparkles size={12} className="text-blue-500" />
                <span className="text-[10px] font-mono uppercase tracking-widest text-blue-400">Distribution Ready</span>
              </div>
              <h2 className="text-4xl font-sans font-bold tracking-tight text-zinc-100 leading-tight">
                Your Launch Kit is one click away.
              </h2>
              <p className="text-zinc-500 leading-relaxed">
                We take your project architecture and synthesize high-converting distribution assets for Product Hunt, X, and LinkedIn.
              </p>
              <button 
                onClick={handleGenerateLaunchKit}
                disabled={!launchPackage || isGenerating}
                className="flex items-center gap-3 px-8 py-4 bg-zinc-100 text-zinc-950 rounded-2xl font-mono uppercase text-sm tracking-widest font-bold hover:bg-white transition-all shadow-[0_0_30px_rgba(255,255,255,0.1)] disabled:opacity-50"
              >
                {isGenerating ? (
                  <div className="flex items-center gap-3">
                    <Loader2 className="animate-spin" size={18} />
                    <span>Generating ({generationTime}s)</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-3">
                    <Rocket size={18} />
                    <span>{launchKit ? 'Regenerate Launch Kit' : 'Generate Launch Kit'}</span>
                  </div>
                )}
              </button>
            </div>
            
            <div className="w-full md:w-80 bg-zinc-900/30 border border-zinc-800 rounded-[32px] p-8 space-y-6">
              <div className="space-y-1">
                <h3 className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">Source Asset</h3>
                <p className="text-sm font-medium text-zinc-100 truncate">{launchPackage?.title || 'No Launch Package Found'}</p>
              </div>
              <div className="space-y-4">
                <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-widest">
                  <span className="text-zinc-600">Readiness</span>
                  <span className={launchPackage ? 'text-green-500' : 'text-red-500'}>{launchPackage ? '100%' : '0%'}</span>
                </div>
                <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: launchPackage ? '100%' : '0%' }}
                    className="h-full bg-green-500"
                  />
                </div>
              </div>
              {!launchPackage && (
                <Link 
                  to={`/studio/think?project=${projectId}`}
                  className="block text-center py-3 bg-zinc-800 text-zinc-400 rounded-xl text-[10px] font-mono uppercase tracking-widest hover:text-zinc-100 transition-colors"
                >
                  Go to Accelerator →
                </Link>
              )}
            </div>
          </section>

          {/* Launch Kit Grid */}
          <AnimatePresence>
            {launchKit && (
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="grid grid-cols-1 md:grid-cols-2 gap-6"
              >
                <div className="md:col-span-2">
                  <h3 className="text-xs font-mono uppercase tracking-[0.3em] text-zinc-600 mb-6">Generated Distribution Assets</h3>
                </div>
                <LaunchKitCard 
                  title="Product Hunt Submission" 
                  icon={Globe} 
                  content={typeof launchKit.productHunt === 'string' 
                    ? `TITLE: ${launchKit.productHunt.split('\n')[0]}\n\n${launchKit.productHunt}`
                    : JSON.stringify(launchKit.productHunt, null, 2)
                  } 
                />
                <LaunchKitCard 
                  title="X (Twitter) Thread" 
                  icon={Share2} 
                  content={launchKit.xThread} 
                />
                <div className="md:col-span-2">
                  <LaunchKitCard 
                    title="LinkedIn Announcement" 
                    icon={ExternalLink} 
                    content={launchKit.linkedIn} 
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Webhook Section (Pro) */}
          <section className="pt-12 border-t border-zinc-900">
            <div className="bg-zinc-900/30 border border-zinc-800 rounded-[32px] p-8 md:p-12 flex flex-col md:flex-row gap-12">
              <div className="flex-1 space-y-6">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-blue-600/10 rounded-xl flex items-center justify-center text-blue-500">
                    <Terminal size={20} />
                  </div>
                  <h3 className="text-xl font-sans font-bold tracking-tight text-zinc-100">Webhook Relay</h3>
                </div>
                <p className="text-sm text-zinc-500 leading-relaxed">
                  Automatically push your launch data to Zapier, Make, or your custom backend. Perfect for triggering automated outreach or updating your CRM.
                </p>
                <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-widest text-zinc-600">
                  <ShieldCheck size={12} className="text-green-500" />
                  <span>Encrypted End-to-End</span>
                </div>
              </div>

              <div className="w-full md:w-96 space-y-6 relative">
                {!profile?.isPro && (
                  <div className="absolute inset-0 z-10 bg-zinc-900/60 backdrop-blur-[2px] rounded-2xl flex items-center justify-center p-6 text-center border border-zinc-800">
                    <div className="space-y-4">
                      <Zap size={24} className="text-blue-500 mx-auto" />
                      <p className="text-[10px] font-mono uppercase tracking-widest text-zinc-100">Founder Status Required</p>
                      <Link 
                        to="/studio/checkout"
                        className="block px-6 py-2 bg-blue-600 text-white rounded-lg text-[10px] font-mono uppercase tracking-widest hover:bg-blue-700 transition-all"
                      >
                        Upgrade Now
                      </Link>
                    </div>
                  </div>
                )}
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">Webhook URL</label>
                    <input 
                      type="url" 
                      value={webhookUrl}
                      onChange={(e) => setWebhookUrl(e.target.value)}
                      placeholder="https://hooks.zapier.com/..."
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-4 text-xs text-zinc-300 focus:outline-none focus:border-zinc-700 transition-all"
                    />
                  </div>
                  <div className="flex gap-3">
                    <button 
                      onClick={handleSaveWebhook}
                      disabled={isSavingWebhook || !profile?.isPro}
                      className="flex-1 py-3 bg-zinc-100 text-zinc-950 rounded-xl text-[10px] font-mono uppercase tracking-widest font-bold hover:bg-white transition-all disabled:opacity-50"
                    >
                      {isSavingWebhook ? 'Saving...' : 'Save URL'}
                    </button>
                    <button 
                      onClick={handleTestWebhook}
                      disabled={isTestingWebhook || !webhookUrl || !profile?.isPro}
                      className="px-4 py-3 border border-zinc-800 text-zinc-500 rounded-xl hover:text-zinc-100 hover:bg-zinc-800 transition-all disabled:opacity-50"
                      title="Test Webhook"
                    >
                      {isTestingWebhook ? <Loader2 className="animate-spin" size={16} /> : <Send size={16} />}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Ship AI Assistant (Support Chatbot) */}
      <div className="fixed bottom-8 right-8 z-50">
        <button 
          onClick={() => setShowSupportChat(!showSupportChat)}
          className="w-14 h-14 bg-blue-600 text-white rounded-full flex items-center justify-center shadow-2xl hover:bg-blue-700 transition-all group"
        >
          <Sparkles className="group-hover:scale-110 transition-transform" size={24} />
        </button>

        <AnimatePresence>
          {showSupportChat && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="absolute bottom-20 right-0 w-80 bg-zinc-900 border border-zinc-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col"
            >
              <div className="p-6 bg-zinc-800/50 border-b border-zinc-800">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-blue-600/10 rounded-xl flex items-center justify-center text-blue-500">
                    <Sparkles size={16} />
                  </div>
                  <div>
                    <h3 className="text-xs font-mono uppercase tracking-widest text-zinc-100">Ship Assistant</h3>
                    <p className="text-[8px] text-zinc-500 uppercase tracking-widest">Support & Feedback</p>
                  </div>
                </div>
              </div>
              <div className="p-6 space-y-4">
                <p className="text-[10px] text-zinc-400 leading-relaxed">
                  Need help with your deployment or have a technical question? Send a message to our support team.
                </p>
                <textarea 
                  value={supportMessage}
                  onChange={(e) => setSupportMessage(e.target.value)}
                  placeholder="Describe your issue..."
                  className="w-full h-32 bg-zinc-950 border border-zinc-800 rounded-2xl p-4 text-xs text-zinc-300 focus:outline-none focus:border-zinc-700 transition-all resize-none"
                />
                <button 
                  onClick={handleSendSupport}
                  disabled={isSendingSupport || !supportMessage.trim()}
                  className="w-full py-3 bg-blue-600 text-white rounded-xl text-[10px] font-mono uppercase tracking-widest font-bold hover:bg-blue-700 transition-all disabled:opacity-50"
                >
                  {isSendingSupport ? 'Sending...' : 'Send Ticket'}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
