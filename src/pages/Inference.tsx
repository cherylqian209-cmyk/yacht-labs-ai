import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { db, auth, collection, query, onSnapshot, addDoc, serverTimestamp, orderBy, getDocs, deleteDoc, doc, writeBatch } from '../firebase';
import { chatWithGemini } from '../lib/gemini';
import { motion } from 'framer-motion';
import { 
  Send, 
  Plus, 
  Sparkles,
  Loader2,
  ArrowLeft,
  Copy,
  Check
} from 'lucide-react';
import { Link } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import { toast, Toaster } from 'sonner';
import { trackEvent } from '../lib/analytics';

const ChatInput = ({ onSendMessage, isTyping }: { onSendMessage: (msg: string) => void, isTyping: boolean }) => {
  const [input, setInput] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isTyping) return;
    onSendMessage(input);
    setInput('');
  };

  return (
    <form onSubmit={handleSubmit} className="relative flex gap-2 w-full">
      <div className="relative flex-1">
        <input 
          type="text" 
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Enter your product idea to accelerate..."
          className="w-full bg-zinc-900 border border-zinc-800 rounded-xl py-3.5 pl-6 pr-16 text-zinc-100 focus:outline-none focus:border-zinc-700 transition-colors"
        />
        <button 
          type="submit"
          disabled={!input.trim() || isTyping}
          className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 bg-zinc-100 text-zinc-950 rounded-lg flex items-center justify-center hover:bg-zinc-300 disabled:opacity-50 transition-all"
        >
          <Send size={18} />
        </button>
      </div>
    </form>
  );
};

