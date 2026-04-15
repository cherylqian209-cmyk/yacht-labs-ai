import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import {
  db,
  auth,
  collection,
  query,
  onSnapshot,
  addDoc,
  serverTimestamp,
  getDocs,
  writeBatch,
  doc,
  setDoc,
  getDoc,
  orderBy,
} from '../firebase';
import { chatWithLlm } from '../lib/llm';
import { motion } from 'framer-motion';
import { Send, Plus, Sparkles, Loader2, ArrowLeft, Copy, Rocket, FileText, ArrowRightCircle } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { toast, Toaster } from 'sonner';
import { trackEvent } from '../lib/analytics';
import {
  type BuildSpec,
  inferMissingSpecFields,
  parseThinkJson,
  serializeBuildSpec,
  THINK_SYSTEM_PROMPT,
  validateBuildSpec,
} from '../lib/thinkState';
import { appStateFromBuildSpec, appStateToBuildSpec, createDefaultAppState, isAppStateLike } from '../lib/appState';

const QUICK_ACTIONS = [
  { label: 'Define user', value: 'Define the primary user persona, pain points, and buying trigger for this product.' },
  { label: 'Scope MVP', value: 'Tighten scope into a realistic MVP with must-have vs nice-to-have features.' },
  { label: 'Map workflow', value: 'Map the core user workflow with screens, interactions, and success criteria.' },
  { label: 'Critique spec', value: 'Critique this draft spec and call out weak assumptions or missing requirements.' },
];

const isPermissionDenied = (error: unknown) => {
  const message = String((error as any)?.message || '').toLowerCase();
  return message.includes('missing or insufficient permissions') || message.includes('insufficient permissions');
};

