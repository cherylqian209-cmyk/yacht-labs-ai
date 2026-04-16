/**
 * Home — workspace project list.
 *
 * Shows only what is real:
 *  - projects the user actually owns
 *  - project status derived from real backend state
 *
 * No fake metrics. No speculative automation copy.
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { db, auth, collection, query, where, orderBy, onSnapshot, addDoc, serverTimestamp } from '../firebase';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Folder, Loader2, AlertCircle, ChevronRight, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { trackEvent } from '../lib/analytics';
import type { ProjectStatus } from '../lib/appSpec';
import { getDefaultPipelineProjectState } from '../lib/projectState';

interface ProjectRecord {
  id: string;
  name: string;
  status: ProjectStatus;
  createdAt: any;
  updatedAt: any;
}

const STATUS_LABEL: Record<ProjectStatus, string> = {
  draft: 'Draft',
  planned: 'Planned',
  editing: 'Editing',
  ready_to_build: 'Ready',
  building: 'Building',
  build_failed: 'Build failed',
  built: 'Built',
  deploying: 'Deploying',
  live: 'Live',
};

const STATUS_COLOR: Record<ProjectStatus, string> = {
  draft: 'text-zinc-500 bg-zinc-900',
  planned: 'text-blue-400 bg-blue-950',
  editing: 'text-amber-400 bg-amber-950',
  ready_to_build: 'text-emerald-400 bg-emerald-950',
  building: 'text-cyan-400 bg-cyan-950',
  build_failed: 'text-red-400 bg-red-950',
  built: 'text-indigo-400 bg-indigo-950',
  deploying: 'text-purple-400 bg-purple-950',
  live: 'text-green-400 bg-green-950',
};

export default function Home({
  profile,
  showNewProject: defaultShowNew = false,
}: {
  profile: any;
  showNewProject?: boolean;
}) {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showNew, setShowNew] = useState(defaultShowNew);
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!auth.currentUser) return;
    const q = query(
      collection(db, 'projects'),
      where('ownerId', '==', auth.currentUser.uid),
      orderBy('updatedAt', 'desc'),
    );
    const unsub = onSnapshot(
      q,
      snap => {
        setProjects(snap.docs.map(d => ({ id: d.id, ...d.data() } as ProjectRecord)));
        setLoading(false);
      },
      err => {
        console.error('Projects snapshot error:', err);
        setLoadError(err.message);
        setLoading(false);
      },
    );
    return () => unsub();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newName.trim();
    if (!name || !auth.currentUser) return;
    setCreating(true);
    try {
      const ref = await addDoc(collection(db, 'projects'), {
        name,
        ownerId: auth.currentUser.uid,
        status: 'draft',
        ...getDefaultPipelineProjectState(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      trackEvent('project_created', { projectId: ref.id });
      setNewName('');
      setShowNew(false);
      navigate(`/studio/${ref.id}/plan`);
    } catch (err: any) {
      console.error('Create project failed:', err);
      toast.error('Failed to create project', { description: err.message });
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050505] text-white">
      <div className="max-w-5xl mx-auto px-6 py-12">

        {/* Header */}
        <header className="flex items-end justify-between mb-10">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <div className="grid grid-cols-3 gap-0.5 w-4 h-4">
                {[...Array(9)].map((_, i) => (
                  <div key={i} className={`w-full h-full ${i % 2 === 0 ? 'bg-white' : 'bg-[#444]'}`} />
                ))}
              </div>
              <span className="font-mono text-xs uppercase tracking-widest text-[#666]">Yacht Labs</span>
            </div>
            <h1 className="text-3xl font-mono uppercase tracking-tighter text-white">
              Projects
            </h1>
            {auth.currentUser?.displayName && (
              <p className="text-[#666] text-sm mt-1">
                Welcome back, {auth.currentUser.displayName}
              </p>
            )}
          </div>
          <button
            onClick={() => setShowNew(true)}
            className="flex items-center gap-2 px-5 py-2.5 bg-white text-black rounded-lg font-mono uppercase text-xs tracking-widest hover:bg-zinc-200 transition-colors"
          >
            <Plus size={15} /> New Project
          </button>
        </header>

        {/* Load error */}
        {loadError && (
          <div className="mb-8 p-4 bg-red-950/30 border border-red-800/40 rounded-xl flex items-start gap-3">
            <AlertCircle size={16} className="text-red-400 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-sm text-red-300 font-mono mb-2">Could not load projects</p>
              <p className="text-xs text-red-400">{loadError}</p>
              <button
                onClick={() => window.location.reload()}
                className="mt-3 px-3 py-1 text-xs font-mono uppercase tracking-widest bg-red-900/40 border border-red-700/40 rounded text-red-300 hover:bg-red-900/60 transition-colors"
              >
                Retry
              </button>
            </div>
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div className="flex items-center gap-3 text-[#666] py-16 justify-center">
            <Loader2 size={18} className="animate-spin" />
            <span className="font-mono text-xs uppercase tracking-widest">Loading projects…</span>
          </div>
        )}

        {/* Empty state */}
        {!loading && !loadError && projects.length === 0 && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center py-24"
          >
            <div className="w-16 h-16 bg-[#111] border border-[#222] rounded-2xl flex items-center justify-center mx-auto mb-6">
              <Sparkles size={24} className="text-[#0074D9]" />
            </div>
            <h2 className="text-xl font-mono uppercase tracking-tight text-white mb-3">
              Start your first project
            </h2>
            <p className="text-[#666] text-sm max-w-sm mx-auto mb-8 leading-relaxed">
              Describe an idea in Plan, shape it in Playground, build it for real, and deploy it on Yacht Labs hosting.
            </p>
            <button
              onClick={() => setShowNew(true)}
              className="inline-flex items-center gap-2 px-6 py-3 bg-white text-black rounded-lg font-mono uppercase text-xs tracking-widest hover:bg-zinc-200 transition-colors"
            >
              <Plus size={15} /> Create Project
            </button>
          </motion.div>
        )}

        {/* Project grid */}
        {!loading && projects.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects.map(project => {
              const status = (project.status as ProjectStatus) ?? 'draft';
              return (
                <motion.button
                  key={project.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  onClick={() => navigate(`/studio/${project.id}`)}
                  className="text-left bg-[#0a0a0a] border border-[#1a1a1a] rounded-xl p-5 hover:border-[#2a2a2a] hover:bg-[#0e0e0e] transition-all group"
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="w-9 h-9 bg-[#111] border border-[#222] rounded-lg flex items-center justify-center">
                      <Folder size={16} className="text-[#555]" />
                    </div>
                    <span
                      className={`text-[9px] font-mono uppercase tracking-widest px-1.5 py-0.5 rounded ${STATUS_COLOR[status]}`}
                    >
                      {STATUS_LABEL[status]}
                    </span>
                  </div>

                  <h3 className="text-sm font-mono text-white truncate mb-1">
                    {project.name}
                  </h3>
                  <p className="text-[10px] text-[#444] font-mono uppercase tracking-widest">
                    {project.updatedAt?.toDate
                      ? `Updated ${project.updatedAt.toDate().toLocaleDateString()}`
                      : 'Recently updated'}
                  </p>

                  <div className="mt-4 flex items-center text-[#555] group-hover:text-[#888] transition-colors">
                    <span className="text-[10px] font-mono uppercase tracking-widest">Open</span>
                    <ChevronRight size={12} className="ml-1" />
                  </div>
                </motion.button>
              );
            })}
          </div>
        )}
      </div>

      {/* New project modal */}
      <AnimatePresence>
        {showNew && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
            onClick={e => { if (e.target === e.currentTarget) setShowNew(false); }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              className="bg-[#0a0a0a] border border-[#222] rounded-2xl p-8 w-full max-w-md"
            >
              <h2 className="text-lg font-mono uppercase tracking-tight text-white mb-2">
                New Project
              </h2>
              <p className="text-[#666] text-sm mb-6">
                Give it a name. You can describe what you're building once it opens.
              </p>
              <form onSubmit={handleCreate}>
                <input
                  autoFocus
                  type="text"
                  placeholder="e.g. Feedback Board, Invoice Tracker, Blog CMS"
                  value={newName}
                  onChange={e => setNewName(e.target.value)}
                  className="w-full bg-[#111] border border-[#222] rounded-lg px-4 py-3 text-white placeholder-[#444] font-mono text-sm focus:outline-none focus:border-[#444] transition-colors mb-5"
                />
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setShowNew(false)}
                    className="flex-1 py-2.5 border border-[#222] rounded-lg font-mono uppercase text-xs tracking-widest text-[#666] hover:border-[#333] hover:text-white transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!newName.trim() || creating}
                    className="flex-1 py-2.5 bg-white text-black rounded-lg font-mono uppercase text-xs tracking-widest hover:bg-zinc-200 transition-colors disabled:opacity-40 flex items-center justify-center gap-2"
                  >
                    {creating && <Loader2 size={12} className="animate-spin" />}
                    {creating ? 'Creating…' : 'Create'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
