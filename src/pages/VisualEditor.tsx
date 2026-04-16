import React, { useState, useEffect } from 'react';
import { 
  DndContext, 
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragOverlay,
  defaultDropAnimationSideEffects
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { 
  Palette, 
  Plus, 
  Layers, 
  Layout, 
  Type, 
  Image as ImageIcon, 
  MousePointer2, 
  Trash2, 
  GripVertical, 
  Save, 
  Eye, 
  Code,
  ArrowLeft,
  Settings2,
  Rocket,
  ChevronRight,
  Maximize2,
  Smartphone,
  Tablet,
  Monitor,
  Activity,
  FileText,
  Loader2 as Loader
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useSearchParams, Link } from 'react-router-dom';
import { db, doc, onSnapshot, updateDoc, serverTimestamp, collection, addDoc, query, orderBy, limit } from '../firebase';
import { toast, Toaster } from 'sonner';
import { trackEvent } from '../lib/analytics';

// --- Types ---

interface ComponentBlock {
  id: string;
  type: 'hero' | 'features' | 'pricing' | 'cta' | 'testimonials' | 'stats' | 'content';
  content: any;
}

// --- Component Templates ---

const BLOCK_TEMPLATES: Record<string, any> = {
  hero: {
    title: 'The Future of SaaS Synthesis',
    subtitle: 'Build, ship, and scale your vision in under 5 minutes with Yacht Labs.',
    buttonText: 'Get Started',
    imageUrl: 'https://picsum.photos/seed/yacht/1200/600'
  },
  features: {
    title: 'Precision Built',
    items: [
      { title: 'Inference Engine', desc: 'Identify market gaps before you write a line of code.' },
      { title: 'Asset Synthesis', desc: 'High-converting brand and code assets generated in seconds.' },
      { title: 'Webhook Relay', desc: 'Seamlessly distribute your build to any platform.' }
    ]
  },
  pricing: {
    title: 'Simple, Transparent Pricing',
    plans: [
      { name: 'Founder', price: '$0', desc: 'Free forever. 3 builds/mo.' },
      { name: 'Plank Owner', price: '$49', desc: 'Unlimited builds. Priority distribution.' }
    ]
  },
  content: {
    title: 'Imported Build Content',
    html: '<p>Select an active build in the <strong>Synthesis</strong> lab to import its content here.</p>'
  },
  cta: {
    title: 'Ready to Claim Your Berth?',
    subtitle: 'Join 1,000+ founders ship faster than ever.',
    buttonText: 'Upgrade to Pro'
  },
  stats: {
    items: [
      { label: 'Active Builds', value: '12K+' },
      { label: 'Conversion Lift', value: '42%' },
      { label: 'Time Saved', value: '800h' }
    ]
  }
};

// --- Sortable Item Component ---

const SortableBlock = ({ block, onEdit, onDelete, isSelected, designSystem }: { block: ComponentBlock, onEdit: (b: ComponentBlock) => void, onDelete: (id: string) => void, isSelected: boolean, designSystem: any }) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id: block.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : 1,
    opacity: isDragging ? 0.5 : 1
  };

  const renderPreview = () => {
    const primaryColor = designSystem?.palette?.primary || '#0074D9';
    const headingFont = designSystem?.typography?.heading || 'Inter';

    switch (block.type) {
      case 'hero':
        return (
          <div className="bg-zinc-950 p-12 text-center rounded-xl border border-zinc-800">
            <h1 className="text-3xl font-mono uppercase tracking-tighter text-white mb-4" style={{ fontFamily: headingFont }}>{block.content.title}</h1>
            <p className="text-sm text-zinc-500 max-w-md mx-auto mb-8 font-sans">{block.content.subtitle}</p>
            <button className="px-8 py-3 bg-zinc-100 text-zinc-950 font-mono text-xs uppercase tracking-widest rounded-lg" style={{ backgroundColor: primaryColor, color: '#fff' }}>{block.content.buttonText}</button>
          </div>
        );
      case 'features':
        return (
          <div className="bg-zinc-950 p-12 rounded-xl border border-zinc-800">
            <h2 className="tech-label text-zinc-500 mb-8 text-center" style={{ color: primaryColor }}>{block.content.title}</h2>
            <div className="grid grid-cols-3 gap-6">
              {block.content.items.map((it: any, i: number) => (
                <div key={i} className="text-center p-6 border border-zinc-900 rounded-lg">
                  <h4 className="text-sm font-mono uppercase text-white mb-2" style={{ fontFamily: headingFont }}>{it.title}</h4>
                  <p className="text-[10px] text-zinc-600 font-sans leading-relaxed">{it.desc}</p>
                </div>
              ))}
            </div>
          </div>
        );
      case 'pricing':
        return (
          <div className="bg-zinc-950 p-12 rounded-xl border border-zinc-800">
            <h2 className="tech-label text-zinc-500 mb-12 text-center">{block.content.title}</h2>
            <div className="flex justify-center gap-8">
              {block.content.plans.map((p: any, i: number) => (
                <div key={i} className="w-64 p-8 border border-zinc-800 rounded-2xl bg-zinc-900/50">
                  <p className="text-[10px] font-mono uppercase tracking-widest text-[#0074D9] mb-2">{p.name}</p>
                  <p className="text-3xl font-mono text-white mb-4">{p.price}<span className="text-sm text-zinc-600">/mo</span></p>
                  <p className="text-xs text-zinc-500 mb-6 font-sans">{p.desc}</p>
                  <button className="w-full py-2 border border-zinc-800 text-zinc-400 rounded-lg text-[10px] font-mono uppercase tracking-widest hover:bg-zinc-800">Select Plan</button>
                </div>
              ))}
            </div>
          </div>
        );
      case 'cta':
        return (
          <div className="p-12 rounded-xl text-center" style={{ backgroundColor: primaryColor }}>
            <h2 className="text-3xl font-mono uppercase tracking-tighter text-white mb-2" style={{ fontFamily: headingFont }}>{block.content.title}</h2>
            <p className="text-sm text-white/80 mb-8 font-sans">{block.content.subtitle}</p>
            <button className="px-8 py-4 bg-white font-mono text-xs uppercase tracking-widest rounded-lg font-bold" style={{ color: primaryColor }}>{block.content.buttonText}</button>
          </div>
        );
      case 'stats':
        return (
          <div className="bg-zinc-950 p-12 rounded-xl border border-zinc-800 flex justify-around">
            {block.content.items.map((it: any, i: number) => (
              <div key={i} className="text-center">
                <p className="text-4xl font-mono text-white mb-1">{it.value}</p>
                <p className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">{it.label}</p>
              </div>
            ))}
          </div>
        );
      case 'content':
        return (
          <div className="bg-zinc-100 p-12 rounded-xl border border-zinc-200 text-zinc-950 min-h-[200px] overflow-hidden">
            <h2 className="text-sm font-mono uppercase tracking-widest mb-6 border-b border-zinc-200 pb-2" style={{ color: primaryColor, fontFamily: headingFont }}>{block.content.title}</h2>
            <div 
              className="prose prose-sm font-sans max-w-none prose-zinc"
              dangerouslySetInnerHTML={{ __html: block.content.html }}
            />
          </div>
        );
      default:
        return <div>Unknown Component</div>;
    }
  };

  return (
    <div 
      ref={setNodeRef} 
      style={style}
      className={`relative group mb-8 rounded-2xl border-2 transition-all ${isSelected ? 'border-[#0074D9] ring-4 ring-[#0074D9]/10' : 'border-transparent hover:border-zinc-800'}`}
      onClick={(e) => {
        e.stopPropagation();
        onEdit(block);
      }}
    >
      {/* Drag Handle */}
      <div 
        {...attributes} 
        {...listeners}
        className="absolute -left-12 top-1/2 -translate-y-1/2 p-2 opacity-0 group-hover:opacity-100 cursor-grab active:cursor-grabbing text-zinc-600 hover:text-white transition-all"
      >
        <GripVertical size={20} />
      </div>

      {/* Actions */}
      <div className="absolute -right-12 top-0 flex flex-col gap-2 opacity-0 group-hover:opacity-100 transition-all">
        <button 
          onClick={(e) => { e.stopPropagation(); onDelete(block.id); }}
          className="p-2 bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-500 hover:text-red-500 hover:border-red-500/50 transition-all"
        >
          <Trash2 size={16} />
        </button>
      </div>

      <div className="relative z-0">
        <div className="absolute top-4 left-4 z-10 opacity-0 group-hover:opacity-100 transition-opacity">
          <span className="px-2 py-1 bg-zinc-900 border border-zinc-800 text-[8px] font-mono uppercase text-[#0074D9] rounded">
            {block.type} component
          </span>
        </div>
        {renderPreview()}
      </div>
    </div>
  );
};

