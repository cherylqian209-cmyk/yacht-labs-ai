import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { 
  Plus, 
  Trash2, 
  Save, 
  Zap, 
  Settings2, 
  Monitor, 
  Tablet, 
  Smartphone, 
  Eye, 
  Code,
  Layout,
  Type,
  Image as ImageIcon,
  MousePointer2,
  ChevronRight,
  ChevronDown,
  Box,
  Layers,
  Sparkles,
  Search,
  Maximize2,
  RefreshCw,
  MoreVertical,
  Check,
  Undo2,
  Redo2,
  Download,
  Share2
} from 'lucide-react';
import { 
  DndContext, 
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { 
  collection, 
  addDoc, 
  updateDoc, 
  doc, 
  onSnapshot, 
  query, 
  where, 
  orderBy, 
  limit, 
  serverTimestamp,
  getDoc
} from 'firebase/firestore';
import { db, auth } from '../firebase';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';

// --- Types ---

interface ComponentBlock {
  id: string;
  type: 'hero' | 'features' | 'pricing' | 'stats' | 'content' | 'cta' | 'footer';
  content: any;
  styles?: string;
  className?: string;
}

const BLOCK_TEMPLATES: Record<string, any> = {
  hero: {
    title: 'THE NEW ARCHITECTURE',
    subtitle: 'Synthesized environments for the next generation of digital interface design.',
    buttonText: 'Initialize'
  },
  features: {
    title: 'CORE MODULES',
    items: [
      { title: 'Synthesis', desc: 'AI-driven rapid build generation.' },
      { title: 'Architect', desc: 'Granular visual layout refinement.' },
      { title: 'Ship', desc: 'Edge-optimized global deployment.' }
    ]
  },
  pricing: {
    title: 'ACCESS TIERS',
    plans: [
      { name: 'Core', price: '$0', desc: 'Perfect for initial synthesis.' },
      { name: 'Quantum', price: '$49', desc: 'Unlimited modular deconstruction.' }
    ]
  },
  cta: {
    title: 'READY TO SHIP?',
    subtitle: 'Deploy your synthesized vision to the global edge in seconds.',
    buttonText: 'Launch'
  },
  content: {
    title: 'RESEARCH LOG',
    html: '<p>Experimental data indicates a 40% increase in layout efficiency when using modular blocks.</p>'
  }
};

// --- Parsing Utilities ---

const parseFiles = (text: string) => {
  const files: Record<string, string> = {};
  const parts = text.split(/\[\s*FILE:\s*(.*?)\s*\]/gi);
  if (parts.length > 1) {
    for (let i = 1; i < parts.length; i += 2) {
      files[parts[i].trim()] = parts[i + 1]?.trim() || '';
    }
  } else {
    // Check for markdown blocks if no custom [FILE:] markers
    const mdMatch = text.match(/```(?:html|css|javascript|js)?\n([\s\S]*?)```/gi);
    if (mdMatch) {
      files['index.html'] = mdMatch[0].replace(/```(?:html|css|javascript|js)?\n/i, '').replace(/```$/i, '');
    } else {
      files['index.html'] = text;
    }
  }
  return files;
};

const cleanHtml = (html: string) => {
  return html
    .replace(/<thought>[\s\S]*?<\/thought>/gi, '')
    .trim();
};

const parseHtmlToBlocks = (html: string): ComponentBlock[] => {
  const cleaned = cleanHtml(html);
  const blocks: ComponentBlock[] = [];
  const parser = new DOMParser();
  const doc = parser.parseFromString(cleaned, 'text/html');
  
  // Extract global styles
  const styles = Array.from(doc.querySelectorAll('style')).map(s => s.innerHTML).join('\n');
  
  const sections = doc.querySelectorAll('section, header, footer, div.section, div.container');
  
  if (sections.length > 0) {
    sections.forEach((section, idx) => {
      const id = `synthesized-${idx}-${Date.now()}`;
      const innerHtml = section.innerHTML.trim();
      const textContent = section.textContent || '';
      const h1 = section.querySelector('h1');
      const h2 = section.querySelector('h2');
      const h3s = section.querySelectorAll('h3');
      const buttons = section.querySelectorAll('button, a.btn, a.button');
      
      const blockStyles = section.getAttribute('style') || '';
      const blockClass = section.className || '';

      if (h1 || (h2 && buttons.length === 1 && textContent.length < 500)) {
        blocks.push({
          id,
          type: 'hero',
          content: {
            title: h1?.innerText || h2?.innerText || 'Hero Title',
            subtitle: section.querySelector('p')?.innerText || 'Subheading content',
            buttonText: (buttons[0] as HTMLElement)?.innerText || 'Get Started'
          },
          styles: blockStyles + (idx === 0 ? styles : ''), // Attach global styles to the first block
          className: blockClass
        });
      } else if (h2 && h3s.length > 1) {
        const items: any[] = [];
        h3s.forEach(h3 => {
          items.push({
            title: h3.innerText,
            desc: (h3.nextElementSibling as HTMLElement)?.innerText || (h3.parentElement?.querySelector('p')?.innerText) || ''
          });
        });
        blocks.push({
          id,
          type: 'features',
          content: { title: h2.innerText, items: items.slice(0, 6) },
          styles: blockStyles,
          className: blockClass
        });
      } else {
        blocks.push({
          id,
          type: 'content',
          content: { title: h2?.innerText || 'Section Content', html: innerHtml },
          styles: blockStyles,
          className: blockClass
        });
      }
    });
  } else {
    // If no sections found, treat the whole body (or content) as one content block
    blocks.push({ 
      id: `monolith-${Date.now()}`, 
      type: 'content', 
      content: { title: 'Imported Build', html: doc.body?.innerHTML || cleaned },
      styles: styles
    });
  }
  return blocks.filter(b => b.content.title !== '' || b.type === 'content');
};

// --- Sortable Item Component ---

const SortableBlock = ({ block, onEdit, onDelete, isSelected, designSystem }: { block: ComponentBlock, onEdit: (b: ComponentBlock) => void, onDelete: (id: string) => void, isSelected: boolean, designSystem: any }) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: block.id });
  const style = { transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 50 : 1, opacity: isDragging ? 0.5 : 1 };

  const renderPreview = () => {
    const primaryColor = designSystem?.palette?.primary || '#0074D9';
    const headingFont = designSystem?.typography?.heading || 'Inter';

    // Extract inline styles for React style prop
    const inlineStylesString = (block.styles || '').replace(/<style>[\s\S]*?<\/style>/gi, '').trim();
    const inlineStyles = inlineStylesString.split(';').reduce((acc: any, curr: string) => {
      const [key, val] = curr.split(':');
      if (key && val) {
        // Simple kebap to camelCase
        const camelKey = key.trim().replace(/-([a-z])/g, (g) => g[1].toUpperCase());
        acc[camelKey] = val.trim();
      }
      return acc;
    }, {});

    const containerProps = {
      className: block.className || (block.type === 'hero' ? "bg-zinc-950 p-12 text-center rounded-xl border border-zinc-800" : "bg-zinc-950 p-12 rounded-xl border border-zinc-800"),
      style: { ...inlineStyles }
    };

    const isImported = block.id.includes('synthesized') || block.id.startsWith('build-');

    const styleTags = block.styles?.match(/<style>[\s\S]*?<\/style>/gi) || [];

    switch (block.type) {
      case 'hero':
        return (
          <div {...containerProps}>
            {styleTags.map((s, i) => <style key={i} dangerouslySetInnerHTML={{ __html: s.replace(/<\/?style>/g, '') }} />)}
            <h1 className={isImported ? "" : "text-3xl font-mono uppercase tracking-tighter text-white mb-4"} style={isImported ? {} : { fontFamily: headingFont }}>{block.content.title}</h1>
            <p className={isImported ? "" : "text-sm text-zinc-500 max-w-md mx-auto mb-8 font-sans"}>{block.content.subtitle}</p>
            <button className={isImported ? "" : "px-8 py-3 bg-zinc-100 text-zinc-950 font-mono text-xs uppercase tracking-widest rounded-lg"} style={isImported ? {} : { backgroundColor: primaryColor, color: '#fff' }}>{block.content.buttonText}</button>
          </div>
        );
      case 'features':
        return (
          <div {...containerProps} className={block.className || "bg-zinc-950 p-12 rounded-xl border border-zinc-800"}>
            {styleTags.map((s, i) => <style key={i} dangerouslySetInnerHTML={{ __html: s.replace(/<\/?style>/g, '') }} />)}
            <h2 className={isImported ? "" : "tech-label text-zinc-500 mb-8 text-center"} style={isImported ? {} : { color: primaryColor }}>{block.content.title}</h2>
            <div className={isImported ? "" : "grid grid-cols-3 gap-6"}>
              {block.content.items.map((it: any, i: number) => (
                <div key={i} className={isImported ? "" : "text-center p-6 border border-zinc-900 rounded-lg"}>
                  <h4 className={isImported ? "" : "text-sm font-mono uppercase text-white mb-2"} style={isImported ? {} : { fontFamily: headingFont }}>{it.title}</h4>
                  <p className={isImported ? "" : "text-[10px] text-zinc-600 font-sans leading-relaxed"}>{it.desc}</p>
                </div>
              ))}
            </div>
          </div>
        );
      case 'pricing':
        return (
          <div {...containerProps} className={block.className || "bg-zinc-950 p-12 rounded-xl border border-zinc-800"}>
            {styleTags.map((s, i) => <style key={i} dangerouslySetInnerHTML={{ __html: s.replace(/<\/?style>/g, '') }} />)}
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
      case 'content':
        return (
          <div {...containerProps} className={block.className || "bg-zinc-100 p-12 rounded-xl border border-zinc-200 text-zinc-950 min-h-[200px] overflow-hidden"}>
            {styleTags.map((s, i) => <style key={i} dangerouslySetInnerHTML={{ __html: s.replace(/<\/?style>/g, '') }} />)}
            <h2 className="text-sm font-mono uppercase tracking-widest mb-6 border-b border-zinc-200 pb-2" style={{ color: primaryColor, fontFamily: headingFont }}>{block.content.title}</h2>
            <div className="prose prose-sm font-sans max-w-none prose-zinc" dangerouslySetInnerHTML={{ __html: block.content.html }} />
          </div>
        );
       case 'cta':
        return (
          <div {...containerProps} className={block.className || "p-12 rounded-xl text-center"} style={{ ...inlineStyles, backgroundColor: inlineStyles.backgroundColor || primaryColor }}>
            {styleTags.map((s, i) => <style key={i} dangerouslySetInnerHTML={{ __html: s.replace(/<\/?style>/g, '') }} />)}
            <h2 className="text-3xl font-mono uppercase tracking-tighter text-white mb-2" style={{ fontFamily: headingFont }}>{block.content.title}</h2>
            <p className="text-sm text-white/80 mb-8 font-sans">{block.content.subtitle}</p>
            <button className="px-8 py-4 bg-white font-mono text-xs uppercase tracking-widest rounded-lg font-bold" style={{ color: inlineStyles.backgroundColor || primaryColor }}>{block.content.buttonText}</button>
          </div>
        );
      default: return <div>Generic Component</div>;
    }
  };

  return (
    <div 
      ref={setNodeRef} 
      style={style} 
      className={`group relative mb-8 cursor-pointer transition-all ${isSelected ? 'ring-2 ring-[#0074D9] ring-offset-4 ring-offset-black' : 'hover:scale-[1.01]'}`}
      onClick={(e) => { e.stopPropagation(); onEdit(block); }}
    >
      <div className="absolute -left-12 top-0 flex flex-col gap-2 opacity-0 group-hover:opacity-100 transition-all">
        <div {...attributes} {...listeners} className="p-2 bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-500 hover:text-white cursor-grab active:cursor-grabbing">
          <Layers size={16} />
        </div>
        <button onClick={(e) => { e.stopPropagation(); onDelete(block.id); }} className="p-2 bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-500 hover:text-red-500 hover:border-red-500/50 transition-all">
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
  const navigate = useNavigate();
  
  const [project, setProject] = useState<any>(null);
  const [activeBuild, setActiveBuild] = useState<any>(null);
  const [blocks, setBlocks] = useState<ComponentBlock[]>([]);
  const [selectedBlock, setSelectedBlock] = useState<ComponentBlock | null>(null);
  const [viewDevice, setViewDevice] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [isSaving, setIsSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<'blocks' | 'settings'>('blocks');

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  useEffect(() => {
    if (!projectId) return;
    const projectRef = doc(db, 'projects', projectId);
    return onSnapshot(projectRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        setProject({ id: snapshot.id, ...data });
        
        // Load existing architect state if it exists and blocks are empty
        if (data.architectState?.blocks && blocks.length === 0) {
          setBlocks(data.architectState.blocks);
        }

        if (data.activeBuildId) {
           getDoc(doc(db, `projects/${projectId}/documents`, data.activeBuildId)).then(docSnap => {
             if (docSnap.exists()) setActiveBuild({ id: docSnap.id, ...docSnap.data() });
           });
        }
      }
    });
  }, [projectId, blocks.length]);

  const addBlock = (type: string) => {
    const newBlock: ComponentBlock = {
      id: `${type}-${Date.now()}`,
      type: type as any,
      content: { ...BLOCK_TEMPLATES[type] }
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

  const handleDragEnd = (event: any) => {
    const { active, over } = event;
    if (active.id !== over.id) {
      setBlocks((items) => {
        const oldIndex = items.findIndex(i => i.id === active.id);
        const newIndex = items.findIndex(i => i.id === over.id);
        return arrayMove(items, oldIndex, newIndex);
      });
    }
  };

  const handleSave = async () => {
    if (!projectId) return;
    setIsSaving(true);
    try {
      await updateDoc(doc(db, 'projects', projectId), {
        architectState: { blocks, updatedAt: serverTimestamp() }
      });
      toast.success("Architect Layout Synchronized");
    } catch (error) {
      toast.error("Sync Failed");
    } finally {
      setIsSaving(false);
    }
  };

  const importActiveBuild = () => {
    if (!activeBuild) {
      toast.error("No primary build found in Synthesis lab.");
      return;
    }
    const files = parseFiles(activeBuild.content);
    const htmlContent = files['index.html'] || files['main.html'] || activeBuild.content;
    const modularBlocks = parseHtmlToBlocks(htmlContent);
    setBlocks([...modularBlocks, ...blocks]);
    toast.success("Synthesis deconstructed into modular blocks.");
  };

  const [isPublishing, setIsPublishing] = useState(false);
  const handlePublish = async () => {
    if (!projectId || blocks.length === 0 || isPublishing) return;
    setIsPublishing(true);
    const toastId = toast.loading("Synthesizing release for Ship engine...");
    try {
      const ds = project?.designSystem;
      const primaryColor = ds?.palette?.primary || '#0074D9';
      const headingFont = ds?.typography?.heading || 'Inter';

      // Collect all global styles attached to blocks
      const globalStyles = blocks
        .map(b => b.styles?.match(/<style>([\s\S]*?)<\/style>/gi)?.map(s => s.replace(/<\/?style>/g, '')).join('\n') || '')
        .filter(s => s !== '')
        .join('\n');

      const renderedBlocks = blocks.map(b => {
        const styleAttr = b.styles ? `style="${b.styles.replace(/<style>[\s\S]*?<\/style>/gi, '').trim()}"` : '';
        const classAttr = b.className ? `class="${b.className}"` : '';
        const isImported = b.id.includes('synthesized') || b.id.startsWith('build-');
        
        switch (b.type) {
          case 'hero': 
            if (isImported) {
              return `<section ${classAttr} ${styleAttr}>
                <h1>${b.content.title}</h1>
                <p>${b.content.subtitle}</p>
                <button>${b.content.buttonText}</button>
              </section>`;
            }
            return `<section ${classAttr} ${styleAttr} style="${!b.styles ? 'background: #000; padding: 100px 20px; text-align: center;' : ''}">
              <h1 style="font-family: ${headingFont}; font-size: 3.5rem; color: #fff; margin: 0;">${b.content.title}</h1>
              <p style="color: #888; margin-top: 20px;">${b.content.subtitle}</p>
              <button style="background: ${primaryColor}; color: #fff; padding: 12px 30px; border: none; border-radius: 8px; margin-top: 40px; cursor: pointer;">${b.content.buttonText}</button>
            </section>`;
          case 'features':
            if (isImported) {
              return `<section ${classAttr} ${styleAttr}>
                <h2>${b.content.title}</h2>
                <div>
                  ${b.content.items.map((it: any) => `
                    <div>
                      <h3>${it.title}</h3>
                      <p>${it.desc}</p>
                    </div>
                  `).join('')}
                </div>
              </section>`;
            }
            return `<section ${classAttr} ${styleAttr} style="${!b.styles ? 'padding: 100px 20px; background: #050505;' : ''}">
              <h2 style="text-align: center; color: ${primaryColor}; margin-bottom: 60px;">${b.content.title}</h2>
              <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 30px; max-width: 1200px; margin: 0 auto;">
                ${b.content.items.map((it: any) => `
                  <div style="padding: 30px; border: 1px solid #1a1a1a; border-radius: 12px; text-align: center;">
                    <h3 style="color: #fff; margin-bottom: 15px;">${it.title}</h3>
                    <p style="color: #666; font-size: 0.9rem;">${it.desc}</p>
                  </div>
                `).join('')}
              </div>
            </section>`;
          case 'content': 
            return `<section ${classAttr} ${styleAttr} style="${!b.styles ? 'padding: 100px 20px; max-width: 800px; margin: 0 auto;' : ''}">
              <h2 style="font-family: ${headingFont}; color: ${primaryColor};">${b.content.title}</h2>
              <div style="margin-top: 30px; line-height: 1.6;">${b.content.html}</div>
            </section>`;
          default: return '';
        }
      }).join('\n');

      const fullHtml = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${project?.name}</title>
  <style>
    body { margin: 0; padding: 0; font-family: sans-serif; background: #000; color: #fff; }
    * { box-sizing: border-box; }
    ${globalStyles}
  </style>
</head>
<body>
  ${renderedBlocks}
</body>
</html>`;
      const docRef = await addDoc(collection(db, 'deployments'), {
        projectId,
        ownerId: auth.currentUser?.uid,
        title: `${project.name} - Release`,
        content: fullHtml,
        status: 'Live',
        deployedAt: serverTimestamp()
      });
      toast.success("Successfully deployed to Ship!");
    } catch (error) {
      toast.error("Publishing Failed");
    } finally {
      setIsPublishing(false);
      toast.dismiss(toastId);
    }
  };

  return (
    <div className="flex h-screen bg-black text-zinc-100 font-sans selection:bg-[#0074D9] selection:text-white">
      {/* Sidebar - Lab Controls */}
      <aside className="w-80 border-r border-zinc-900 bg-zinc-950 flex flex-col shrink-0">
        <div className="p-8 border-b border-zinc-900 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#0074D9] to-[#7FDBFF] flex items-center justify-center">
              <Sparkles size={16} className="text-white" />
            </div>
            <div>
              <h1 className="text-sm font-mono tracking-widest text-white uppercase italic">Architect.Lab</h1>
              <p className="text-[9px] font-mono text-zinc-600 uppercase tracking-widest">Visual Logic Engine</p>
            </div>
          </div>
        </div>

        <div className="p-4 flex gap-2">
          <button 
            onClick={() => setActiveTab('blocks')}
            className={`flex-1 py-3 text-[10px] font-mono uppercase tracking-widest rounded transition-all ${activeTab === 'blocks' ? 'bg-zinc-900 text-white' : 'text-zinc-600 hover:text-zinc-400'}`}
          >
            Modules
          </button>
          <button 
            onClick={() => setActiveTab('settings')}
            className={`flex-1 py-3 text-[10px] font-mono uppercase tracking-widest rounded transition-all ${activeTab === 'settings' ? 'bg-zinc-900 text-white' : 'text-zinc-600 hover:text-zinc-400'}`}
          >
            Project
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 no-scrollbar custom-scroll">
          {activeTab === 'blocks' ? (
            <div className="space-y-8">
               <div className="space-y-4">
                <button 
                  onClick={importActiveBuild}
                  className="w-full flex items-center justify-between p-4 bg-[#001F3F]/20 border border-[#0074D9]/30 rounded-xl hover:bg-[#001F3F]/40 transition-all group"
                >
                  <div className="flex items-center gap-3">
                    <Zap size={14} className="text-[#0074D9]" fill="currentColor" />
                    <div className="text-left">
                      <p className="text-[10px] font-mono uppercase text-white font-bold">Import Synthesis</p>
                      <p className="text-[8px] font-mono text-zinc-500 uppercase">Primary Build Deconstruction</p>
                    </div>
                  </div>
                  <ChevronRight size={14} className="text-zinc-700 group-hover:text-[#0074D9]" />
                </button>
              </div>

              <div className="space-y-3">
                <h3 className="text-[10px] font-mono uppercase tracking-widest text-zinc-500 mb-4 px-2">Core Blocks</h3>
                {Object.keys(BLOCK_TEMPLATES).map((type) => (
                  <button 
                    key={type}
                    onClick={() => addBlock(type)}
                    className="w-full flex items-center gap-4 p-4 bg-zinc-900/50 border border-zinc-900 rounded-xl hover:bg-zinc-900 hover:border-zinc-800 transition-all group"
                  >
                    <div className="w-10 h-10 rounded-lg bg-zinc-950 border border-zinc-900 flex items-center justify-center text-zinc-500 group-hover:text-white transition-colors">
                      {type === 'hero' ? <Layout size={18} /> : type === 'features' ? <Layers size={18} /> : type === 'content' ? <Type size={18} /> : <Box size={18} />}
                    </div>
                    <div className="text-left">
                      <p className="text-[10px] font-mono uppercase text-[#888888] group-hover:text-white transition-colors">{type}</p>
                      <p className="text-[9px] font-mono text-zinc-600 uppercase">Modular Unit</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="p-6 bg-zinc-900/50 border border-zinc-900 rounded-2xl">
                <h4 className="text-[10px] font-mono uppercase tracking-widest text-[#0074D9] mb-4">Design System</h4>
                <div className="space-y-4">
                   <div className="flex items-center justify-between">
                     <span className="text-xs text-zinc-400 font-mono uppercase">Primary</span>
                     <div className="w-6 h-6 rounded-full border border-zinc-800" style={{ backgroundColor: project?.designSystem?.palette?.primary || '#0074D9' }} />
                   </div>
                   <div className="flex items-center justify-between">
                     <span className="text-xs text-zinc-400 font-mono uppercase">Typeface</span>
                     <span className="text-[10px] text-white font-mono">{project?.designSystem?.typography?.heading || 'Inter'}</span>
                   </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="p-6 border-t border-zinc-900 bg-zinc-950/50 flex flex-col gap-3">
          <button 
            onClick={handleSave}
            disabled={isSaving}
            className="w-full h-12 bg-zinc-900 border border-zinc-800 rounded-lg text-[10px] font-mono uppercase tracking-widest text-zinc-400 hover:text-white hover:border-zinc-700 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
          >
            {isSaving ? <RefreshCw className="animate-spin" size={12} /> : <Save size={12} />}
            Sync State
          </button>
          <button 
            onClick={handlePublish}
            disabled={isPublishing}
            className="w-full h-12 bg-[#0074D9] rounded-lg text-[10px] font-mono uppercase tracking-[0.2em] font-bold text-white hover:bg-[#0074D9]/80 shadow-[0_0_20px_rgba(0,116,217,0.3)] flex items-center justify-center gap-2 transition-all disabled:opacity-50"
          >
            Deploy Matrix
          </button>
        </div>
      </aside>

      {/* Workspace */}
      <main className="flex-1 flex flex-col min-w-0 bg-black">
        <header className="h-16 border-b border-zinc-900 px-8 flex items-center justify-between bg-zinc-950/50 backdrop-blur-xl">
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
             <div className="hidden md:flex items-center h-8 bg-zinc-900/50 border border-zinc-900 rounded-full px-4 overflow-hidden">
                <Search size={12} className="text-zinc-600 mr-2" />
                <input type="text" placeholder="QUERY DOM..." className="bg-transparent border-none text-[8px] font-mono uppercase tracking-[3px] text-zinc-500 focus:outline-none w-32" />
             </div>
          </div>
        </header>

        {/* Canvas Area */}
        <div className="grow overflow-y-auto p-12 no-scrollbar bg-grid-pattern flex justify-center" onClick={() => setSelectedBlock(null)}>
          <div className={`transition-all duration-300 ${
            viewDevice === 'desktop' ? 'w-full max-w-5xl' : 
            viewDevice === 'tablet' ? 'w-[768px]' : 'w-[375px]'
          }`}>
            <DndContext collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={blocks} strategy={verticalListSortingStrategy}>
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
                    <div className="h-96 border-4 border-dashed border-zinc-900 rounded-[32px] flex flex-col items-center justify-center p-12 text-center group hover:border-[#0074D9]/30 transition-all">
                      <div className="w-16 h-16 bg-zinc-900/50 rounded-2xl flex items-center justify-center text-zinc-700 mb-6 group-hover:text-[#0074D9] transition-colors">
                        <Plus size={32} />
                      </div>
                      <h3 className="text-xl font-mono uppercase tracking-tighter text-zinc-500 mb-4 tracking-[0.2em]">Canvas Void</h3>
                      <p className="text-xs text-zinc-600 max-w-xs font-sans italic">Drop components from the sidebar to begin synthesizing your visual field.</p>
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
            <div className="p-8 border-b border-zinc-900 flex items-center justify-between bg-zinc-950/80 backdrop-blur-md">
              <div className="flex items-center gap-3">
                <Settings2 size={16} className="text-[#0074D9]" />
                <h2 className="text-xs font-mono uppercase tracking-[0.2em] text-white">Properties</h2>
              </div>
              <button onClick={() => setSelectedBlock(null)} className="p-2 hover:bg-zinc-900 rounded-lg text-zinc-500 hover:text-white transition-all">
                <Plus className="rotate-45" size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-8 no-scrollbar custom-scroll">
                <div className="space-y-6">
                  {(selectedBlock.id.startsWith('build-') || selectedBlock.id.includes('synthesized')) && (
                    <div className="p-4 bg-[#001F3F]/20 border border-[#0074D9]/30 rounded-xl mb-4">
                      <div className="flex items-center gap-2 text-[#0074D9] mb-1">
                        <Zap size={10} fill="currentColor" />
                        <span className="text-[8px] font-mono uppercase tracking-widest font-bold">Modular Intelligence</span>
                      </div>
                      <p className="text-[9px] text-zinc-500 uppercase tracking-widest leading-relaxed">
                        This component was deconstructed from your Synthesis build. You can now edit its properties granularly.
                      </p>
                    </div>
                  )}

                  <div className="space-y-6">
                    {Object.keys(selectedBlock.content).map(key => {
                      if (key === 'items' || key === 'plans') return null;
                      const value = selectedBlock.content[key];
                      const isMultiLine = key === 'html' || key === 'subtitle' || (typeof value === 'string' && value.length > 50);

                      return (
                        <div key={key} className="space-y-2">
                          <label className="text-[10px] font-mono text-zinc-600 uppercase tracking-[0.2em] block">{key}</label>
                          {isMultiLine ? (
                            <textarea
                              value={value}
                              onChange={(e) => updateBlockContent(selectedBlock.id, { ...selectedBlock.content, [key]: e.target.value })}
                              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg p-3 text-xs text-zinc-300 font-mono focus:outline-none focus:border-[#0074D9] transition-all min-h-[120px]"
                            />
                          ) : (
                            <input
                              type="text"
                              value={value}
                              onChange={(e) => updateBlockContent(selectedBlock.id, { ...selectedBlock.content, [key]: e.target.value })}
                              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg p-3 text-xs text-zinc-100 focus:outline-none focus:border-[#0074D9] transition-all"
                            />
                          )}
                        </div>
                      );
                    })}

                    {/* Array fields like Features or Pricing */}
                    {(selectedBlock.content.items || selectedBlock.content.plans)?.map((it: any, itIdx: number) => {
                       const arrayKey = selectedBlock.content.items ? 'items' : 'plans';
                       return (
                         <div key={itIdx} className="p-4 bg-zinc-900/30 border border-zinc-800 rounded-xl space-y-4">
                           <div className="flex items-center justify-between border-b border-zinc-800 pb-2 mb-2">
                             <span className="text-[9px] font-mono text-zinc-700 uppercase tracking-[0.2em]">{arrayKey.slice(0, -1)} #{itIdx + 1}</span>
                             <button 
                               onClick={() => {
                                 const nextArr = [...selectedBlock.content[arrayKey]];
                                 nextArr.splice(itIdx, 1);
                                 updateBlockContent(selectedBlock.id, { ...selectedBlock.content, [arrayKey]: nextArr });
                               }}
                               className="text-zinc-700 hover:text-red-500 transition-colors"
                             >
                               <Trash2 size={12} />
                             </button>
                           </div>
                           {Object.keys(it).map(subKey => (
                             <div key={subKey} className="space-y-1">
                               <label className="text-[8px] font-mono text-zinc-600 uppercase tracking-widest block">{subKey}</label>
                               <input 
                                 type="text"
                                 value={it[subKey]}
                                 onChange={(e) => {
                                   const nextArr = [...selectedBlock.content[arrayKey]];
                                   nextArr[itIdx] = { ...it, [subKey]: e.target.value };
                                   updateBlockContent(selectedBlock.id, { ...selectedBlock.content, [arrayKey]: nextArr });
                                 }}
                                 className="w-full bg-zinc-950 border border-zinc-900 rounded-lg p-2 text-xs text-zinc-300 focus:outline-none focus:border-[#0074D9]"
                               />
                             </div>
                           ))}
                         </div>
                       );
                    })}
                    
                    {(selectedBlock.type === 'features' || selectedBlock.type === 'pricing') && (
                      <button 
                        onClick={() => {
                          const arrayKey = selectedBlock.type === 'features' ? 'items' : 'plans';
                          const template = selectedBlock.type === 'features' ? { title: 'New Feature', desc: 'Description' } : { name: 'Tier', price: '$0', desc: 'Detail' };
                          updateBlockContent(selectedBlock.id, { ...selectedBlock.content, [arrayKey]: [...(selectedBlock.content[arrayKey] || []), template] });
                        }}
                        className="w-full py-4 border border-dashed border-zinc-800 rounded-xl text-[10px] font-mono uppercase tracking-[0.2em] text-zinc-600 hover:text-[#0074D9] hover:border-[#0074D9]/50 transition-all flex items-center justify-center gap-2"
                      >
                        <Plus size={12} /> Add Component Entry
                      </button>
                    )}
                  </div>
                </div>
            </div>

            <div className="p-8 border-t border-zinc-900 bg-zinc-950/80">
              <button 
                onClick={() => setSelectedBlock(null)}
                className="w-full py-4 bg-zinc-900 border border-zinc-800 text-zinc-100 rounded-xl font-mono uppercase text-[10px] tracking-[3px] hover:border-[#0074D9]/50 hover:bg-[#001F3F]/20 transition-all group"
              >
                Sync Component
              </button>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
    </div>
  );
}
