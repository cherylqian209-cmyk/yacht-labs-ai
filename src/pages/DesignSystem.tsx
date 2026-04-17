import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { 
  Brush, 
  Palette, 
  Type, 
  Square, 
  Layout, 
  Plus, 
  Save, 
  Trash2, 
  Copy,
  ChevronRight,
  Monitor,
  Tablet,
  Smartphone,
  Check
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { db, doc, onSnapshot, updateDoc, serverTimestamp } from '../firebase';
import { toast } from 'sonner';
import { trackUserAction } from '../lib/events';
import { auth } from '../firebase';

interface DesignSystemData {
  colors: {
    primary: string;
    secondary: string;
    accent: string;
    background: string;
    surface: string;
    text: string;
  };
  typography: {
    headingFont: string;
    bodyFont: string;
    baseSize: string;
  };
  spacing: {
    unit: number;
    radius: string;
  };
  library: any[];
}

const DEFAULT_DESIGN: DesignSystemData = {
  colors: {
    primary: '#0074D9',
    secondary: '#7FDBFF',
    accent: '#B10DC9',
    background: '#050505',
    surface: '#111111',
    text: '#FFFFFF'
  },
  typography: {
    headingFont: 'Inter',
    bodyFont: 'Inter',
    baseSize: '16px'
  },
  spacing: {
    unit: 4,
    radius: '8px'
  },
  library: []
};

const DesignSystem: React.FC<{ profile: any }> = ({ profile }) => {
  const [searchParams] = useSearchParams();
  const projectId = searchParams.get('project');
  const [project, setProject] = useState<any>(null);
  const [design, setDesign] = useState<DesignSystemData>(DEFAULT_DESIGN);
  const [activeTab, setActiveTab] = useState<'colors' | 'typography' | 'library'>('colors');
  const [isSaving, setIsSaving] = useState(false);
  const [showPatternModal, setShowPatternModal] = useState(false);
  const [newPattern, setNewPattern] = useState({ name: '', description: '', type: 'component' });
  const [openFontDropdown, setOpenFontDropdown] = useState<'heading' | 'body' | null>(null);

  const FontSelector = ({ label, value, onSelect, type }: { label: string, value: string, onSelect: (val: string) => void, type: 'heading' | 'body' }) => {
    const fonts = type === 'heading' ? ['Inter', 'Space Grotesk', 'JetBrains Mono', 'Outfit'] : ['Inter', 'Outfit', 'Roboto', 'Geist'];
    const isOpen = openFontDropdown === type;

    return (
      <div className="space-y-2 relative">
        <label className="text-[9px] font-mono text-zinc-500 uppercase">{label}</label>
        <button 
          onClick={() => setOpenFontDropdown(isOpen ? null : type)}
          className={`w-full flex items-center justify-between bg-zinc-900 border border-zinc-800 rounded-lg px-4 py-3 text-xs font-mono uppercase transition-all ${isOpen ? 'border-zinc-600 ring-1 ring-zinc-600 ring-offset-2 ring-offset-black' : 'hover:border-zinc-700'}`}
        >
          <span className="text-white">{value}</span>
          <ChevronRight size={14} className={`transition-transform duration-300 ${isOpen ? 'rotate-90' : ''}`} />
        </button>
        
        <AnimatePresence>
          {isOpen && (
            <motion.div 
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="absolute z-[100] top-[75px] left-0 right-0 bg-[#0A0A0A] border border-zinc-800 rounded-xl shadow-2xl overflow-hidden backdrop-blur-xl"
            >
              {fonts.map((font) => (
                <button
                  key={font}
                  onClick={() => {
                    onSelect(font);
                    setOpenFontDropdown(null);
                  }}
                  className={`w-full flex items-center justify-between px-4 py-3 text-left hover:bg-zinc-900 transition-all group ${value === font ? 'bg-zinc-900/50' : ''}`}
                >
                  <span className={`text-xs font-mono uppercase ${value === font ? 'text-[#0074D9]' : 'text-zinc-500 group-hover:text-white'}`}>{font}</span>
                  {value === font && <Check size={12} className="text-[#0074D9]" />}
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  };

  useEffect(() => {
    if (!projectId) return;

    const unsubscribe = onSnapshot(doc(db, 'projects', projectId), (doc) => {
      if (doc.exists()) {
        const data = doc.data();
        setProject(data);
        if (data.designSystem) {
          setDesign(data.designSystem);
        }
      }
    });

    return () => unsubscribe();
  }, [projectId]);

  const handleSave = async () => {
    if (!projectId) return;
    setIsSaving(true);
    try {
      await updateDoc(doc(db, 'projects', projectId), {
        designSystem: design,
        updatedAt: serverTimestamp()
      });
      if (auth.currentUser) {
        trackUserAction(auth.currentUser.uid, 'design_system_updated', `Synchronized design library for project`, 'Design', projectId);
      }
      toast.success('Design System Synchronized');
    } catch (error) {
      console.error('Failed to save design system:', error);
      toast.error('Sync failed');
    } finally {
      setIsSaving(false);
    }
  };

  const updateColor = (key: keyof DesignSystemData['colors'], value: string) => {
    setDesign(prev => ({
      ...prev,
      colors: { ...prev.colors, [key]: value }
    }));
  };

  const updateTypo = (key: keyof DesignSystemData['typography'], value: string) => {
    setDesign(prev => ({
      ...prev,
      typography: { ...prev.typography, [key]: value }
    }));
  };

  if (!projectId) {
    return (
      <div className="h-full flex items-center justify-center text-zinc-500 font-mono text-xs uppercase tracking-widest">
        Select a project to access the Design Lab
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-black text-white">
      {/* Header */}
      <header className="px-8 py-6 border-b border-zinc-900 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 bg-zinc-900 rounded-xl flex items-center justify-center">
            <Brush size={20} className="text-zinc-400" />
          </div>
          <div>
            <h1 className="text-lg font-mono uppercase tracking-widest text-white">Architectural Identity</h1>
            <p className="text-[10px] text-zinc-500 uppercase tracking-widest mt-0.5">Define your core design primitives</p>
          </div>
        </div>
        <button 
          onClick={handleSave}
          disabled={isSaving}
          className="flex items-center gap-2 px-6 py-2 bg-white text-black rounded-lg text-xs font-mono font-bold uppercase tracking-widest hover:bg-zinc-200 transition-all disabled:opacity-50"
        >
          {isSaving ? <Plus className="animate-spin" size={14} /> : <Save size={14} />}
          Synchronize Library
        </button>
      </header>

      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar Controls */}
        <aside className="w-80 border-r border-zinc-900 bg-zinc-950/50 p-6 space-y-8 overflow-y-auto">
          <nav className="flex flex-col gap-2">
            {[
              { id: 'colors', label: 'Color Theory', icon: Palette },
              { id: 'typography', label: 'Font Matrix', icon: Type },
              { id: 'library', label: 'Pattern Library', icon: Layout },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${
                  activeTab === tab.id 
                    ? 'bg-zinc-900 text-white border border-zinc-800' 
                    : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                <tab.icon size={16} />
                <span className="text-xs font-mono uppercase tracking-widest">{tab.label}</span>
              </button>
            ))}
          </nav>

          <div className="pt-8 border-t border-zinc-900">
            {activeTab === 'colors' && (
              <div className="space-y-6">
                <h3 className="text-[10px] font-mono text-zinc-600 uppercase tracking-widest mb-4">Color Palette</h3>
                {Object.entries(design.colors).map(([key, value]) => (
                  <div key={key} className="space-y-2">
                    <label className="text-[9px] font-mono text-zinc-500 uppercase flex justify-between">
                      {key} <span>{value}</span>
                    </label>
                    <div className="flex gap-2">
                      <input 
                        type="color" 
                        value={value}
                        onChange={(e) => updateColor(key as any, e.target.value)}
                        className="w-8 h-8 rounded border border-zinc-800 cursor-pointer overflow-hidden"
                      />
                      <input 
                        type="text" 
                        value={value}
                        onChange={(e) => updateColor(key as any, e.target.value)}
                        className="flex-1 bg-zinc-900 border border-zinc-800 rounded px-2 text-[10px] font-mono uppercase"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'typography' && (
              <div className="space-y-6">
                <h3 className="text-[10px] font-mono text-zinc-600 uppercase tracking-widest mb-4">Typography Engine</h3>
                <FontSelector 
                  label="Heading Font"
                  value={design.typography.headingFont}
                  onSelect={(val) => updateTypo('headingFont', val)}
                  type="heading"
                />
                <FontSelector 
                  label="Body Font"
                  value={design.typography.bodyFont}
                  onSelect={(val) => updateTypo('bodyFont', val)}
                  type="body"
                />
              </div>
            )}

            {activeTab === 'library' && (
              <div className="space-y-6">
                <div className="flex flex-col gap-4">
                  {design.library.length === 0 ? (
                    <div className="text-center py-12 space-y-4">
                      <Square className="mx-auto text-zinc-800" size={32} />
                      <p className="text-[10px] text-zinc-600 uppercase leading-relaxed font-mono">
                        No custom blueprints defined.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {design.library.map((item, idx) => (
                        <div key={idx} className="p-4 bg-zinc-900 border border-zinc-800 rounded-xl relative group">
                          <div className="flex justify-between items-start mb-1">
                            <h4 className="text-[10px] font-mono uppercase text-white">{item.name}</h4>
                            <button 
                              onClick={() => {
                                const newLib = [...design.library];
                                newLib.splice(idx, 1);
                                setDesign(prev => ({ ...prev, library: newLib }));
                              }}
                              className="opacity-0 group-hover:opacity-100 text-zinc-600 hover:text-red-500 transition-all"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                          <p className="text-[9px] text-zinc-500 font-sans">{item.description}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  
                  <button 
                    onClick={() => setShowPatternModal(true)}
                    className="mt-4 w-full px-4 py-3 border border-dashed border-zinc-800 text-zinc-500 text-[10px] font-mono uppercase hover:border-zinc-700 hover:text-zinc-300 transition-all rounded-xl flex items-center justify-center gap-2"
                  >
                    <Plus size={14} />
                    Define New Pattern
                  </button>
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* Preview Stage */}
        <main className="flex-1 bg-zinc-900 flex items-center justify-center p-12 overflow-y-auto">
          <div 
            className="w-full max-w-4xl p-12 bg-black rounded-3xl border border-zinc-800 shadow-2xl space-y-12"
            style={{ 
              backgroundColor: design.colors.background,
              color: design.colors.text,
              fontFamily: design.typography.bodyFont 
            }}
          >
            {/* Visual Preview */}
            <section className="space-y-6">
              <h2 
                className="text-4xl font-bold tracking-tighter"
                style={{ 
                  fontFamily: design.typography.headingFont,
                  color: design.colors.primary 
                }}
              >
                The Architecture of Design.
              </h2>
              <p className="text-lg opacity-80 leading-relaxed font-light">
                Design is not just what it looks like and feels like. Design is how it works. This identity defines the emotional resonance of your digital presence.
              </p>
              
              <div className="flex gap-4">
                <button 
                  className="px-8 py-3 rounded-lg font-bold uppercase tracking-widest text-sm"
                  style={{ backgroundColor: design.colors.primary, color: design.colors.background }}
                >
                  Primary Action
                </button>
                <button 
                  className="px-8 py-3 rounded-lg font-bold border-2 uppercase tracking-widest text-sm"
                  style={{ borderColor: design.colors.secondary, color: design.colors.secondary }}
                >
                  Secondary Layer
                </button>
              </div>
            </section>

            {/* Component Cards */}
            <div className="grid grid-cols-2 gap-8">
              <div 
                className="p-8 rounded-2xl border"
                style={{ backgroundColor: design.colors.surface, borderColor: design.colors.surface === '#111111' ? '#222222' : design.colors.surface }}
              >
                <h4 
                  className="text-xl font-bold mb-4"
                  style={{ color: design.colors.accent }}
                >
                  Accent Highlight
                </h4>
                <p className="text-sm opacity-60 leading-relaxed">
                  Surface containers provide visual hierarchy and separation between logical modules.
                </p>
              </div>
              <div 
                className="p-8 rounded-2xl border border-dashed border-zinc-800"
              >
                <h4 className="text-xl font-bold mb-4 opacity-40">System Metadata</h4>
                <div className="space-y-3">
                  {[1, 2, 3].map(i => (
                    <div key={i} className="flex items-center gap-3">
                      <Check size={14} className="text-zinc-500" />
                      <div className="h-1 flex-1 bg-zinc-900 rounded-full" />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Spec Footer */}
            <div className="pt-12 border-t border-zinc-900 flex justify-between text-[10px] font-mono text-zinc-600 uppercase tracking-widest">
              <span>{design.typography.headingFont} / {design.typography.bodyFont}</span>
              <div className="flex gap-2">
                {Object.values(design.colors).map((c, i) => (
                  <div key={i} className="w-4 h-4 rounded-full border border-zinc-800" style={{ backgroundColor: c }} />
                ))}
              </div>
            </div>
          </div>
        </main>
      </div>
      <AnimatePresence>
        {showPatternModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-black border border-zinc-800 p-8 rounded-2xl w-full max-w-md space-y-6"
            >
              <h2 className="text-sm font-mono uppercase tracking-widest text-white">Define Pattern Blueprint</h2>
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-[9px] font-mono text-zinc-500 uppercase">Pattern Name</label>
                  <input 
                    type="text" 
                    value={newPattern.name}
                    onChange={(e) => setNewPattern(prev => ({ ...prev, name: e.target.value }))}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded px-3 py-2 text-xs font-mono uppercase"
                    placeholder="e.g. Navigation Header"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[9px] font-mono text-zinc-500 uppercase">Description</label>
                  <textarea 
                    value={newPattern.description}
                    onChange={(e) => setNewPattern(prev => ({ ...prev, description: e.target.value }))}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded px-3 py-2 text-xs font-sans h-24"
                    placeholder="Describe the atomic behavior of this pattern..."
                  />
                </div>
              </div>
              <div className="flex gap-4">
                <button 
                  onClick={() => setShowPatternModal(false)}
                  className="flex-1 py-3 border border-zinc-800 text-zinc-500 rounded font-mono uppercase text-[10px] hover:bg-zinc-900 transition-all"
                >
                  Cancel
                </button>
                <button 
                  onClick={() => {
                    if (!newPattern.name) return;
                    setDesign(prev => ({
                      ...prev,
                      library: [...(prev.library || []), { ...newPattern, id: Date.now() }]
                    }));
                    setShowPatternModal(false);
                    setNewPattern({ name: '', description: '', type: 'component' });
                    toast.success('Pattern added to system library');
                  }}
                  className="flex-1 py-3 bg-white text-black rounded font-mono uppercase text-[10px] font-bold hover:bg-zinc-200 transition-all"
                >
                  Add to Library
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default DesignSystem;
