import React, { useState, useCallback, useEffect, useRef, useReducer } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { createPortal } from 'react-dom';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  Monitor, Smartphone, Zap, ChevronDown, Plus,
  ChevronRight,
  Layers, LayoutDashboard, MousePointer2, Check,
  RotateCcw, RotateCw, Sun, Moon, Save, Code2,
  Bookmark, Pin, PinOff, History, Trash2,
} from 'lucide-react';

import type { UISchema, SchemaComponent, PaletteKey, ThemeKey, ComponentType } from '../lib/playgroundSchema';
import { normalizeDesignMode, type DesignMode } from '../lib/design-matrix';
import { SAAS_SCHEMA, DASHBOARD_SCHEMA, setAtPath, createDefaultComponent, gid } from '../lib/playgroundSchema';
import { processCommand } from '../lib/aiCommandHandler';
import { useAppState } from '../context/AppStateContext';
import { collection, db, doc, onSnapshot, orderBy, query } from '../firebase';
import type { ProjectCheckpoint, ProjectSpecVersion } from '../lib/appSpec';
import { CHECKPOINTS_COLLECTION, SPEC_VERSIONS_COLLECTION } from '../lib/appSpec';
import {
  createCheckpoint,
  deleteCheckpoint,
  renameCheckpoint,
  restoreCheckpoint,
  setCheckpointPinned,
} from '../lib/projectCheckpoints';
import { toast } from 'sonner';

import SchemaRenderer from '../components/playground/SchemaRenderer';
import CommandBar, { QuickCommandChips } from '../components/playground/CommandBar';
import PropertiesPanel from '../components/playground/PropertiesPanel';

// Deep clone via JSON
function clone<T>(x: T): T {
  return JSON.parse(JSON.stringify(x));
}

// ---------------------------------------------------------------------------
// Undo / redo reducer
// ---------------------------------------------------------------------------

interface SchemaState {
  past: UISchema[];
  present: UISchema;
  future: UISchema[];
}

type SchemaAction =
  | { type: 'SET'; schema: UISchema }
  | { type: 'UPDATE'; updater: (prev: UISchema) => UISchema }
  | { type: 'UNDO' }
  | { type: 'REDO' };

function schemaReducer(state: SchemaState, action: SchemaAction): SchemaState {
  switch (action.type) {
    case 'SET':
      return {
        past: [...state.past.slice(-49), state.present],
        present: action.schema,
        future: [],
      };
    case 'UPDATE': {
      const next = action.updater(state.present);
      if (next === state.present) return state;
      return {
        past: [...state.past.slice(-49), state.present],
        present: next,
        future: [],
      };
    }
    case 'UNDO':
      if (state.past.length === 0) return state;
      return {
        past: state.past.slice(0, -1),
        present: state.past[state.past.length - 1],
        future: [state.present, ...state.future.slice(0, 49)],
      };
    case 'REDO':
      if (state.future.length === 0) return state;
      return {
        past: [...state.past.slice(-49), state.present],
        present: state.future[0],
        future: state.future.slice(1),
      };
    default:
      return state;
  }
}

// ---------------------------------------------------------------------------
// Template picker
// ---------------------------------------------------------------------------
const TEMPLATES = [
  { label: 'SaaS Landing', icon: Layers, schema: SAAS_SCHEMA },
  { label: 'Dashboard', icon: LayoutDashboard, schema: DASHBOARD_SCHEMA },
];

// ---------------------------------------------------------------------------
// Palette swatch colours (for the picker dots)
// ---------------------------------------------------------------------------
const PALETTE_COLORS: { key: PaletteKey; hex: string }[] = [
  { key: 'indigo', hex: '#4F46E5' },
  { key: 'violet', hex: '#7C3AED' },
  { key: 'emerald', hex: '#059669' },
  { key: 'rose', hex: '#E11D48' },
  { key: 'amber', hex: '#D97706' },
];

// ---------------------------------------------------------------------------
// Add-section component types grouped by category
// ---------------------------------------------------------------------------
const ADD_SECTION_GROUPS: { label: string; types: ComponentType[] }[] = [
  { label: 'Marketing', types: ['Navbar', 'Hero', 'Features', 'Stats', 'Testimonials', 'CTA', 'Footer'] },
  { label: 'Commerce', types: ['Pricing'] },
  { label: 'App', types: ['DashboardHeader', 'MetricCards', 'DataTable'] },
  { label: 'Auth & Forms', types: ['LoginForm', 'ContactForm'] },
];