const ChatInput = ({
  onSendMessage,
  isTyping,
  value,
  onChange,
}: {
  onSendMessage: (msg: string) => void;
  isTyping: boolean;
  value: string;
  onChange: (val: string) => void;
}) => {
  const isReady = value.trim().length >= 3;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isReady || isTyping) return;
    onSendMessage(value);
    onChange('');
  };

  return (
    <form onSubmit={handleSubmit} className="relative flex gap-2 w-full">
      <div className="relative flex-1">
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Describe your product idea or refine the current plan..."
          className="tech-input pl-6 pr-16 py-4"
        />
        <div className="absolute right-2 top-1/2 -translate-y-1/2">
          <button
            type="submit"
            disabled={!isReady || isTyping}
            className="w-10 h-10 bg-white text-black rounded flex items-center justify-center hover:bg-[#E0E0E0] disabled:opacity-50 transition-all"
          >
            <Send size={16} />
          </button>
        </div>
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
  const [input, setInput] = useState('');
  const [productState, setProductState] = useState<BuildSpec>(inferMissingSpecFields());
  const [suggestedDirections, setSuggestedDirections] = useState<string[]>([]);
  const [realtimeUnavailable, setRealtimeUnavailable] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const stateDocRef = useMemo(() => (projectId ? doc(db, `projects/${projectId}/appState/current`) : null), [projectId]);

  useEffect(() => {
    if (!stateDocRef) return;
    const unsubState = onSnapshot(
      stateDocRef,
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data() as Partial<BuildSpec>;
        const nextSpec = isAppStateLike(data)
          ? appStateToBuildSpec(data)
          : inferMissingSpecFields(data);
        setProductState(nextSpec);
        const dirs = Array.isArray((data as any).suggestedDirections) ? (data as any).suggestedDirections : [];
        setSuggestedDirections(dirs.slice(0, 4));
      },
      (error) => {
        if (isPermissionDenied(error)) {
          setRealtimeUnavailable(true);
        }
      }
    );
    return () => unsubState();
  }, [stateDocRef]);

  useEffect(() => {
    if (!projectId) return;
    const qMessages = query(collection(db, `projects/${projectId}/thinkMessages`), orderBy('timestamp', 'asc'));
    const unsubMessages = onSnapshot(
      qMessages,
      (snap) => {
        const msgs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setMessages(msgs);
      },
      (error) => {
        if (isPermissionDenied(error)) {
          setRealtimeUnavailable(true);
          toast.error('Realtime sync unavailable', { description: 'Firestore permissions blocked. Running in local-only mode for this session.' });
        }
      }
    );

    return () => unsubMessages();
  }, [projectId]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isTyping]);

  const persistState = async (nextState: BuildSpec, nextDirections: string[] = suggestedDirections) => {
    if (!stateDocRef || !auth.currentUser) return;
    const nextAppState = appStateFromBuildSpec(nextState, {
      projectId: projectId || 'unknown',
      ownerId: auth.currentUser.uid,
      previousVersion: 0,
    });
    await setDoc(
      stateDocRef,
      {
        ...nextAppState,
        suggestedDirections: nextDirections.slice(0, 4),
        updatedAt: serverTimestamp(),
        ownerId: auth.currentUser.uid,
        projectId,
      },
      { merge: true }
    );
  };

  const handleExploreTurn = async (userMessage: string) => {
    if (!projectId || !auth.currentUser || isTyping) return;
    setIsTyping(true);

    const normalizedState = inferMissingSpecFields({
      ...productState,
      summary: productState.summary || userMessage,
    });

    try {
      try {
        await addDoc(collection(db, `projects/${projectId}/thinkMessages`), {
          role: 'user',
          content: userMessage,
          mode: 'explore',
          timestamp: serverTimestamp(),
          projectId,
        });
      } catch (error) {
        if (!isPermissionDenied(error)) throw error;
        setRealtimeUnavailable(true);
        setMessages((prev) => [...prev, { id: `local-user-${Date.now()}`, role: 'user', content: userMessage, mode: 'explore' }]);
      }
      try {
        await persistState(normalizedState);
      } catch (error) {
        if (!isPermissionDenied(error)) throw error;
        setRealtimeUnavailable(true);
      }
      setProductState(normalizedState);

      const conversation = [...messages, { role: 'user', content: userMessage }]
        .slice(-12)
        .map((msg) => ({ role: msg.role === 'model' ? 'assistant' : 'user', content: msg.content }));

      const response = await chatWithLlm(
        [
          {
            role: 'user',
            content: `Current structured product state:\n${JSON.stringify(normalizedState, null, 2)}\n\nConversation:\n${conversation
              .map((c) => `${c.role.toUpperCase()}: ${c.content}`)
              .join('\n\n')}`,
          },
        ],
        THINK_SYSTEM_PROMPT
      );

      const parsed = parseThinkJson(response);
      const nextState = inferMissingSpecFields({ ...normalizedState, ...parsed.specPatch });
      const nextDirections = parsed.suggestedDirections.length ? parsed.suggestedDirections : suggestedDirections;

      try {
        await addDoc(collection(db, `projects/${projectId}/thinkMessages`), {
          role: 'model',
          content: parsed.assistantMessage,
          mode: 'explore',
          timestamp: serverTimestamp(),
          projectId,
        });
      } catch (error) {
        if (!isPermissionDenied(error)) throw error;
        setRealtimeUnavailable(true);
        setMessages((prev) => [...prev, { id: `local-model-${Date.now()}`, role: 'model', content: parsed.assistantMessage, mode: 'explore' }]);
      }

      try {
        await persistState(nextState, nextDirections);
      } catch (error) {
        if (!isPermissionDenied(error)) throw error;
        setRealtimeUnavailable(true);
      }
      setProductState(nextState);
      setSuggestedDirections(nextDirections);
    } catch (error: any) {
      console.error('Think turn failed:', error);
      const rawMessage = error?.message || 'Please retry.';
      const isMissingKey = String(rawMessage).includes('MISSING_API_KEY');
      const isPermissionError = String(rawMessage).includes('INSUFFICIENT_PERMISSIONS');
      toast.error('Think failed to respond', {
        description: isMissingKey
          ? 'No API key found for the configured LLM provider. Set OPENAI_API_KEY in your environment.'
          : isPermissionError
            ? 'LLM credentials lack access to the configured model/provider. Check server env: OPENAI_API_KEY and OPENAI_MODEL.'
            : realtimeUnavailable && isPermissionDenied(error)
              ? 'Firestore permissions are blocking cloud persistence. Think is running local-only right now.'
              : rawMessage,
      });
    } finally {
      setIsTyping(false);
    }
  };

  const handleGenerateProductSpec = async () => {
    if (!projectId || !auth.currentUser || isTyping) return;
    setIsTyping(true);
    try {
      const productSpec = serializeBuildSpec(inferMissingSpecFields(productState));

      await addDoc(collection(db, `projects/${projectId}/thinkMessages`), {
        role: 'model',
        content: `## Product Spec Ready\n\nGenerated a build-ready product specification from the current Think state.\n\n${productSpec}`,
        mode: 'product_spec',
        timestamp: serverTimestamp(),
        projectId,
      });

      await addDoc(collection(db, `projects/${projectId}/documents`), {
        title: `Product Spec: ${productState.appName || 'Untitled'}`,
        content: productSpec,
        type: 'product_spec',
        projectId,
        ownerId: auth.currentUser.uid,
        source: 'think_explicit_action',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      toast.success('Product spec generated', { description: 'Saved to Asset Vault and kept in this Think thread.' });
      trackEvent('product_spec_generated_explicit', { projectId });
    } catch (error: any) {
      toast.error('Failed to generate product spec', { description: error.message || 'Please retry.' });
    } finally {
      setIsTyping(false);
    }
  };

  const handleSendToBuild = async () => {
    if (!projectId || !auth.currentUser) return;

    try {
      const validation = validateBuildSpec(productState);
      if (!validation.valid || !validation.data) {
        throw new Error(`BuildSpec is incomplete: ${validation.errors.join(' ')}`);
      }
      const buildSpec = serializeBuildSpec(validation.data);
      const specRef = await addDoc(collection(db, `projects/${projectId}/documents`), {
        title: `Build Spec: ${productState.appName || 'Think handoff'}`,
        content: buildSpec,
        type: 'build_spec',
        projectId,
        ownerId: auth.currentUser.uid,
        source: 'think_structured_state',
        structuredState: productState,
        appState: appStateFromBuildSpec(productState, {
          projectId,
          ownerId: auth.currentUser.uid,
          previousVersion: 0,
        }),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      sessionStorage.setItem(`thinkBuildSpec:${projectId}`, buildSpec);
      trackEvent('think_send_to_build', { projectId, specId: specRef.id });
      navigate(`/studio/build?project=${projectId}&thinkSpec=${specRef.id}`);
    } catch (error: any) {
      toast.error('Failed to send to Build', { description: error.message || 'Please retry.' });
    }
  };

  const handleClearChat = async () => {
    if (!projectId || !auth.currentUser) return;
    if (!window.confirm('Clear Think conversation and reset product snapshot?')) return;

    const toastId = toast.loading('Clearing Think workspace...');
    try {
      const q = query(collection(db, `projects/${projectId}/thinkMessages`));
      const snapshot = await getDocs(q);
      const batch = writeBatch(db);
      snapshot.docs.forEach((d) => batch.delete(d.ref));
      if (stateDocRef) batch.delete(stateDocRef);
      await batch.commit();
      setProductState(inferMissingSpecFields());
      setSuggestedDirections([]);
      toast.success('Think workspace reset', { id: toastId });
    } catch (error) {
      console.error('Clear think failed:', error);
      toast.error('Failed to clear Think workspace', { id: toastId });
    }
  };

  useEffect(() => {
    const hydrateFromBuildSpec = async () => {
      if (!projectId || !stateDocRef) return;
      const existing = await getDoc(stateDocRef);
      if (existing.exists()) return;
      await setDoc(stateDocRef, {
        ...createDefaultAppState({
          projectId,
          ownerId: auth.currentUser?.uid,
          name: 'Yacht Labs Workspace',
        }),
        projectId,
        updatedAt: serverTimestamp(),
      }, { merge: true });
    };

    hydrateFromBuildSpec();
  }, [projectId, stateDocRef]);

  if (!projectId) {
    return <div className="h-full flex items-center justify-center text-zinc-500 font-mono uppercase text-xs tracking-widest">Select a project from the dashboard to start planning.</div>;
  }

  return (
    <div className="h-screen flex flex-col bg-[#050505]">
      <Toaster position="top-right" theme="dark" />
      <header className="tech-header">
        <div className="flex items-center gap-6">
          <Link to="/studio" className="w-10 h-10 bg-[#111111] border border-[#222222] rounded-lg flex items-center justify-center text-[#888888] hover:text-white hover:bg-[#1A1A1A] transition-all">
            <ArrowLeft size={18} />
          </Link>
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 bg-[#001F3F] border border-[#0074D9]/30 rounded-lg flex items-center justify-center">
              <Sparkles className="text-[#0074D9]" size={18} />
            </div>
            <div>
              <h1 className="tech-label text-white">Plan</h1>
              <p className="text-[10px] text-[#888888] font-sans">Describe your idea · get a structured product spec · open in Playground</p>
            </div>
          </div>
        </div>

        {messages.length > 0 && (
          <button onClick={handleClearChat} className="tech-button-secondary text-[#FF4444] hover:text-[#FF4444] hover:border-[#FF4444]/50">
            <Plus size={14} className="rotate-45" />
            New Plan
          </button>
        )}
      </header>

      <div className="flex-1 overflow-hidden">
        <div className="h-full grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-0">
          <div className="h-full flex flex-col overflow-hidden border-r border-[#1B1B1B]">
            <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 md:p-10 space-y-8 scroll-smooth no-scrollbar">
              {messages.length === 0 && !isTyping && (
                <div className="max-w-2xl space-y-6">
                  <h2 className="text-2xl font-mono uppercase tracking-tight text-white">What are you building?</h2>
                  <p className="text-[#9A9A9A]">Describe your idea in plain language. Plan turns it into a structured product spec — users, workflows, features, data model — then sends it straight to Playground.</p>
                  <div className="flex flex-wrap gap-2">
                    {QUICK_ACTIONS.map((action) => (
                      <button key={action.label} onClick={() => setInput(action.value)} className="px-3 py-1.5 bg-[#111111] border border-[#2A2A2A] rounded-full text-[11px] text-[#9A9A9A] hover:text-white hover:border-[#3B3B3B] transition-all">
                        {action.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((msg, i) => (
                <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[90%] md:max-w-[78%] space-y-2 ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                    <span className="text-[9px] font-mono uppercase tracking-[0.2em] text-[#555555] px-1">{msg.role === 'user' ? 'You' : 'Plan'}</span>
                    <div className={`p-5 md:p-6 rounded-xl relative group/msg ${msg.role === 'user' ? 'bg-white text-black' : 'bg-[#101010] text-[#D7D7D7] border border-[#232323]'}`}>
                      {msg.role === 'model' && (
                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(msg.content);
                            toast.success('Copied to clipboard');
                          }}
                          className="absolute top-3 right-3 p-2 bg-[#050505] hover:bg-[#1A1A1A] rounded opacity-0 group-hover/msg:opacity-100 transition-all text-[#888888] hover:text-white border border-[#333333]"
                          title="Copy output"
                        >
                          <Copy size={13} />
                        </button>
                      )}
                      <div className={`prose prose-sm max-w-none ${msg.role === 'model' ? 'prose-invert prose-zinc prose-headings:text-white prose-a:text-[#0074D9]' : ''}`}>
                        <ReactMarkdown>{msg.content}</ReactMarkdown>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))}

              {isTyping && (
                <div className="flex justify-start">
                  <div className="bg-[#111111] p-5 rounded-xl border border-[#222222] flex items-center gap-2">
                    <Loader2 size={16} className="animate-spin text-[#888888]" />
                    <span className="text-[10px] font-mono uppercase tracking-widest text-[#888888]">Thinking strategically...</span>
                  </div>
                </div>
              )}
            </div>

            <div className="p-6 md:p-8 border-t border-[#222222] bg-[#050505] space-y-3">
              <ChatInput onSendMessage={handleExploreTurn} isTyping={isTyping} value={input} onChange={setInput} />
              <div className="flex flex-wrap gap-2">
                {QUICK_ACTIONS.map((action) => (
                  <button key={action.label} onClick={() => handleExploreTurn(action.value)} disabled={isTyping} className="px-3 py-1.5 bg-[#111111] border border-[#222222] rounded-full text-[11px] text-[#888888] hover:text-white hover:border-[#3B3B3B] transition-all disabled:opacity-50">
                    {action.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <aside className="h-full overflow-y-auto p-5 md:p-6 bg-gradient-to-b from-[#090909] to-[#050505]">
            <div className="sticky top-0 space-y-4">
              <div className="rounded-xl border border-[#252525] bg-[#0E0E0E]/90 p-4">
                <h3 className="text-sm font-mono uppercase tracking-wider text-white">Product Snapshot</h3>
                <p className="text-[11px] text-[#7D7D7D] mt-1">Updates live as you refine the plan.</p>

                <div className="mt-4 space-y-3 text-sm">
                  <SnapshotField label="Target user" value={productState.targetUser} />
                  <SnapshotField label="Problem" value={productState.coreProblem} />
                  <SnapshotField label="Value prop" value={productState.valueProp} />
                  <SnapshotField label="App category" value={productState.appCategory} />
                  <SnapshotList label="Core features" values={productState.features.map((feature) => feature.name)} />
                </div>
              </div>

              <div className="rounded-xl border border-[#252525] bg-[#0D0D0D] p-4 space-y-2">
                <p className="text-[10px] text-[#7D7D7D] uppercase tracking-widest">Suggested directions</p>
                {(suggestedDirections.length ? suggestedDirections : ['Sharpen ICP around one segment', 'Define one compelling MVP workflow']).map((direction) => (
                  <button key={direction} onClick={() => setInput(direction)} className="w-full text-left text-xs text-[#D0D0D0] bg-[#151515] hover:bg-[#1D1D1D] border border-[#262626] rounded-lg px-3 py-2 transition-all">
                    {direction}
                  </button>
                ))}
              </div>

              <div className="rounded-xl border border-[#252525] bg-[#0D0D0D] p-4 space-y-2">
                <button onClick={handleSendToBuild} disabled={isTyping} className="w-full tech-button-primary justify-center disabled:opacity-50">
                  <Rocket size={14} /> Open in Playground
                </button>
                <button onClick={handleGenerateProductSpec} disabled={isTyping} className="w-full tech-button-secondary justify-center">
                  <FileText size={14} /> Export Product Spec
                </button>
                <button onClick={() => handleExploreTurn('Send this spec to the build pipeline and generate a working app.')} disabled={isTyping} className="w-full tech-button-secondary justify-center">
                  <ArrowRightCircle size={14} /> Send to Build
                </button>
                {!profile?.isPro && <p className="text-[10px] text-[#666]">Free tier supported; generation may be slower.</p>}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

function SnapshotField({ label, value }: { label: string; value?: string }) {
  return (
    <div>
      <p className="text-[10px] text-[#7D7D7D] uppercase tracking-widest">{label}</p>
      <p className="text-sm text-[#E7E7E7] mt-1">{value || '—'}</p>
    </div>
  );
}

function SnapshotList({ label, values }: { label: string; values?: string[] }) {
  return (
    <div>
      <p className="text-[10px] text-[#7D7D7D] uppercase tracking-widest">{label}</p>
      <ul className="mt-1 space-y-1">
        {(values?.length ? values : ['—']).map((item) => (
          <li key={item} className="text-sm text-[#E7E7E7]">• {item}</li>
        ))}
      </ul>
    </div>
  );
}