export default function Inference({ profile }: { profile: any }) {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const projectId = searchParams.get('project');
  
  const [messages, setMessages] = useState<any[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [isAccelerating, setIsAccelerating] = useState(false);
  const [generationTime, setGenerationTime] = useState(0);
  const [cooldown, setCooldown] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let timer: any;
    if (cooldown && timeLeft > 0) {
      timer = setInterval(() => {
        setTimeLeft(prev => prev - 1);
      }, 1000);
    } else if (timeLeft === 0) {
      setCooldown(false);
    }
    return () => clearInterval(timer);
  }, [cooldown, timeLeft]);

  useEffect(() => {
    let timer: any;
    if (isAccelerating) {
      timer = setInterval(() => {
        setGenerationTime(prev => prev + 1);
      }, 1000);
    } else {
      setGenerationTime(0);
    }
    return () => clearInterval(timer);
  }, [isAccelerating]);

  const handleGenerateLaunchPackage = async (idea: string) => {
    if (!projectId || !auth.currentUser) return;
    if (!profile?.isPro && cooldown) {
      toast.error(`Free Tier Cooldown: ${timeLeft}s remaining`);
      return;
    }

    setIsAccelerating(true);
    setIsTyping(true);

    if (!profile?.isPro) {
      setCooldown(true);
      setTimeLeft(60); // 60s cooldown for free tier
    }

    const prompt = `You are a world-class GTM (Go-To-Market) strategist. 
    Generate a complete "Launch Package" for this product idea: "${idea}".
    
    The package MUST include:
    1. **Landing Page Copy**: A high-converting H1, sub-headline, 3 core features with benefits, and a primary CTA.
    2. **Social Media Strategy**: 3 viral-style X (Twitter) posts and 1 professional LinkedIn announcement.
    3. **Email Sequence**: A 3-part "Welcome & Nurture" sequence for early signups.
    4. **Technical Roadmap**: A prioritized list of MVP features, recommended tech stack, and a 30-day execution plan.

    FORMATTING: Use clear Markdown headers for each section. Be punchy, professional, and focused on conversion.
    `;

    try {
      await addDoc(collection(db, `projects/${projectId}/chats`), {
        role: 'user',
        content: `🚀 Accelerate: ${idea}`,
        timestamp: serverTimestamp(),
        projectId
      });

      const response = await chatWithGemini([
        { role: 'user', content: prompt }
      ], "SYSTEM: You are the Yacht Labs Accelerator. Output high-value, conversion-focused GTM assets in Markdown.");

      // Clean response of markdown code blocks if they wrap the entire content
      let cleanedResponse = response.trim();
      if (cleanedResponse.startsWith('```')) {
        const lines = cleanedResponse.split('\n');
        if (lines[0].startsWith('```')) lines.shift();
        if (lines[lines.length - 1].startsWith('```')) lines.pop();
        cleanedResponse = lines.join('\n').trim();
      }

      await addDoc(collection(db, `projects/${projectId}/chats`), {
        role: 'model',
        content: response,
        timestamp: serverTimestamp(),
        projectId
      });

      // Save to Asset Vault (Synthesis)
      await addDoc(collection(db, `projects/${projectId}/documents`), {
        title: `Launch Package: ${idea.slice(0, 30)}${idea.length > 30 ? '...' : ''}`,
        content: cleanedResponse,
        type: 'launch_package',
        projectId,
        ownerId: auth.currentUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      toast.success("Launch Package Generated", {
        description: "Your GTM assets are ready in the Asset Vault."
      });
      
      trackEvent('launch_package_generated', { projectId });
      
      // Removed automatic navigation - stay on page to review output as requested
    } catch (error: any) {
      console.error('Acceleration failed:', error);
      if (error.message?.includes('403') || error.message?.includes('PERMISSION_DENIED') || error.message?.includes('Forbidden')) {
        toast.error("API Key Required", {
          description: "Your project requires a custom Gemini API key to proceed. Please select one.",
          action: {
            label: "Select Key",
            onClick: async () => {
              if ((window as any).aistudio) {
                await (window as any).aistudio.openSelectKey();
              }
            }
          }
        });
        if ((window as any).aistudio) {
          (window as any).aistudio.openSelectKey();
        }
      } else {
        toast.error("Acceleration Failed", {
          description: error.message || "An unexpected error occurred."
        });
      }
    } finally {
      setIsAccelerating(false);
      setIsTyping(false);
    }
  };

  useEffect(() => {
    if (!projectId) return;

    const draft = searchParams.get('draft');

    // Fetch Messages
    const qMessages = query(
      collection(db, `projects/${projectId}/chats`),
      orderBy('timestamp', 'asc')
    );
    const unsubMessages = onSnapshot(qMessages, (snap) => {
      const msgs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setMessages(msgs);
      
      // Only trigger if no messages exist and draft is present
      if (draft && msgs.length === 0 && !isAccelerating) {
        handleGenerateLaunchPackage(draft);
      }
    });

    return () => {
      unsubMessages();
    };
  }, [projectId]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleClearChat = async () => {
    if (!projectId || !auth.currentUser) return;
    if (!window.confirm("Are you sure you want to clear the chat history? This cannot be undone.")) return;

    const toastId = toast.loading("Clearing chat history...");
    try {
      const q = query(collection(db, `projects/${projectId}/chats`));
      const snapshot = await getDocs(q);
      const batch = writeBatch(db);
      snapshot.docs.forEach((d) => {
        batch.delete(d.ref);
      });
      await batch.commit();
      toast.success("Chat history cleared", { id: toastId });
    } catch (error) {
      console.error("Clear chat failed:", error);
      toast.error("Failed to clear chat", { id: toastId });
    }
  };

  if (!projectId) {
    return (
      <div className="h-full flex items-center justify-center text-zinc-500 font-mono uppercase text-xs tracking-widest">
        Select a project from the dashboard to begin acceleration.
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-zinc-950">
      <Toaster position="top-right" theme="dark" />
      {/* Module Header */}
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
              <Sparkles className="text-zinc-100" size={20} />
            </div>
            <div>
              <h1 className="text-sm font-mono uppercase tracking-widest text-zinc-100">Accelerator Lab</h1>
              <p className="text-[10px] text-zinc-500 font-sans">Strategic Planning & GTM Intelligence</p>
            </div>
          </div>
        </div>

        {messages.length > 0 && (
          <button 
            onClick={handleClearChat}
            className="flex items-center gap-2 px-4 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-[10px] font-mono uppercase tracking-widest text-zinc-500 hover:text-red-500 hover:border-red-900/50 transition-all"
          >
            <Plus size={14} className="rotate-45" />
            Clear History
          </button>
        )}
      </header>

      {/* Main Content Area */}
      <div className="flex-1 overflow-hidden relative">
        <div className="h-full flex flex-col">
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 md:p-12 space-y-12 scroll-smooth no-scrollbar">
            {messages.length === 0 && !isAccelerating && (
              <div className="h-full flex flex-col items-center justify-center text-center space-y-8 max-w-md mx-auto">
                <div className="w-20 h-20 bg-zinc-900 rounded-[32px] flex items-center justify-center shadow-2xl border border-zinc-800">
                  <Sparkles className="text-zinc-100" size={40} />
                </div>
                <div className="space-y-4">
                  <h2 className="text-2xl font-sans font-bold text-zinc-100 tracking-tight">Ready to ship?</h2>
                  <p className="text-sm text-zinc-500 leading-relaxed">Enter your product idea below and I'll generate a complete Launch Package including landing copy, social strategy, and a technical roadmap.</p>
                </div>
                <div className="w-full space-y-3">
                  <button 
                    onClick={() => handleGenerateLaunchPackage("A high-performance SaaS for builders")}
                    disabled={!profile?.isPro && cooldown}
                    className="w-full py-4 bg-zinc-100 text-zinc-950 rounded-2xl font-mono uppercase text-xs tracking-widest font-bold hover:bg-white transition-all shadow-xl disabled:opacity-50"
                  >
                    {!profile?.isPro && cooldown ? `Cooldown: ${timeLeft}s` : 'Generate Launch Package'}
                  </button>
                  {!profile?.isPro && (
                    <p className="text-[10px] text-zinc-600 font-mono uppercase tracking-widest">
                      Free Tier: 60s cooldown between generations. <Link to="/studio?upgrade=true" className="text-blue-500 hover:underline">Upgrade</Link>
                    </p>
                  )}
                  <p className="text-[10px] text-zinc-600 font-mono uppercase tracking-widest">Or start a custom conversation below</p>
                </div>
              </div>
            )}
            {messages.map((msg, i) => (
              <motion.div 
                key={i} 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div className={`max-w-[85%] md:max-w-[75%] space-y-2 ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                  <div className="flex items-center gap-2 px-1">
                    <span className="text-[9px] font-mono uppercase tracking-[0.2em] text-zinc-600">
                      {msg.role === 'user' ? 'You' : 'Accelerator Engine'}
                    </span>
                  </div>
                  <div className={`p-6 md:p-8 rounded-[32px] relative group/msg ${
                    msg.role === 'user' 
                      ? 'bg-zinc-100 text-zinc-950 shadow-xl' 
                      : 'bg-zinc-900/50 text-zinc-300 border border-zinc-900'
                  }`}>
                    {msg.role === 'model' && (
                      <button 
                        onClick={() => {
                          navigator.clipboard.writeText(msg.content);
                          toast.success("Copied to clipboard");
                        }}
                        className="absolute top-4 right-4 p-2 bg-zinc-950/50 hover:bg-zinc-950 rounded-lg opacity-0 group-hover/msg:opacity-100 transition-all text-zinc-400 hover:text-zinc-100 border border-zinc-800"
                        title="Copy output"
                      >
                        <Copy size={14} />
                      </button>
                    )}
                    <div className="prose prose-sm prose-invert max-w-none prose-p:leading-relaxed prose-pre:bg-zinc-950 prose-pre:border prose-pre:border-zinc-800 prose-pre:p-4 prose-pre:rounded-xl overflow-x-auto">
                      <ReactMarkdown>{msg.content}</ReactMarkdown>
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
            {(isTyping || isAccelerating) && (
              <div className="flex justify-start">
                <div className="bg-zinc-900/50 p-6 rounded-[32px] border border-zinc-900 flex flex-col gap-3">
                  <div className="flex items-center gap-2">
                    <Loader2 size={16} className="animate-spin text-zinc-500 mr-2" />
                    <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">Accelerating...</span>
                  </div>
                  <div className="flex items-center gap-2 px-1">
                    <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-pulse" />
                    <span className="text-[10px] font-mono text-zinc-600">Elapsed: {generationTime}s</span>
                  </div>
                </div>
              </div>
            )}
          </div>
          <div className="p-6 md:p-12 pt-0">
            <div className="max-w-4xl mx-auto w-full">
              <ChatInput onSendMessage={handleGenerateLaunchPackage} isTyping={isTyping || isAccelerating} />
              <p className="mt-4 text-[9px] text-zinc-600 text-center font-mono uppercase tracking-widest">
                Accelerator Engine generates high-value GTM assets. Verify critical architecture.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