// ---------------------------------------------------------------------------
// Browser chrome frame (desktop)
// ---------------------------------------------------------------------------
function BrowserFrame({ url }: { url: string }) {
  return (
    <div className="flex items-center gap-2 bg-[#f0f0f0] border-b border-gray-200 px-3 py-2 rounded-t-xl">
      <div className="flex items-center gap-1.5">
        <div className="w-3 h-3 rounded-full bg-red-400" />
        <div className="w-3 h-3 rounded-full bg-amber-400" />
        <div className="w-3 h-3 rounded-full bg-emerald-400" />
      </div>
      <div className="flex-1 mx-2">
        <div className="bg-white border border-gray-200 rounded-md px-3 py-1 text-xs text-gray-400 font-mono text-center max-w-sm mx-auto">
          {url}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Phone frame (mobile)
// ---------------------------------------------------------------------------
function PhoneFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative mx-auto" style={{ width: 375 }}>
      {/* Outer phone bezel */}
      <div className="bg-gray-900 rounded-[2.5rem] p-2.5 shadow-2xl">
        {/* Inner screen */}
        <div className="bg-white rounded-[2rem] overflow-hidden relative" style={{ height: 700 }}>
          {/* Status bar */}
          <div className="bg-white px-6 py-2 flex items-center justify-between">
            <span className="text-[11px] font-semibold text-gray-900">9:41</span>
            <div className="flex items-center gap-1">
              <div className="flex gap-0.5">
                {[3, 4, 5, 6].map((h) => (
                  <div key={h} className="w-0.5 bg-gray-900 rounded-full" style={{ height: h }} />
                ))}
              </div>
              <div className="w-4 h-2.5 border border-gray-900 rounded-sm ml-1 relative">
                <div className="absolute inset-0.5 right-1 bg-gray-900 rounded-[1px]" />
              </div>
            </div>
          </div>
          {/* Content */}
          <div className="overflow-y-auto" style={{ height: 'calc(100% - 36px)' }}>
            {children}
          </div>
        </div>
        {/* Home bar */}
        <div className="mt-2 mx-auto w-24 h-1 bg-white/30 rounded-full" />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Onboarding hint that fades after first interaction
// ---------------------------------------------------------------------------
function OnboardingHint({ show }: { show: boolean }) {
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ delay: 1, duration: 0.4 }}
          className="absolute top-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 bg-gray-900/90 backdrop-blur-sm border border-white/10 rounded-full px-4 py-2 shadow-xl pointer-events-none"
        >
          <MousePointer2 size={13} className="text-indigo-400" />
          <span className="text-xs text-white/70">Click any text to edit  ·  Type a command above to transform</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ---------------------------------------------------------------------------
// Derive UISchema from AppSpec structure pages (for seeding on open)
// ---------------------------------------------------------------------------
function specPagesToUISchema(spec: any, fallback: UISchema): UISchema {
  if (!spec?.pages?.length) return fallback;
  return {
    name: spec.meta?.name ?? fallback.name,
    activePageIndex: 0,
    theme: spec.ui?.theme === 'dark' ? 'dark' : 'light',
    palette: 'indigo',
    designMode: normalizeDesignMode(spec.ui?.designMode),
    pages: spec.structure.pages.map((p: any) => ({
      id: p.id ?? gid(),
      name: p.name ?? 'Page',
      components: (p.sections ?? []).flatMap((s: any) =>
        (s.components ?? []).map((c: any) => ({
          id: c.id ?? gid(),
          type: c.type ?? 'Hero',
          props: c.props ?? {},
        }))
      ),
    })),
  };
}

// ---------------------------------------------------------------------------
// Convert UISchema back to spec patches for autosave
// ---------------------------------------------------------------------------
function uiSchemaToSpecPatches(schema: UISchema): any[] {
  return [
    {
      op: 'set_design',
      payload: { theme: schema.theme },
    },
    {
      op: 'set_ui',
      payload: { designMode: normalizeDesignMode(schema.designMode) },
    },
    // Sync page names if they've changed
    ...schema.pages.map((p, i) => ({
      op: 'update_page',
      payload: { pageId: p.id, changes: { name: p.name } },
    })),
  }));

  const navigationPrimary = pages.map((page) => ({
    label: page.name,
    href: `/${page.slug}`,
  }));

  return [
    { ui: { theme: schema.theme } },
    { pages, navigation: { primary: navigationPrimary } },
  ];
}