// --- Main Page Component ---

export default function VisualEditor({ profile }: { profile: any }) {
  const [searchParams] = useSearchParams();
  const projectId = searchParams.get('project');
  
  const [project, setProject] = useState<any>(null);
  const [activeBuild, setActiveBuild] = useState<any>(null);
  const [blocks, setBlocks] = useState<ComponentBlock[]>([]);
  const [selectedBlock, setSelectedBlock] = useState<ComponentBlock | null>(null);
  const [viewDevice, setViewDevice] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [isSaving, setIsSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<'blocks' | 'settings'>('blocks');

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  useEffect(() => {
    if (!projectId) return;

    // Load project
    const unsubProject = onSnapshot(doc(db, 'projects', projectId), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        setProject({ id: snap.id, ...data });
        if (data.visualLayout) {
          setBlocks(data.visualLayout);
        }
      }
    });

    return () => unsubProject();
  }, [projectId]);

  useEffect(() => {
    if (!project?.activeBuildId) return;
    const unsub_build = onSnapshot(doc(db, `projects/${projectId}/documents`, project.activeBuildId), (snap) => {
      if (snap.exists()) {
        setActiveBuild({ id: snap.id, ...snap.data() });
      }
    });
    return () => unsub_build();
  }, [project?.activeBuildId]);

  useEffect(() => {
    if (activeBuild && blocks.length === 0) {
      // Seed blocks from active build if empty
      const newBlock: ComponentBlock = {
        id: `build-${activeBuild.id}`,
        type: 'content' as any,
        content: {
          title: activeBuild.title || 'Imported Build Content',
          html: activeBuild.content
        }
      };
      setBlocks([newBlock]);
    }
  }, [activeBuild, blocks.length]);

  const handleDragEnd = (event: any) => {
    const { active, over } = event;

    if (active.id !== over.id) {
      setBlocks((items) => {
        const oldIndex = items.findIndex((i) => i.id === active.id);
        const newIndex = items.findIndex((i) => i.id === over.id);
        return arrayMove(items, oldIndex, newIndex);
      });
    }
  };

  const addBlock = (type: ComponentBlock['type']) => {
    const newBlock: ComponentBlock = {
      id: Math.random().toString(36).substr(2, 9),
      type,
      content: JSON.parse(JSON.stringify(BLOCK_TEMPLATES[type]))
    };
    setBlocks([...blocks, newBlock]);
    setSelectedBlock(newBlock);
  };

  const deleteBlock = (id: string) => {
    setBlocks(blocks.filter(b => b.id !== id));
    if (selectedBlock?.id === id) setSelectedBlock(null);
  };

  const updateBlockContent = (id: string, newContent: any) => {
    setBlocks(blocks.map(b => b.id === id ? { ...b, content: newContent } : b));
  };

  const handleSave = async () => {
    if (!projectId || isSaving) return;
    setIsSaving(true);
    try {
      await updateDoc(doc(db, 'projects', projectId), {
        visualLayout: blocks,
        updatedAt: serverTimestamp()
      });
      toast.success("Layout Synchronized", {
        description: "Your visual architecture has been updated in the Yacht Labs ledger."
      });
    } catch (error) {
      toast.error("Sync Failed");
    } finally {
      setIsSaving(false);
    }
  };

  const [isPublishing, setIsPublishing] = useState(false);
  const handlePublish = async () => {
    if (!projectId || blocks.length === 0 || isPublishing) return;
    setIsPublishing(true);
    const toastId = toast.loading("Synthesizing release for Ship engine...");
    
    try {
      // Construct final HTML from blocks + design system
      const ds = project?.designSystem;
      const primaryColor = ds?.palette?.primary || '#0074D9';
      const headingFont = ds?.typography?.heading || 'Inter';
      
      const deploymentId = `${projectId}_v_${Date.now().toString().slice(-6)}`;
      const liveUrl = `${window.location.origin}/pub/${deploymentId}`;

      const renderedBlocks = blocks.map(b => {
        // Simple render function for deployment
        switch (b.type) {
          case 'hero': return `
            <section style="background: #000; padding: 100px 20px; text-align: center; border-bottom: 1px solid #222;">
              <h1 style="font-family: ${headingFont}, sans-serif; font-size: 3.5rem; text-transform: uppercase; letter-spacing: -2px; color: #fff; margin-bottom: 20px;">${b.content.title}</h1>
              <p style="color: #888; max-width: 600px; margin: 0 auto 40px; font-family: sans-serif;">${b.content.subtitle}</p>
              <button style="background: ${primaryColor}; color: #fff; padding: 15px 40px; border: none; font-family: monospace; text-transform: uppercase; cursor: pointer; letter-spacing: 1px;">${b.content.buttonText}</button>
            </section>
          `;
          case 'features': return `
            <section style="padding: 100px 20px; background: #fff; text-align: center;">
              <h2 style="font-family: ${headingFont}, sans-serif; opacity: 0.5; text-transform: uppercase; letter-spacing: 2px; font-size: 10px; margin-bottom: 40px;">${b.content.title}</h2>
              <div style="display: grid; grid-template-cols: repeat(auto-fit, minmax(250px, 1fr)); gap: 30px; max-width: 1200px; margin: 0 auto;">
                ${b.content.items.map((it: any) => `
                  <div style="padding: 30px; border: 1px solid #eee; border-radius: 12px;">
                    <h3 style="font-family: ${headingFont}, sans-serif; margin-bottom: 10px;">${it.title}</h3>
                    <p style="color: #666; font-size: 13px; line-height: 1.6;">${it.desc}</p>
                  </div>
                `).join('')}
              </div>
            </section>
          `;
          case 'content': return `
             <section style="padding: 100px 20px; max-width: 800px; margin: 0 auto; font-family: sans-serif;">
                <h2 style="font-family: ${headingFont}, sans-serif; color: ${primaryColor}; text-transform: uppercase; margin-bottom: 40px; border-bottom: 2px solid #eee; padding-bottom: 10px;">${b.content.title}</h2>
                <div style="line-height: 1.8; color: #333;">${b.content.html}</div>
             </section>
          `;
          case 'cta': return `
            <section style="background: ${primaryColor}; padding: 80px 20px; text-align: center; color: #fff;">
              <h2 style="font-family: ${headingFont}, sans-serif; font-size: 2.5rem; text-transform: uppercase; margin-bottom: 10px;">${b.content.title}</h2>
              <p style="margin-bottom: 30px; opacity: 0.9; font-family: sans-serif;">${b.content.subtitle}</p>
              <button style="background: #fff; color: ${primaryColor}; padding: 12px 30px; border: none; font-weight: bold; cursor: pointer; text-transform: uppercase; font-family: monospace;">${b.content.buttonText}</button>
            </section>
          `;
          default: return '';
        }
      }).join('\n');

      const fullHtml = `
        <!DOCTYPE html>
        <html>
        <head>
          <title>${project?.name || 'Project'} - Shipped</title>
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;700&family=Space+Grotesk:wght@400;700&family=Outfit:wght@400;700&family=JetBrains+Mono&display=swap');
            body { margin: 0; background: #fff; }
          </style>
        </head>
        <body>
          ${renderedBlocks}
        </body>
        </html>
      `;

      await addDoc(collection(db, 'deployments'), {
        projectId,
        documentId: project.activeBuildId || 'visual-editor',
        title: `${project.name} - ${activeBuild?.title || 'Visual Build'}`,
        content: fullHtml,
        status: 'Live',
        region: 'Global Edge',
        deployedAt: serverTimestamp(),
        url: `https://yacht-labs.com/pub/${deploymentId}`,
        liveUrl: liveUrl,
        type: 'main'
      });

      toast.success("Synthesized & Shipped", {
        id: toastId,
        description: "Your visual edits are now live.",
        action: { label: "View Live", onClick: () => window.open(liveUrl) }
      });
      trackEvent('publish_visual_build', { projectId });
    } catch (err) {
      console.error(err);
      toast.error("Shipment Failed", { id: toastId });
    } finally {
      setIsPublishing(false);
    }
  };

  if (!projectId) {
    return (
      <div className="h-full flex items-center justify-center text-[#555555] font-mono uppercase text-xs tracking-widest bg-[#050505]">
        Select a project from the dashboard to launch the Architect.
      </div>
    );
  }

  return (
    <div className="h-screen flex bg-[#050505] overflow-hidden">
      <Toaster position="top-right" theme="dark" />
      
      {/* --- Sidebar: Assets & Components --- */}
      <aside className="w-80 border-r border-zinc-900 bg-zinc-950 flex flex-col shrink-0 z-50">
        <div className="p-6 border-b border-zinc-900">
          <Link to="/studio" className="flex items-center gap-3 group mb-6">
            <ArrowLeft size={16} className="text-zinc-500 group-hover:text-white transition-colors" />
            <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-500 group-hover:text-white">Studio</span>
          </Link>
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 bg-[#001F3F] border border-[#0074D9]/30 rounded-lg flex items-center justify-center text-[#0074D9]">
              <Palette size={20} />
            </div>
            <div>
              <h1 className="tech-label text-white">Architect Lab</h1>
              <p className="text-[9px] text-zinc-500 uppercase tracking-widest">Visual Field Editor</p>
            </div>
          </div>
        </div>

        <div className="flex border-b border-zinc-900">
          <button 
            onClick={() => setActiveTab('blocks')}
            className={`flex-1 py-4 text-[10px] font-mono uppercase tracking-widest transition-all ${activeTab === 'blocks' ? 'text-white border-b-2 border-[#0074D9]' : 'text-zinc-600 hover:text-zinc-400'}`}
          >
            Components
          </button>
          <button 
            onClick={() => setActiveTab('settings')}
            className={`flex-1 py-4 text-[10px] font-mono uppercase tracking-widest transition-all ${activeTab === 'settings' ? 'text-white border-b-2 border-[#0074D9]' : 'text-zinc-600 hover:text-zinc-400'}`}
          >
            Settings
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 no-scrollbar">
          {activeTab === 'blocks' ? (
            <div className="space-y-6">
              <section>
                <h3 className="tech-label text-zinc-600 mb-4">Base Blocks</h3>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { id: 'hero', label: 'Hero', icon: Maximize2 },
                    { id: 'features', label: 'Features', icon: Layers },
                    { id: 'pricing', label: 'Pricing', icon: Palette },
                    { id: 'cta', label: 'Call to Action', icon: Rocket },
                    { id: 'stats', label: 'Metrics', icon: Activity },
                  ].map((node) => (
                    <button 
                      key={node.id}
                      onClick={() => addBlock(node.id as any)}
                      className="p-4 bg-zinc-900 border border-zinc-800 rounded-xl flex flex-col items-center gap-3 group hover:border-[#0074D9] transition-all"
                    >
                      <node.icon size={18} className="text-zinc-600 group-hover:text-white transition-colors" />
                      <span className="text-[9px] font-mono uppercase tracking-widest text-zinc-500 group-hover:text-zinc-300">{node.label}</span>
                    </button>
                  ))}
                </div>
              </section>

              <section className="pt-6 border-t border-zinc-900">
                <div className="p-6 bg-[#001F3F]/20 border border-[#0074D9]/20 rounded-2xl">
                  <p className="text-[10px] font-mono uppercase text-[#0074D9] mb-2 tracking-widest">Autopilot Sync</p>
                  <p className="text-[10px] text-zinc-500 leading-relaxed font-sans italic">
                    All visual changes are automatically synthesized into your distribution kit assets.
                  </p>
                </div>
              </section>
            </div>
          ) : (
            <div className="space-y-8">
              <section className="space-y-4">
                <h3 className="tech-label text-zinc-600">Project Geometry</h3>
                <div className="space-y-4">
                  <div>
                    <label className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest mb-2 block">Brand Color</label>
                    <div className="flex gap-2">
                      {['#0074D9', '#2ECC40', '#FF851B', '#B10DC9', '#FF4136'].map(c => (
                        <button 
                          key={c}
                          className="w-8 h-8 rounded-full border border-zinc-800 transition-transform hover:scale-110"
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest mb-2 block">Font Family</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button className="px-3 py-2 bg-zinc-100 text-zinc-950 font-mono text-[10px] uppercase rounded">Monospace</button>
                      <button className="px-3 py-2 bg-zinc-900 text-zinc-500 font-sans text-[10px] uppercase rounded border border-zinc-800">Sans-Serif</button>
                    </div>
                  </div>
                </div>
              </section>
            </div>
          )}
        </div>

        <div className="p-6 border-t border-zinc-900 space-y-3">
          <button 
            onClick={handleSave}
            disabled={isSaving}
            className="w-full py-4 bg-zinc-900 border border-zinc-800 text-zinc-400 rounded-xl font-mono uppercase text-[10px] tracking-widest font-bold hover:text-white hover:border-zinc-600 transition-all flex items-center justify-center gap-2"
          >
            {isSaving ? <Loader size={12} className="animate-spin" /> : <Save size={12} />}
            {isSaving ? 'Syncing...' : 'Sync Structural'}
          </button>
          <button 
            onClick={handlePublish}
            disabled={isPublishing}
            className="w-full py-4 bg-[#0074D9] text-white rounded-xl font-mono uppercase text-[10px] tracking-widest font-bold hover:bg-[#0063B7] transition-all flex items-center justify-center gap-2 shadow-lg shadow-[#0074D9]/20"
          >
            {isPublishing ? <Loader size={12} className="animate-spin" /> : <Rocket size={12} />}
            {isPublishing ? 'Launching...' : 'Synthesize to Ship'}
          </button>
        </div>
      </aside>

      {/* --- Main Designer Canvas --- */}
      <main className="flex-1 flex flex-col bg-[#050505] overflow-hidden relative">
        {/* Canvas Toolbar */}
        <header className="p-4 border-b border-zinc-900 flex items-center justify-between bg-zinc-950/50 backdrop-blur-md z-40">
          <div className="flex items-center gap-6">
            <div className="flex items-center bg-zinc-900 rounded-lg p-1 border border-zinc-800">
              <button 
                onClick={() => setViewDevice('desktop')}
                className={`p-2 rounded transition-all ${viewDevice === 'desktop' ? 'bg-zinc-800 text-white' : 'text-zinc-600 hover:text-zinc-400'}`}
              >
                <Monitor size={16} />
              </button>
              <button 
                onClick={() => setViewDevice('tablet')}
                className={`p-2 rounded transition-all ${viewDevice === 'tablet' ? 'bg-zinc-800 text-white' : 'text-zinc-600 hover:text-zinc-400'}`}
              >
                <Tablet size={16} />
              </button>
              <button 
                onClick={() => setViewDevice('mobile')}
                className={`p-2 rounded transition-all ${viewDevice === 'mobile' ? 'bg-zinc-800 text-white' : 'text-zinc-600 hover:text-zinc-400'}`}
              >
                <Smartphone size={16} />
              </button>
            </div>
            <div className="h-6 w-px bg-zinc-900" />
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono text-zinc-600 uppercase tracking-widest">Selected Frame:</span>
              <span className="text-[10px] font-mono text-white uppercase tracking-widest">{viewDevice}</span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button className="flex items-center gap-2 px-4 py-2 bg-zinc-900 border border-zinc-800 rounded text-[10px] font-mono uppercase tracking-widest text-[#888888] hover:text-white transition-all">
              <Eye size={14} /> Preview
            </button>
            <button className="flex items-center gap-2 px-4 py-2 bg-zinc-900 border border-zinc-800 rounded text-[10px] font-mono uppercase tracking-widest text-[#888888] hover:text-white transition-all">
              <Code size={14} /> Source
            </button>
          </div>
        </header>

        {/* Canvas Area */}
        <div className="grow overflow-y-auto p-12 no-scrollbar bg-grid-pattern flex justify-center" onClick={() => setSelectedBlock(null)}>
          <div className={`transition-all duration-300 ${
            viewDevice === 'desktop' ? 'w-full max-w-5xl' : 
            viewDevice === 'tablet' ? 'w-[768px]' : 'w-[375px]'
          }`}>
            <DndContext 
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext 
                items={blocks}
                strategy={verticalListSortingStrategy}
              >
                <div className="min-h-[800px]">
                  {blocks.map((block) => (
                    <SortableBlock 
                      key={block.id} 
                      block={block} 
                      onEdit={setSelectedBlock} 
                      onDelete={deleteBlock}
                      isSelected={selectedBlock?.id === block.id}
                      designSystem={project?.designSystem}
                    />
                  ))}
                  
                  {blocks.length === 0 && (
                    <div className="h-96 border-4 border-dashed border-zinc-900 rounded-[32px] flex flex-col items-center justify-center p-12 text-center">
                      <div className="w-16 h-16 bg-zinc-900/50 rounded-2xl flex items-center justify-center text-zinc-700 mb-6">
                        <Plus size={32} />
                      </div>
                      <h3 className="text-xl font-mono uppercase tracking-tighter text-zinc-500 mb-4">Canvas Void</h3>
                      <p className="text-xs text-zinc-600 max-w-xs font-sans italic">Drop components from the Architect Lab sidebar to begin synthesizing your visual field.</p>
                    </div>
                  )}
                </div>
              </SortableContext>
            </DndContext>
          </div>
        </div>
      </main>

      {/* --- Properties Inspector: Right Drawer --- */}
      <AnimatePresence>
        {selectedBlock && (
          <motion.aside 
            initial={{ x: 320 }}
            animate={{ x: 0 }}
            exit={{ x: 320 }}
            className="w-80 border-l border-zinc-900 bg-zinc-950 flex flex-col shrink-0 z-50 shadow-2xl"
          >
            <div className="p-6 border-b border-zinc-900 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Settings2 size={16} className="text-[#0074D9]" />
                <h2 className="tech-label text-white">Properties</h2>
              </div>
              <button 
                onClick={() => setSelectedBlock(null)}
                className="p-2 hover:bg-zinc-900 rounded-lg text-zinc-500 hover:text-white transition-all"
              >
                <Plus className="rotate-45" size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 no-scrollbar">
              <div className="space-y-8">
                <div className="p-4 bg-zinc-900 rounded-xl border border-zinc-800">
                  <p className="text-[10px] font-mono text-zinc-500 uppercase mb-2">Structure Type</p>
                  <p className="text-xs font-mono text-white uppercase">{selectedBlock.type}</p>
                </div>

                <div className="space-y-6">
                  {selectedBlock.type === 'content' && (
                    <>
                      <div className="space-y-2">
                        <label className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest block">Headline</label>
                        <input 
                          type="text"
                          value={selectedBlock.content.title}
                          onChange={(e) => updateBlockContent(selectedBlock.id, { ...selectedBlock.content, title: e.target.value })}
                          className="tech-input"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest block">Genetic HTML</label>
                        <textarea 
                          value={selectedBlock.content.html}
                          onChange={(e) => updateBlockContent(selectedBlock.id, { ...selectedBlock.content, html: e.target.value })}
                          className="tech-input h-64 p-3"
                        />
                      </div>
                    </>
                  )}

                  {selectedBlock.id.startsWith('build-') && (
                    <div className="p-4 bg-zinc-900 border border-[#0074D9]/30 rounded-xl mb-4">
                      <p className="text-[10px] font-mono text-[#0074D9] uppercase mb-2">Build Origin</p>
                      <p className="text-[10px] text-zinc-400 font-sans italic">This block is dynamically synced from your primary Synthesis build.</p>
                    </div>
                  )}

                  {selectedBlock.type === 'content' && (
                    <>
                      <div className="space-y-2">
                        <label className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest block">Headline</label>
                        <input 
                          type="text"
                          value={selectedBlock.content.title}
                          onChange={(e) => updateBlockContent(selectedBlock.id, { ...selectedBlock.content, title: e.target.value })}
                          className="tech-input"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest block">Genetic HTML</label>
                        <textarea 
                          value={selectedBlock.content.html}
                          onChange={(e) => updateBlockContent(selectedBlock.id, { ...selectedBlock.content, html: e.target.value })}
                          className="tech-input h-64 p-3"
                        />
                      </div>
                    </>
                  )}

                  {selectedBlock.type === 'hero' && (
                    <>
                      <div className="space-y-2">
                        <label className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest block">Headline</label>
                        <textarea 
                          value={selectedBlock.content.title}
                          onChange={(e) => updateBlockContent(selectedBlock.id, { ...selectedBlock.content, title: e.target.value })}
                          className="tech-input h-24 p-3"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest block">Subtext</label>
                        <textarea 
                          value={selectedBlock.content.subtitle}
                          onChange={(e) => updateBlockContent(selectedBlock.id, { ...selectedBlock.content, subtitle: e.target.value })}
                          className="tech-input h-24 p-3"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest block">Button Text</label>
                        <input 
                          type="text"
                          value={selectedBlock.content.buttonText}
                          onChange={(e) => updateBlockContent(selectedBlock.id, { ...selectedBlock.content, buttonText: e.target.value })}
                          className="tech-input"
                        />
                      </div>
                    </>
                  )}

                  {selectedBlock.type === 'features' && (
                    <>
                      <div className="space-y-2">
                        <label className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest block">Section Hub</label>
                        <input 
                          type="text"
                          value={selectedBlock.content.title}
                          onChange={(e) => updateBlockContent(selectedBlock.id, { ...selectedBlock.content, title: e.target.value })}
                          className="tech-input"
                        />
                      </div>
                      <div className="space-y-4 pt-4 border-t border-zinc-900">
                        {selectedBlock.content.items.map((it: any, i: number) => (
                          <div key={i} className="space-y-2 p-3 bg-zinc-900/50 rounded-lg border border-zinc-900">
                            <label className="text-[8px] font-mono text-zinc-600 uppercase block">Node {i+1} Title</label>
                            <input 
                              type="text"
                              value={it.title}
                              onChange={(e) => {
                                const newItems = [...selectedBlock.content.items];
                                newItems[i].title = e.target.value;
                                updateBlockContent(selectedBlock.id, { ...selectedBlock.content, items: newItems });
                              }}
                              className="tech-input text-xs"
                            />
                          </div>
                        ))}
                      </div>
                    </>
                  )}

                  {selectedBlock.type === 'cta' && (
                    <>
                      <div className="space-y-2">
                        <label className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest block">Closure Text</label>
                        <textarea 
                          value={selectedBlock.content.title}
                          onChange={(e) => updateBlockContent(selectedBlock.id, { ...selectedBlock.content, title: e.target.value })}
                          className="tech-input h-24 p-3"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest block">Action Signal</label>
                        <input 
                          type="text"
                          value={selectedBlock.content.buttonText}
                          onChange={(e) => updateBlockContent(selectedBlock.id, { ...selectedBlock.content, buttonText: e.target.value })}
                          className="tech-input"
                        />
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="p-6 border-t border-zinc-900">
              <button 
                onClick={() => setSelectedBlock(null)}
                className="w-full py-4 bg-zinc-900 border border-zinc-800 text-zinc-100 rounded-xl font-mono uppercase text-xs tracking-widest hover:border-zinc-700 transition-all"
              >
                Close Inspector
              </button>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
    </div>
  );
}

// Custom Loader removed as we use Loader2 from lucide-react
