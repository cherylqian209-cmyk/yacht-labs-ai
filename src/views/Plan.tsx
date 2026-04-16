/**
 * Plan — agentic planning module.
 *
 * Accepts natural-language input and applies typed SpecPatch operations
 * to the shared AppSpec. Every change is real and visible in Playground,
 * Build readiness checks, and Deploy.
 *
 * No disconnected document generation.
 * No "send to build" button that does nothing real.
 * No fake exported artifacts.
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  db,
  collection,
  addDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
  query,
  onSnapshot,
  getDocs,
  getDoc,
  orderBy,
  writeBatch,
  doc,
} from '../firebase';
import { chatWithLlm } from '../lib/llm';
import { useAppState } from '../context/AppStateContext';
import type { SpecPatch } from '../lib/specPatch';
import { isSpecPatch } from '../lib/specPatch';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { trackEvent } from '../lib/analytics';
import ReactMarkdown from 'react-markdown';
import {
  Send,
  Loader2,
  Sparkles,
  Layers,
  Code2,
  Rocket,
  CheckCircle2,
  AlertTriangle,
  Plus,
  RotateCcw,
  ArrowRight,
  History,
  Undo2,
} from 'lucide-react';

// ---------------------------------------------------------------------------
// System prompt — returns structured patch operations, not plain text
// ---------------------------------------------------------------------------
const PLAN_SYSTEM_PROMPT = `You are Yacht Labs Plan, a product architect that helps users define web apps.

Your job: convert product ideas into a structured AppSpec by returning typed SpecPatch objects only.

Rules:
1. Be decisive. Infer missing details rather than asking clarifying questions for every field.
2. Ask only when a missing detail would block route, data model, or core workflow design.
3. Always define routes, pages, and a primary workflow. Never leave structure empty.
4. Produce a real app spec — not a document, pitch deck, or generic description.
5. Keep the app focused. Optimize for a polished, believable MVP.
6. Never use placeholder text like "Lorem ipsum" or "coming soon" in spec fields.

Response format (always return valid JSON):
{
  "patches": [
    { "op": "set_metadata", "payload": { "name": "...", "summary": "..." } },
    { "op": "set_product", "payload": { "primaryWorkflow": "...", "targetUsers": ["..."] } },
    { "op": "add_page", "payload": { "id": "p1", "name": "Dashboard", "slug": "dashboard", "purpose": "Primary view", "sections": [] } }
  ]
}

Do not return markdown, prose, suggested actions, or any keys other than patches.

Supported patch ops:
- set_metadata: { name, slug, summary, category, tags }
- set_product: { targetUsers, coreJobs, primaryWorkflow, successCriteria, constraints }
- set_constraints: { requiresAuthentication, requiresDatabase, requiresPayments, ... }
- add_page: { id, name, slug, purpose, sections:[] }
- update_page: { pageId, changes }
- remove_page: { pageId }
- add_section: { pageId, section: { id, type, name, components:[], props:{} } }
- set_navigation: { primary: [{ label, href }] }
- set_design: { theme, brand: { primaryColor, fontFamily, density } }
- set_ui: { designMode } // designMode must be one of: default, stripe, linear, notion
- add_model: { id, name, tableName, fields:[{ name, type, required }], relations:[] }
- set_auth: { provider, oauthProviders, sessionStrategy, roles }
- add_flow: { id, name, trigger, steps, successState, errorState }
- add_integration: { id, provider, enabled, config:{}, requiredEnvVars:[] }
- set_build_target: { outputType, framework, styling, backendMode, qualityBar }

When you add pages, generate a nav entry for each in set_navigation.
Use only supported patch ops. If no changes are needed, return {"patches": []}.`;

// ---------------------------------------------------------------------------
// Message type stored in Firestore
// ---------------------------------------------------------------------------
interface PlanMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  patches?: SpecPatch[];
  status?: 'pending' | 'streaming' | 'completed' | 'failed';
  error?: string | null;
  timestamp: any;
}

interface PlanSession {
  id: string;
  projectId: string;
  status: 'active' | 'archived';
  createdAt?: any;
  updatedAt?: any;
  lastMessageAt?: any;
}

const isPermissionDenied = (err: unknown) =>
  String((err as any)?.message ?? '').toLowerCase().includes('insufficient permissions');

// ---------------------------------------------------------------------------
// Quick action chips shown before first message
// ---------------------------------------------------------------------------
const QUICK_ACTIONS = [
  { label: 'Define users & problem', prompt: 'Define the primary user persona, their core job to be done, and the main pain point this app solves.' },
  { label: 'Scope MVP pages', prompt: 'Scope the MVP to the minimum pages needed. Define each page name, purpose, and primary action.' },
  { label: 'Map primary workflow', prompt: 'Map the core user workflow: what triggers it, what steps it involves, and what success looks like.' },
  { label: 'Add data models', prompt: 'Define the core data models this app needs — names, key fields, and relationships.' },
];

export default function Plan({ profile }: { profile: any }) {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const { project, spec, patchSpecBatch, saving, versions, restoreVersion, undoLastChange } = useAppState();

  const [messages, setMessages] = useState<PlanMessage[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [isHydratingMessages, setIsHydratingMessages] = useState(false);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [realtimeUnavailable, setRealtimeUnavailable] = useState(false);
  const [suggestedActions, setSuggestedActions] = useState<string[]>([]);
  const [lastAppliedPatchSummary, setLastAppliedPatchSummary] = useState<string>('none');
  const scrollRef = useRef<HTMLDivElement>(null);

  const sessionDocPath = useMemo(
    () => (projectId ? `projects/${projectId}/planSessions/active` : null),
    [projectId],
  );

  const messagesPath = useMemo(
    () => (projectId && activeSessionId ? `projects/${projectId}/planSessions/${activeSessionId}/messages` : null),
    [projectId, activeSessionId],
  );

  useEffect(() => {
    let cancelled = false;
    const ensureActiveSession = async () => {
      if (!projectId || !sessionDocPath) return;
      setIsHydratingMessages(true);
      setSessionError(null);
      try {
        const sessionRef = doc(db, sessionDocPath);
        const existingSession = await getDoc(sessionRef);
        if (!existingSession.exists()) {
          const newSession: Omit<PlanSession, 'id'> = {
            projectId,
            status: 'active',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            lastMessageAt: serverTimestamp(),
          };
          await setDoc(sessionRef, newSession);
        }
        if (!cancelled) setActiveSessionId('active');
      } catch (err: any) {
        console.error('Failed to ensure active plan session:', err);
        if (!cancelled) {
          setSessionError(err?.message ?? 'Unable to initialize Plan session.');
          setRealtimeUnavailable(true);
          setIsHydratingMessages(false);
        }
      }
    };
    void ensureActiveSession();
    return () => {
      cancelled = true;
      setActiveSessionId(null);
    };
  }, [projectId, sessionDocPath]);

  // Subscribe to plan messages
  useEffect(() => {
    if (!messagesPath) return;
    setIsHydratingMessages(true);
    const q = query(collection(db, messagesPath), orderBy('timestamp', 'asc'));
    const unsub = onSnapshot(
      q,
      snap => {
        setMessages(snap.docs.map(d => ({ id: d.id, ...d.data() } as PlanMessage)));
        setIsHydratingMessages(false);
      },
      err => {
        if (isPermissionDenied(err)) setRealtimeUnavailable(true);
        setSessionError((err as any)?.message ?? 'Unable to load Plan messages.');
        setIsHydratingMessages(false);
      },
    );
    return () => unsub();
  }, [messagesPath]);

  // Auto-scroll
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, isThinking]);

  useEffect(() => {
    if (!spec?.readiness) return;
    const labels: Record<string, string> = {
      problem_defined: 'Define the core problem and pain point this app solves.',
      target_users_defined: 'Define the target users and key persona.',
      core_pages_defined: 'Add core MVP pages with name and purpose.',
      primary_workflow_defined: 'Describe the primary user workflow from trigger to success.',
      data_model_defined: 'Define the minimum viable data model and fields.',
      auth_decided: 'Decide whether auth is required and configure it.',
      design_direction_defined: 'Set design direction including brand tokens and typography.',
      integrations_decided: 'Decide and configure required integrations.',
      acceptance_criteria_defined: 'Write acceptance criteria for the MVP.',
    };
    const derived = spec.readiness.blockers.slice(0, 3).map(item => labels[item] ?? item);
    if (derived.length > 0) setSuggestedActions(prev => (prev.length > 0 ? prev : derived));
  }, [spec]);

  const handleSend = async (userMessage: string) => {
    if (!userMessage.trim() || !projectId || isThinking || !messagesPath || !activeSessionId) return;
    setIsThinking(true);
    setInput('');
    setSessionError(null);

    let assistantMessageRef: any = null;
    let assistantMessageFallbackId: string | null = null;
    const userMsg: Omit<PlanMessage, 'id'> = {
      role: 'user',
      content: userMessage,
      status: 'completed',
      timestamp: serverTimestamp(),
    };
    try {
      await addDoc(collection(db, messagesPath), userMsg);
      await updateDoc(doc(db, sessionDocPath!), {
        updatedAt: serverTimestamp(),
        lastMessageAt: serverTimestamp(),
      });
    } catch (err) {
      if (isPermissionDenied(err)) setRealtimeUnavailable(true);
      const failedUserId = `local-user-failed-${Date.now()}`;
      setMessages(prev => [...prev, { ...userMsg, id: failedUserId, status: 'failed', error: (err as any)?.message ?? 'Failed to persist user message.' }]);
      setSessionError((err as any)?.message ?? 'Failed to persist user message.');
      setIsThinking(false);
      return;
    }

    try {
      const streamingMessage: Omit<PlanMessage, 'id'> = {
        role: 'assistant',
        content: '',
        patches: [],
        status: 'streaming',
        timestamp: serverTimestamp(),
      };
      try {
        assistantMessageRef = await addDoc(collection(db, messagesPath), streamingMessage);
      } catch (err) {
        const fallbackId = `local-assistant-pending-${Date.now()}`;
        assistantMessageFallbackId = fallbackId;
        setMessages(prev => [...prev, { ...streamingMessage, id: fallbackId }]);
      }

      const contextMessages = [
        ...messages.slice(-10).map(m => ({ role: m.role === 'assistant' ? 'assistant' as const : 'user' as const, content: m.content })),
        { role: 'user' as const, content: `Current AppSpec:\n${JSON.stringify(spec, null, 2)}\n\nUser request:\n${userMessage}` },
      ];

      const raw = await chatWithLlm(contextMessages, PLAN_SYSTEM_PROMPT);

      // Parse the JSON response
      let parsed: { patches?: SpecPatch[] };
      try {
        const jsonStr = raw.match(/```json\s*([\s\S]*?)```/i)?.[1] ?? raw.match(/\{[\s\S]*\}/)?.[0] ?? raw;
        parsed = JSON.parse(jsonStr);
      } catch {
        parsed = { patches: [] };
      }
      const parsedPatches = (parsed.patches ?? []).filter(isSpecPatch);

      let persistedSpec = false;
      // Apply patches to AppSpec
      if (parsedPatches.length > 0 && spec) {
        try {
          await patchSpecBatch(parsedPatches, 'plan');
          setLastAppliedPatchSummary(`v${spec.version + 1}: ${parsedPatches.length} patch${parsedPatches.length > 1 ? 'es' : ''}`);
          persistedSpec = true;
          trackEvent('plan_spec_patched', { projectId, patchCount: parsedPatches.length });
        } catch (err: any) {
          console.error('Spec patch failed:', err);
          toast.error('Spec update failed', { description: err.message });
        }
      }

      setSuggestedActions([]);

      const assistantMsg: Omit<PlanMessage, 'id'> = {
        role: 'assistant',
        content: persistedSpec
          ? ((parsed.patches && parsed.patches.length > 0)
          ? `Applied ${parsed.patches.length} spec patch${parsed.patches.length > 1 ? 'es' : ''}.`
          : 'No spec changes were returned.')
          : 'I generated patches but could not persist them. Please retry.',
        patches: parsed.patches ?? [],
        status: 'completed',
        timestamp: serverTimestamp(),
      };
      if (assistantMessageRef) {
        await updateDoc(assistantMessageRef, {
          ...assistantMsg,
          updatedAt: serverTimestamp(),
          completedAt: serverTimestamp(),
        } as any);
      } else if (assistantMessageFallbackId) {
        const fallbackId = assistantMessageFallbackId;
        setMessages(prev => prev.map((m) => (m.id === fallbackId ? { ...m, ...assistantMsg, id: fallbackId } : m)));
      } else {
        await addDoc(collection(db, messagesPath), assistantMsg);
      }
      await updateDoc(doc(db, sessionDocPath!), {
        updatedAt: serverTimestamp(),
        lastMessageAt: serverTimestamp(),
      });
    } catch (err: any) {
      console.error('Plan turn failed:', err);
      const msg = err?.message ?? 'Please try again.';
      if (assistantMessageRef) {
        await updateDoc(assistantMessageRef, {
          role: 'assistant',
          content: 'Plan failed to respond. Please retry.',
          status: 'failed',
          error: msg,
          updatedAt: serverTimestamp(),
        });
      } else if (assistantMessageFallbackId) {
        setMessages(prev => prev.map((m) => (
          m.id === assistantMessageFallbackId
            ? { ...m, content: 'Plan failed to respond. Please retry.', status: 'failed', error: msg }
            : m
        )));
      }
      toast.error('Plan failed to respond', {
        description: msg.includes('MISSING_API_KEY')
          ? 'No API key configured. Check your server environment.'
          : msg,
      });
    } finally {
      setIsThinking(false);
    }
  };

  const handleClearChat = async () => {
    if (!projectId || !window.confirm('Clear this Plan conversation?')) return;
    if (!messagesPath || !sessionDocPath) return;
    const toastId = toast.loading('Clearing…');
    try {
      const q = query(collection(db, messagesPath));
      const snap = await getDocs(q);
      const batch = writeBatch(db);
      snap.docs.forEach(d => batch.delete(d.ref));
      await batch.commit();
      await updateDoc(doc(db, sessionDocPath), {
        updatedAt: serverTimestamp(),
        lastMessageAt: serverTimestamp(),
      });
      setSuggestedActions([]);
      toast.success('Conversation cleared', { id: toastId });
    } catch (err: any) {
      toast.error('Failed to clear', { id: toastId, description: err.message });
    }
  };

  const readiness = spec?.readiness;
  const readinessScore = project.readiness;
  const isReady = readiness && !readiness.blockers.length;
  const currentVersion = versions[0] ?? null;

  return (
    <div className="h-full min-h-0 flex flex-col bg-[#050505]">

      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 border-b border-[#1a1a1a] flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-[#001830] border border-[#0074D9]/20 rounded-lg flex items-center justify-center">
            <Sparkles size={15} className="text-[#0074D9]" />
          </div>
          <div>
            <h1 className="font-mono text-sm uppercase tracking-widest text-white">Plan</h1>
            <p className="text-[10px] text-[#444] font-mono">
              Describe your app · Plan builds the AppSpec · Playground edits it visually
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-[10px] font-mono text-[#555] uppercase tracking-widest">
            Version {currentVersion?.versionNumber ?? 0}
          </div>
          {saving && (
            <div className="flex items-center gap-1.5 text-[#555] text-[10px] font-mono">
              <Loader2 size={10} className="animate-spin" /> Saving…
            </div>
          )}
          {messages.length > 0 && (
            <button onClick={handleClearChat}
              className="text-[#444] hover:text-[#888] transition-colors text-[10px] font-mono uppercase tracking-widest flex items-center gap-1">
              <RotateCcw size={11} /> Clear
            </button>
          )}
        </div>
      </header>

      <div className="flex-1 overflow-hidden grid grid-cols-1 lg:grid-cols-[1fr_300px]">

        {/* Chat pane */}
        <div className="flex flex-col overflow-hidden border-r border-[#111]">
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-6">

            {/* Empty state */}
            {messages.length === 0 && !isThinking && !isHydratingMessages && (
              <div className="max-w-xl space-y-5 pt-4">
                <h2 className="text-xl font-mono uppercase tracking-tight text-white">
                  What are you building?
                </h2>
                <p className="text-[#555] text-sm leading-relaxed">
                  Describe your app idea. Plan will structure it into a real AppSpec — pages, workflows, data models, and design tokens — that flows directly into Playground and Build.
                </p>
                <div className="flex flex-wrap gap-2">
                  {QUICK_ACTIONS.map(a => (
                    <button key={a.label} onClick={() => setInput(a.prompt)}
                      className="px-3 py-1.5 bg-[#0d0d0d] border border-[#1a1a1a] rounded-full text-[10px] font-mono text-[#666] hover:text-white hover:border-[#2a2a2a] transition-all">
                      {a.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Messages */}
            {messages.map(msg => (
              <motion.div key={msg.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] space-y-1`}>
                  <span className="text-[9px] font-mono uppercase tracking-widest text-[#333] px-1">
                    {msg.role === 'user' ? 'You' : msg.role === 'assistant' ? 'Plan' : 'System'}
                  </span>
                  <div className={`px-4 py-3 rounded-xl ${
                    msg.role === 'user'
                      ? 'bg-white text-black text-sm'
                      : 'bg-[#0d0d0d] border border-[#1a1a1a] text-[#ccc] text-sm'
                  }`}>
                    {msg.role === 'assistant' ? (
                      <div className="prose prose-sm prose-invert max-w-none prose-p:text-[#ccc] prose-headings:text-white prose-a:text-[#0074D9]">
                        <ReactMarkdown>{msg.content}</ReactMarkdown>
                      </div>
                    ) : (
                      <p>{msg.content}</p>
                    )}
                  </div>
                  {/* Show patch count if any were applied */}
                  {msg.role === 'assistant' && msg.patches && msg.patches.length > 0 && (
                    <p className="text-[9px] font-mono text-[#0074D9] px-1">
                      ✓ {msg.patches.length} spec update{msg.patches.length !== 1 ? 's' : ''} applied
                    </p>
                  )}
                  {msg.status === 'failed' && (
                    <p className="text-[9px] font-mono text-rose-500 px-1">
                      ⚠ Failed: {msg.error ?? 'Unknown failure'}
                    </p>
                  )}
                </div>
              </motion.div>
            ))}

            {isHydratingMessages && (
              <div className="flex items-center gap-2 text-[#444]">
                <Loader2 size={14} className="animate-spin" />
                <span className="text-[10px] font-mono uppercase tracking-widest">Loading persisted thread…</span>
              </div>
            )}

            {isThinking && (
              <div className="flex items-center gap-2 text-[#444]">
                <Loader2 size={14} className="animate-spin" />
                <span className="text-[10px] font-mono uppercase tracking-widest">Thinking…</span>
              </div>
            )}

            {sessionError && (
              <div className="text-[10px] font-mono text-rose-500 uppercase tracking-widest">
                Persistence error: {sessionError}
              </div>
            )}
          </div>

          {/* Input */}
          <div className="p-4 border-t border-[#111] space-y-2 flex-shrink-0">
            <form onSubmit={e => { e.preventDefault(); handleSend(input); }}
              className="flex gap-2">
              <input
                value={input}
                onChange={e => setInput(e.target.value)}
                placeholder="Describe your app or ask Plan to refine it…"
                className="flex-1 bg-[#0d0d0d] border border-[#1a1a1a] rounded-lg px-4 py-3 text-sm text-white placeholder-[#333] focus:outline-none focus:border-[#2a2a2a] font-mono transition-colors"
              />
              <button type="submit" disabled={!input.trim() || isThinking}
                className="w-10 h-10 bg-white rounded-lg flex items-center justify-center hover:bg-zinc-200 transition-colors disabled:opacity-30 flex-shrink-0">
                <Send size={15} className="text-black" />
              </button>
            </form>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_ACTIONS.map(a => (
                <button key={a.label} onClick={() => handleSend(a.prompt)} disabled={isThinking}
                  className="px-2.5 py-1 bg-[#0d0d0d] border border-[#111] rounded-full text-[9px] font-mono text-[#444] hover:text-[#888] hover:border-[#1a1a1a] transition-all disabled:opacity-30">
                  {a.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right panel — spec snapshot + actions */}
        <aside className="overflow-y-auto p-5 space-y-4 bg-[#030303]">

          {/* Readiness */}
          <div className="rounded-xl border border-[#111] bg-[#0a0a0a] p-4">
            <p className="text-[10px] font-mono uppercase tracking-widest text-[#444] mb-3">Readiness</p>
            {!spec ? (
              <p className="text-[10px] text-[#333] font-mono">Spec is initializing…</p>
            ) : (
              <div className="space-y-1.5">
                {[
                  { label: 'Core pages', ok: readiness?.hasPages },
                  { label: 'Navigation', ok: readiness?.hasNavigation },
                  { label: 'Primary workflow', ok: readiness?.hasPrimaryFlow },
                  { label: 'Core content', ok: readiness?.hasCoreContent },
                  { label: 'Data model', ok: readiness?.hasRequiredDataModel },
                  { label: 'Auth configured', ok: readiness?.hasAuthConfigured },
                  { label: 'Integrations configured', ok: readiness?.hasIntegrationConfig },
                ].map(row => (
                  <div key={row.label} className="flex items-center gap-2">
                    {row.ok
                      ? <CheckCircle2 size={10} className="text-emerald-500 flex-shrink-0" />
                      : <div className="w-2.5 h-2.5 rounded-full border border-[#2a2a2a] flex-shrink-0" />}
                    <span className={`text-[10px] font-mono ${row.ok ? 'text-[#888]' : 'text-[#333]'}`}>{row.label}</span>
                  </div>
                ))}
              </div>
            )}
            {spec && (
              <p className="mt-3 text-[10px] text-[#666] font-mono">
                Score: {readiness?.score ?? 0}%
              </p>
            )}
            {readiness?.blockers && readiness.blockers.length > 0 && (
              <div className="mt-3 space-y-1">
                {readiness.blockers.slice(0, 3).map(b => (
                  <div key={b} className="flex items-start gap-1.5">
                    <AlertTriangle size={9} className="text-amber-500 flex-shrink-0 mt-0.5" />
                    <span className="text-[9px] text-amber-600 leading-snug">{b}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {process.env.NODE_ENV !== 'production' && (
            <div className="rounded-xl border border-[#1a1a1a] bg-[#080808] p-4 space-y-1.5">
              <p className="text-[10px] font-mono uppercase tracking-widest text-[#666]">Plan Debug</p>
              <p className="text-[10px] font-mono text-[#555]">appSpec exists: {String(Boolean(spec))}</p>
              <p className="text-[10px] font-mono text-[#555]">appSpec version: {spec?.version ?? 0}</p>
              <p className="text-[10px] font-mono text-[#555]">last spec updated at: {spec?.updatedAt ?? 'n/a'}</p>
              <p className="text-[10px] font-mono text-[#555]">readiness score: {spec?.readiness.score ?? 0}%</p>
              <p className="text-[10px] font-mono text-[#555]">
                readiness blockers: {(spec?.readiness.blockers ?? []).join(', ') || 'none'}
              </p>
              <p className="text-[10px] font-mono text-[#555]">last Plan patch applied: {lastAppliedPatchSummary}</p>
            </div>
          )}

          {/* Spec snapshot */}
          {spec && (
            <div className="rounded-xl border border-[#111] bg-[#0a0a0a] p-4 space-y-3">
              <p className="text-[10px] font-mono uppercase tracking-widest text-[#444]">App</p>
              {spec.meta.name && <p className="text-sm text-white font-mono">{spec.meta.name}</p>}
              {spec.meta.summary && <p className="text-[10px] text-[#666] leading-relaxed">{spec.meta.summary}</p>}
              {spec.product.primaryWorkflow && (
                <div>
                  <p className="text-[9px] font-mono uppercase text-[#333] mb-0.5">Workflow</p>
                  <p className="text-[10px] text-[#666]">{spec.product.primaryWorkflow}</p>
                </div>
              )}
              {spec.structure.pages.length > 0 && (
                <div>
                  <p className="text-[9px] font-mono uppercase text-[#333] mb-1">Pages ({spec.structure.pages.length})</p>
                  <ul className="space-y-0.5">
                    {spec.structure.pages.slice(0, 6).map(p => (
                      <li key={p.id} className="text-[10px] text-[#555] font-mono">/{p.slug}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* Suggested actions */}
          {suggestedActions.length > 0 && (
            <div className="rounded-xl border border-[#111] bg-[#0a0a0a] p-4 space-y-2">
              <p className="text-[10px] font-mono uppercase tracking-widest text-[#444]">Suggested</p>
              {suggestedActions.map(a => (
                <button key={a} onClick={() => handleSend(a)} disabled={isThinking}
                  className="w-full text-left text-[10px] text-[#666] bg-[#0d0d0d] hover:bg-[#111] border border-[#111] rounded-lg px-3 py-2 transition-all disabled:opacity-40 font-mono">
                  {a}
                </button>
              ))}
            </div>
          )}

          {/* Version history */}
          <div className="rounded-xl border border-[#111] bg-[#0a0a0a] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-mono uppercase tracking-widest text-[#444] flex items-center gap-1.5">
                <History size={11} /> History
              </p>
              <button
                onClick={() => undoLastChange().catch((err) => toast.error('Undo failed', { description: err.message }))}
                disabled={versions.length < 2}
                className="text-[9px] font-mono uppercase tracking-widest text-[#666] hover:text-white disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-1"
              >
                <Undo2 size={10} /> Undo
              </button>
            </div>
            {versions.length === 0 ? (
              <p className="text-[10px] text-[#333] font-mono">No versions yet.</p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {versions.map((version) => (
                  <div key={version.id} className="rounded-lg border border-[#141414] bg-[#090909] p-2.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[10px] font-mono text-white">
                        v{version.versionNumber} · {version.source.patchType}
                      </p>
                      <button
                        onClick={() => restoreVersion(version.id).then(() => toast.success(`Restored v${version.versionNumber}`)).catch((err) => toast.error('Restore failed', { description: err.message }))}
                        disabled={version.id === currentVersion?.id}
                        className="text-[9px] text-[#0074D9] hover:text-[#49a6ff] disabled:text-[#333] disabled:cursor-not-allowed font-mono uppercase tracking-widest"
                      >
                        Restore
                      </button>
                    </div>
                    <p className="text-[9px] text-[#444]">{new Date(version.createdAt).toLocaleString()}</p>
                    <p className="text-[9px] text-[#666] leading-snug">{version.source.planSummary}</p>
                    <p className="text-[9px] text-[#555]">
                      Δ spec: {version.diffSummary.changedSpecPaths.slice(0, 3).join(', ') || 'none'}
                    </p>
                    {!!version.diffSummary.changedFiles.length && (
                      <p className="text-[9px] text-[#555]">
                        Files: {version.diffSummary.changedFiles.slice(0, 2).join(', ')}
                      </p>
                    )}
                    {(version.diffSummary.addedRoutes.length > 0 || version.diffSummary.removedRoutes.length > 0) && (
                      <p className="text-[9px] text-[#555]">
                        Routes +{version.diffSummary.addedRoutes.length} / -{version.diffSummary.removedRoutes.length}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Module navigation */}
          <div className="rounded-xl border border-[#111] bg-[#0a0a0a] p-4 space-y-2">
            <p className="text-[10px] font-mono uppercase tracking-widest text-[#444] mb-3">Next steps</p>
            <Link to={`/studio/${projectId}/playground`}
              className="flex items-center justify-between w-full px-3 py-2 bg-[#0d0d0d] hover:bg-[#111] border border-[#111] rounded-lg transition-all text-[10px] font-mono text-[#666] hover:text-white">
              <span className="flex items-center gap-2"><Layers size={11} /> Edit in Playground</span>
              <ArrowRight size={10} />
            </Link>
            <Link to={`/studio/${projectId}/build`}
              className={`flex items-center justify-between w-full px-3 py-2 bg-[#0d0d0d] border border-[#111] rounded-lg transition-all text-[10px] font-mono ${isReady ? 'hover:bg-[#111] text-[#666] hover:text-white' : 'opacity-40 cursor-not-allowed pointer-events-none text-[#333]'}`}>
              <span className="flex items-center gap-2"><Code2 size={11} /> Build App</span>
              {isReady ? <ArrowRight size={10} /> : <AlertTriangle size={10} />}
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