// ---------------------------------------------------------------------------
// Main Playground component
// ---------------------------------------------------------------------------
export default function Playground() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const { project, spec, patchSpecBatch, saving } = useAppState();

  const [state, dispatch] = useReducer(schemaReducer, {
    past: [],
    present: clone(SAAS_SCHEMA),
    future: [],
  });
  const schema = state.present;
  const canUndo = state.past.length > 0;
  const canRedo = state.future.length > 0;

  const [viewMode, setViewMode] = useState<'desktop' | 'mobile'>('desktop');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [aiProcessing, setAiProcessing] = useState(false);
  const [lastMessage, setLastMessage] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(true);
  const [activeTemplate, setActiveTemplate] = useState(0);
  const [showTemplateMenu, setShowTemplateMenu] = useState(false);
  const [showAddSection, setShowAddSection] = useState(false);
  const DESIGN_MODES: DesignMode[] = ['stripe', 'linear', 'notion'];
  const [specSeeded, setSpecSeeded] = useState(false);
  const [versions, setVersions] = useState<ProjectSpecVersion[]>([]);
  const [checkpoints, setCheckpoints] = useState<ProjectCheckpoint[]>([]);
  const lastMsgTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autosaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSyncedSpecVersion = useRef<number | null>(null);
  const addSectionTriggerRef = useRef<HTMLButtonElement | null>(null);
  const addSectionMenuRef = useRef<HTMLDivElement | null>(null);
  const canOpenPlayground = Boolean(spec);

  // Keep the editor synced to the canonical spec state.
  useEffect(() => {
    if (!specSeeded && spec) {
      const seeded = specPagesToUISchema(spec, clone(SAAS_SCHEMA));
      // Only replace if the spec has real pages (avoid overwriting user's work with blank)
      if (spec.pages?.length > 0) {
        dispatch({ type: 'SET', schema: seeded });
      }
      setSpecSeeded(true);
    }

    if (lastSyncedSpecVersion.current === spec.version) return;

    const seeded = specPagesToUISchema(spec, clone(SAAS_SCHEMA));
    if (spec.structure?.pages?.length > 0) {
      dispatch({ type: 'SET', schema: seeded });
    }

    lastSyncedSpecVersion.current = spec.version;
    setSpecSeeded(true);
  }, [spec]);

  // Autosave UISchema to AppSpec (debounced 2s after last change)
  useEffect(() => {
    if (!specSeeded || !spec || !patchSpecBatch) return;
    if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    autosaveTimer.current = setTimeout(() => {
      const patches = uiSchemaToSpecPatches(schema);
      if (patches.length > 0) {
        patchSpecBatch(patches as any, 'playground').catch(err =>
          console.error('[Playground] autosave failed:', err)
        );
      }
    }, 2000);
    return () => { if (autosaveTimer.current) clearTimeout(autosaveTimer.current); };
  }, [schema, specSeeded]);

  useEffect(() => {
    if (!projectId) return;
    const q = query(collection(db, SPEC_VERSIONS_COLLECTION(projectId)), orderBy('versionNumber', 'desc'));
    const unsubscribe = onSnapshot(q, (snap) => {
      setVersions(snap.docs.map((item) => ({ id: item.id, ...(item.data() as Omit<ProjectSpecVersion, 'id'>) })));
    });
    return () => unsubscribe();
  }, [projectId]);

  useEffect(() => {
    if (!projectId) return;
    const q = query(collection(db, CHECKPOINTS_COLLECTION(projectId)), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snap) => {
      setCheckpoints(snap.docs.map((item) => ({ id: item.id, ...(item.data() as Omit<ProjectCheckpoint, 'id'>) })));
    });
    return () => unsubscribe();
  }, [projectId]);

  // Hide hint after 8s or first interaction
  useEffect(() => {
    const t = setTimeout(() => setShowHint(false), 8000);
    return () => clearTimeout(t);
  }, []);

  const positionAddSectionMenu = useCallback(() => {
    if (!addSectionTriggerRef.current) return;
    const rect = addSectionTriggerRef.current.getBoundingClientRect();
    const offset = 6;
    const topSpace = rect.top;
    const bottomSpace = window.innerHeight - rect.bottom;
    const shouldOpenTop = bottomSpace < 220 && topSpace > bottomSpace + 120;

    setAddSectionPlacement(shouldOpenTop ? 'top' : 'bottom');
    setAddSectionAnchor({
      top: shouldOpenTop ? rect.top - offset : rect.bottom + offset,
      left: rect.right,
    });
  }, []);

  useEffect(() => {
    if (!showAddSection) return;
    positionAddSectionMenu();

    const handleResizeOrScroll = () => positionAddSectionMenu();
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (addSectionTriggerRef.current?.contains(target)) return;
      if (addSectionMenuRef.current?.contains(target)) return;
      setShowAddSection(false);
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowAddSection(false);
    };

    window.addEventListener('resize', handleResizeOrScroll);
    window.addEventListener('scroll', handleResizeOrScroll, true);
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleEscape);

    return () => {
      window.removeEventListener('resize', handleResizeOrScroll);
      window.removeEventListener('scroll', handleResizeOrScroll, true);
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [positionAddSectionMenu, showAddSection]);


  const hideHint = useCallback(() => setShowHint(false), []);

  // ---------------------------------------------------------------------------
  // Keyboard shortcuts: Ctrl/Cmd + Z = undo, Ctrl/Cmd + Shift+Z or Y = redo
  // ---------------------------------------------------------------------------
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      if (e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        dispatch({ type: 'UNDO' });
      } else if ((e.key === 'z' && e.shiftKey) || e.key === 'y') {
        e.preventDefault();
        dispatch({ type: 'REDO' });
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  // ---------------------------------------------------------------------------
  // Update a single component's prop
  // ---------------------------------------------------------------------------
  const updateComponentProp = useCallback(
    (componentId: string, path: string, value: string) => {
      hideHint();
      dispatch({
        type: 'UPDATE',
        updater: (prev) => {
          const next = clone(prev);
          const page = next.pages[next.activePageIndex];
          if (!page) return prev;
          const comp = page.components.find((c: SchemaComponent) => c.id === componentId);
          if (!comp) return prev;
          try {
            const parsed = JSON.parse(value);
            if (Array.isArray(parsed)) {
              comp.props = setAtPath(comp.props, path, parsed);
              return next;
            }
          } catch {
            // not JSON — treat as plain string
          }
          comp.props = setAtPath(comp.props, path, value);
          return next;
        },
      });
    },
    [hideHint]
  );

  // ---------------------------------------------------------------------------
  // Delete a component
  // ---------------------------------------------------------------------------
  const deleteComponent = useCallback((componentId: string) => {
    dispatch({
      type: 'UPDATE',
      updater: (prev) => {
        const next = clone(prev);
        const page = next.pages[next.activePageIndex];
        if (!page) return prev;
        page.components = page.components.filter((c: SchemaComponent) => c.id !== componentId);
        return next;
      },
    });
    setSelectedId(null);
  }, []);

  // ---------------------------------------------------------------------------
  // Move a component up or down
  // ---------------------------------------------------------------------------
  const moveComponent = useCallback((componentId: string, direction: 'up' | 'down') => {
    dispatch({
      type: 'UPDATE',
      updater: (prev) => {
        const next = clone(prev);
        const page = next.pages[next.activePageIndex];
        if (!page) return prev;
        const idx = page.components.findIndex((c: SchemaComponent) => c.id === componentId);
        if (idx < 0) return prev;
        const newIdx = direction === 'up' ? idx - 1 : idx + 1;
        if (newIdx < 0 || newIdx >= page.components.length) return prev;
        const [removed] = page.components.splice(idx, 1);
        page.components.splice(newIdx, 0, removed);
        return next;
      },
    });
  }, []);

  // ---------------------------------------------------------------------------
  // Add a new section at the bottom of the current page
  // ---------------------------------------------------------------------------
  const addSection = useCallback((type: ComponentType) => {
    hideHint();
    setShowAddSection(false);
    dispatch({
      type: 'UPDATE',
      updater: (prev) => {
        const next = clone(prev);
        const page = next.pages[next.activePageIndex];
        if (!page) return prev;
        page.components.push(createDefaultComponent(type));
        return next;
      },
    });
  }, [hideHint]);

  // ---------------------------------------------------------------------------
  // Change palette or theme
  // ---------------------------------------------------------------------------
  const setPalette = useCallback((palette: PaletteKey) => {
    dispatch({ type: 'UPDATE', updater: (prev) => ({ ...prev, palette }) });
  }, []);

  const toggleTheme = useCallback(() => {
    dispatch({
      type: 'UPDATE',
      updater: (prev) => ({ ...prev, theme: prev.theme === 'light' ? 'dark' : 'light' as ThemeKey }),
    });
  }, []);

  // ---------------------------------------------------------------------------
  // AI command handler
  // ---------------------------------------------------------------------------
  const handleAiCommand = useCallback(
    (command: string) => {
      hideHint();
      setAiProcessing(true);
      setLastMessage(null);

      // Simulate ~600ms AI latency
      setTimeout(() => {
        const { schema: nextSchema, message } = processCommand(command, schema);
        dispatch({ type: 'SET', schema: nextSchema });
        setSelectedId(null);
        setAiProcessing(false);
        setLastMessage(message);
        if (lastMsgTimer.current) clearTimeout(lastMsgTimer.current);
        lastMsgTimer.current = setTimeout(() => setLastMessage(null), 4000);
      }, 600);
    },
    [schema, hideHint]
  );

  // ---------------------------------------------------------------------------
  // Template switch
  // ---------------------------------------------------------------------------
  const switchTemplate = useCallback((idx: number) => {
    setActiveTemplate(idx);
    /**
     * Bug guard:
     * Template fallback is forbidden after project initialization.
     * Replacing editor state with Acme templates caused project-scoped spec loss.
     * We keep the picker stateful for future explicit migrations, but no-op here.
     */
    setSelectedId(null);
    setShowTemplateMenu(false);
  }, []);

  // ---------------------------------------------------------------------------
  // Page switch
  // ---------------------------------------------------------------------------
  const switchPage = useCallback((pageIdx: number) => {
    dispatch({ type: 'UPDATE', updater: (prev) => ({ ...prev, activePageIndex: pageIdx }) });
    setSelectedId(null);
  }, []);

  const sortedCheckpoints = [...checkpoints].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  const handleSaveCheckpoint = useCallback(
    async (version: ProjectSpecVersion) => {
      if (!projectId) return;
      const name = window.prompt('Checkpoint name', `Milestone v${version.versionNumber}`);
      if (!name || !name.trim()) return;
      const description = window.prompt('Description (optional)', '') ?? '';
      await createCheckpoint({
        projectId,
        versionId: version.id,
        versionNumber: version.versionNumber,
        name,
        description,
      });
      toast.success(`Saved checkpoint "${name.trim()}"`);
    },
    [projectId],
  );

  const handleSaveCurrentCheckpoint = useCallback(async () => {
    if (!spec || !projectId) return;
    const currentVersion = versions.find((v) => v.versionNumber === spec.version);
    if (!currentVersion) {
      toast.error('Current version is still syncing. Try again in a moment.');
      return;
    }
    await handleSaveCheckpoint(currentVersion);
  }, [handleSaveCheckpoint, projectId, spec, versions]);

  const handleRestoreCheckpoint = useCallback(
    async (checkpoint: ProjectCheckpoint) => {
      if (!projectId) return;
      await restoreCheckpoint(projectId, checkpoint);
      toast.success(`Restored checkpoint "${checkpoint.name}" as a new version`);
    },
    [projectId],
  );

  // ---------------------------------------------------------------------------
  // Selected component (for PropertiesPanel)
  // ---------------------------------------------------------------------------
  const selectedComponent = selectedId
    ? schema.pages[schema.activePageIndex]?.components.find((c) => c.id === selectedId) ?? null
    : null;

  const appSlug = schema.name.toLowerCase().replace(/[^a-z0-9]/g, '-');
  const appUrl = `${appSlug}.yacht-labs.app`;

  if (!canOpenPlayground) {
    return (
      <div className="h-full bg-[#050505] flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-[#0a0a0a] border border-[#1a1a1a] rounded-xl p-6 text-center">
          <div className="flex items-center justify-center gap-2 text-amber-400 mb-3">
            <AlertTriangle size={14} />
            <span className="text-xs font-mono uppercase tracking-widest">Playground locked</span>
          </div>
          <p className="text-sm font-mono text-[#888] mb-4">
            Create and save an AppSpec in Plan before opening Playground.
          </p>
          <Link
            to={`/studio/${projectId}/plan`}
            className="inline-flex items-center gap-2 px-4 py-2 bg-white text-black rounded-lg font-mono uppercase text-xs tracking-widest hover:bg-zinc-200 transition-colors"
          >
            Open Plan
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full min-h-0 bg-[#050505] overflow-hidden">
      {/* ------------------------------------------------------------------ */}
      {/* Top bar */}
      {/* ------------------------------------------------------------------ */}
      <div className="h-12 shrink-0 bg-[#080808] border-b border-[#1a1a1a] flex items-center gap-2 px-4">
        {/* Logo */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="grid grid-cols-3 gap-0.5 w-4 h-4">
            {[...Array(9)].map((_, i) => (
              <div key={i} className={`rounded-[1px] ${i % 2 === 0 ? 'bg-white' : 'bg-[#333]'}`} />
            ))}
          </div>
          <span className="font-mono text-xs uppercase tracking-widest text-white font-semibold hidden sm:block">
            Playground
          </span>
        </div>

        <div className="w-px h-5 bg-[#1e1e1e]" />

        {/* Template picker */}
        <div className="relative shrink-0">
          <button
            onClick={() => setShowTemplateMenu((v) => !v)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-[#111] hover:bg-[#1a1a1a] border border-[#222] rounded-lg text-xs text-white transition-colors"
          >
            {React.createElement(TEMPLATES[activeTemplate].icon, { size: 12, className: 'text-indigo-400' })}
            <span className="font-medium">{TEMPLATES[activeTemplate].label}</span>
            <ChevronDown size={11} className="text-[#555]" />
          </button>
          <AnimatePresence>
            {showTemplateMenu && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.12 }}
                className="absolute top-full mt-1 left-0 bg-[#111] border border-[#222] rounded-xl shadow-2xl z-50 overflow-hidden min-w-[140px]"
              >
                {TEMPLATES.map((t, i) => (
                  <button
                    key={i}
                    onClick={() => switchTemplate(i)}
                    className="w-full flex items-center gap-2 px-3 py-2.5 text-xs text-[#aaa] hover:bg-[#1a1a1a] hover:text-white transition-colors"
                  >
                    {React.createElement(t.icon, { size: 12, className: 'text-indigo-400' })}
                    {t.label}
                    {activeTemplate === i && <Check size={11} className="ml-auto text-indigo-400" />}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Page tabs */}
        <div className="flex items-center gap-1 shrink-0">
          {schema.pages.map((page, i) => (
            <button
              key={page.id}
              onClick={() => switchPage(i)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${schema.activePageIndex === i
                  ? 'bg-[#1a1a1a] text-white border border-[#2a2a2a]'
                  : 'text-[#555] hover:text-[#aaa] hover:bg-[#111]'
                }`}
            >
              {page.name}
            </button>
          ))}
        </div>

        <div className="w-px h-5 bg-[#1e1e1e]" />

        {/* Command bar — flex-1 center */}
        <div className="flex-1 flex items-center justify-center min-w-0">
          <CommandBar
            onSubmit={handleAiCommand}
            isProcessing={aiProcessing}
            lastMessage={lastMessage}
          />
        </div>

        <div className="w-px h-5 bg-[#1e1e1e]" />

        {/* Design mode + palette */}
        <div className="flex items-center gap-1.5 shrink-0 mr-1">
          {DESIGN_MODES.map((mode) => (
            <button
              key={mode}
              onClick={() => dispatch({ type: 'UPDATE', updater: (prev) => ({ ...prev, designMode: mode }) })}
              className={`px-2 py-1 rounded-md text-[11px] border transition-colors ${schema.designMode === mode
                ? 'bg-indigo-500/20 border-indigo-400/60 text-indigo-200'
                : 'bg-[#111] border-[#222] text-[#777] hover:text-[#bbb]'
                }`}
            >
              {mode}
            </button>
          ))}
        </div>

        {/* Palette picker */}
        <div className="flex items-center gap-1 shrink-0">
          {PALETTE_COLORS.map(({ key, hex }) => (
            <button
              key={key}
              title={key}
              onClick={() => setPalette(key)}
              style={{ backgroundColor: hex }}
              className={`w-4 h-4 rounded-full transition-all ${schema.palette === key
                  ? 'ring-2 ring-offset-1 ring-offset-[#080808] ring-white scale-110'
                  : 'opacity-50 hover:opacity-100'
                }`}
            />
          ))}
        </div>

        {/* Theme toggle */}
        <button
          onClick={toggleTheme}
          title={schema.theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          className="shrink-0 p-1.5 text-[#555] hover:text-white hover:bg-[#1a1a1a] rounded-md transition-colors border border-transparent hover:border-[#222]"
        >
          {schema.theme === 'light' ? <Moon size={14} /> : <Sun size={14} />}
        </button>

        <div className="w-px h-5 bg-[#1e1e1e]" />

        {/* Undo / redo */}
        <div className="flex items-center shrink-0">
          <button
            onClick={() => dispatch({ type: 'UNDO' })}
            disabled={!canUndo}
            title="Undo (Ctrl+Z)"
            className="p-1.5 text-[#555] hover:text-white hover:bg-[#1a1a1a] rounded-md transition-colors disabled:opacity-25 disabled:cursor-not-allowed border border-transparent hover:border-[#222] disabled:hover:bg-transparent disabled:hover:border-transparent"
          >
            <RotateCcw size={13} />
          </button>
          <button
            onClick={() => dispatch({ type: 'REDO' })}
            disabled={!canRedo}
            title="Redo (Ctrl+Shift+Z)"
            className="p-1.5 text-[#555] hover:text-white hover:bg-[#1a1a1a] rounded-md transition-colors disabled:opacity-25 disabled:cursor-not-allowed border border-transparent hover:border-[#222] disabled:hover:bg-transparent disabled:hover:border-transparent"
          >
            <RotateCw size={13} />
          </button>
        </div>

        <div className="w-px h-5 bg-[#1e1e1e]" />

        {/* View toggle */}
        <div className="flex items-center bg-[#111] border border-[#222] rounded-lg p-0.5 shrink-0">
          <button
            onClick={() => setViewMode('desktop')}
            className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-all ${viewMode === 'desktop'
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-[#555] hover:text-[#aaa]'
              }`}
          >
            <Monitor size={12} />
            <span className="hidden sm:block">Desktop</span>
          </button>
          <button
            onClick={() => setViewMode('mobile')}
            className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-all ${viewMode === 'mobile'
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-[#555] hover:text-[#aaa]'
              }`}
          >
            <Smartphone size={12} />
            <span className="hidden sm:block">Mobile</span>
          </button>
        </div>

        {/* Save indicator */}
        {saving && (
          <span className="shrink-0 text-[10px] font-mono text-[#555] flex items-center gap-1">
            <Save size={10} className="animate-pulse" /> Saving…
          </span>
        )}

        {/* Build → navigates to real Build module */}
        <button
          onClick={handleSaveCurrentCheckpoint}
          disabled={!spec || versions.length === 0}
          className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 bg-[#111] hover:bg-[#1a1a1a] border border-[#222] text-white text-xs font-semibold rounded-lg transition-all disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Bookmark size={13} />
          <span>Save checkpoint</span>
        </button>
        <button
          onClick={() => projectId && navigate(`/studio/${projectId}/build`)}
          className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 bg-[#0074D9] hover:bg-[#0060bb] text-white text-xs font-semibold rounded-lg transition-all"
        >
          <Code2 size={13} />
          <span>Build</span>
        </button>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Quick chips row + Add Section */}
      {/* ------------------------------------------------------------------ */}
      <div className="h-9 shrink-0 bg-[#060606] border-b border-[#111] flex items-center px-4 gap-2">
        <span className="text-[10px] text-[#333] font-medium uppercase tracking-widest shrink-0">Quick:</span>
        <QuickCommandChips onSubmit={handleAiCommand} isProcessing={aiProcessing} />

        <div className="ml-auto shrink-0">
          <button
            ref={addSectionTriggerRef}
            onClick={() => setShowAddSection((v) => !v)}
            className="flex items-center gap-1 px-2 py-1 text-[#555] hover:text-white hover:bg-[#111] rounded-md text-[11px] font-medium transition-colors border border-transparent hover:border-[#222]"
          >
            <Plus size={12} />
            <span>Add section</span>
          </button>
        </div>
      </div>
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {showAddSection && (
            <motion.div
              ref={addSectionMenuRef}
              initial={{ opacity: 0, y: addSectionPlacement === 'bottom' ? -4 : 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: addSectionPlacement === 'bottom' ? -4 : 4 }}
              transition={{ duration: 0.12 }}
              style={{
                position: 'fixed',
                top: addSectionAnchor.top,
                left: addSectionAnchor.left,
                transform: `translateX(-100%) ${addSectionPlacement === 'top' ? 'translateY(-100%)' : ''}`.trim(),
                maxHeight: addSectionPlacement === 'bottom'
                  ? `min(60vh, calc(100vh - ${Math.max(addSectionAnchor.top + 12, 12)}px))`
                  : `min(60vh, ${Math.max(addSectionAnchor.top - 12, 120)}px)`,
                zIndex: 1000,
              }}
              className="bg-[#111] border border-[#222] rounded-xl shadow-2xl overflow-y-auto min-w-[180px] pb-1"
            >
              {ADD_SECTION_GROUPS.map((group) => (
                <div key={group.label}>
                  <div className="px-3 pt-2.5 pb-1 text-[9px] font-semibold uppercase tracking-widest text-[#444]">
                    {group.label}
                  </div>
                  {group.types.map((type) => (
                    <button
                      key={type}
                      onClick={() => addSection(type)}
                      className="w-full text-left px-3 py-1.5 text-xs text-[#aaa] hover:bg-[#1a1a1a] hover:text-white transition-colors font-mono"
                    >
                      {type}
                    </button>
                  ))}
                </div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}

      {/* ------------------------------------------------------------------ */}
      {/* Main content: canvas + properties panel */}
      {/* ------------------------------------------------------------------ */}
      <div className="flex flex-1 overflow-hidden">
        <div className={`shrink-0 border-r border-[#151515] bg-[#060606] transition-all ${showCheckpointsPanel ? 'w-[320px]' : 'w-[46px]'}`}>
          <div className="h-10 px-3 border-b border-[#111] flex items-center justify-between">
            {showCheckpointsPanel ? (
              <p className="text-[10px] text-[#777] font-mono uppercase tracking-widest flex items-center gap-1.5">
                <History size={11} />
                Version checkpoints
              </p>
            ) : null}
            <button
              onClick={() => setShowCheckpointsPanel((v) => !v)}
              className="p-1 text-[#666] hover:text-white"
              title={showCheckpointsPanel ? 'Collapse checkpoints panel' : 'Expand checkpoints panel'}
            >
              {showCheckpointsPanel ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
            </button>
          </div>
          {showCheckpointsPanel && (
            <div className="h-[calc(100%-40px)] overflow-y-auto p-3 space-y-4">
              <div className="space-y-2">
                <p className="text-[10px] text-[#555] font-mono uppercase tracking-widest">Checkpoints</p>
                {sortedCheckpoints.length === 0 ? (
                  <p className="text-[11px] text-[#666]">No checkpoints yet. Save your first milestone.</p>
                ) : (
                  sortedCheckpoints.map((checkpoint) => (
                    <div key={checkpoint.id} className="rounded-lg border border-[#1e1e1e] bg-[#090909] p-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs text-white">{checkpoint.name}</p>
                          <p className="text-[10px] text-[#666] font-mono">v{checkpoint.versionNumber} · {new Date(checkpoint.createdAt).toLocaleString()}</p>
                        </div>
                        <button onClick={() => setCheckpointPinned(projectId!, checkpoint.id, !checkpoint.pinned)}>
                          {checkpoint.pinned ? <Pin size={11} className="text-amber-400" /> : <PinOff size={11} className="text-[#555]" />}
                        </button>
                      </div>
                      {checkpoint.description ? <p className="text-[11px] text-[#888] mt-1.5">{checkpoint.description}</p> : null}
                      <div className="mt-2 flex items-center gap-2">
                        <button className="text-[10px] text-[#9ad1ff] font-mono" onClick={() => handleRestoreCheckpoint(checkpoint)}>Restore</button>
                        <button className="text-[10px] text-[#aaa] font-mono" onClick={async () => {
                          const name = window.prompt('Rename checkpoint', checkpoint.name);
                          if (!name || !name.trim()) return;
                          const description = window.prompt('Update description (optional)', checkpoint.description ?? '') ?? '';
                          await renameCheckpoint(projectId!, checkpoint.id, name, description);
                        }}>Rename</button>
                        <button className="text-[10px] text-red-400 font-mono ml-auto" onClick={() => deleteCheckpoint(projectId!, checkpoint.id)}>
                          <Trash2 size={11} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-2">
                <p className="text-[10px] text-[#555] font-mono uppercase tracking-widest">Version history</p>
                {versions.map((version) => (
                  <div key={version.id} className="rounded-lg border border-[#171717] p-2 bg-[#080808]">
                    <p className="text-[11px] text-[#ddd] font-mono">v{version.versionNumber}</p>
                    <p className="text-[10px] text-[#555]">{new Date(version.createdAt).toLocaleString()}</p>
                    <button
                      onClick={() => handleSaveCheckpoint(version)}
                      className="mt-1.5 text-[10px] font-mono text-[#9ad1ff]"
                    >
                      Save as checkpoint
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
        {/* Canvas */}
        <div
          className="flex-1 overflow-auto bg-[#0c0c0c]"
          style={{
            backgroundImage: `radial-gradient(circle, #1c1c1c 1px, transparent 1px)`,
            backgroundSize: '24px 24px',
          }}
          onClick={() => { setSelectedId(null); setShowAddSection(false); }}
        >
          <div className="min-h-full flex items-start justify-center p-6">
            <AnimatePresence mode="wait">
              <motion.div
                key={viewMode}
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.2 }}
                className="w-full"
                style={{ maxWidth: viewMode === 'desktop' ? '100%' : 'fit-content' }}
              >
                {viewMode === 'desktop' ? (
                  <div className="w-full rounded-xl overflow-hidden shadow-2xl border border-[#2a2a2a] relative">
                    <BrowserFrame url={appUrl} />
                    <div className="relative" onClick={(e) => e.stopPropagation()}>
                      <OnboardingHint show={showHint} />
                      <SchemaRenderer
                        schema={schema}
                        selectedId={selectedId}
                        onSelect={(id) => { setSelectedId(id); hideHint(); }}
                        onUpdateComponentProp={updateComponentProp}
                        onDeleteComponent={deleteComponent}
                        onMoveComponent={moveComponent}
                      />
                    </div>
                  </div>
                ) : (
                  <PhoneFrame>
                    <div onClick={(e) => e.stopPropagation()}>
                      <SchemaRenderer
                        schema={schema}
                        selectedId={selectedId}
                        onSelect={(id) => { setSelectedId(id); hideHint(); }}
                        onUpdateComponentProp={updateComponentProp}
                        onDeleteComponent={deleteComponent}
                        onMoveComponent={moveComponent}
                      />
                    </div>
                  </PhoneFrame>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {/* Properties panel */}
        <AnimatePresence>
          {selectedComponent && (
            <motion.div
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 288, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="shrink-0 overflow-hidden"
            >
              <PropertiesPanel
                component={selectedComponent}
                onUpdateProp={(path, value) => updateComponentProp(selectedComponent.id, path, value)}
                onClose={() => setSelectedId(null)}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Click-away overlays */}
      {showTemplateMenu && (
        <div className="fixed inset-0 z-40" onClick={() => setShowTemplateMenu(false)} />
      )}
    </div>
  );
}
