import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Store, Search, Filter, Download, Lock, CheckCircle, 
  ArrowRight, Code2, Zap, Layers, Star, X, Terminal,
  Cpu, LayoutTemplate, Rocket, ShieldCheck, ExternalLink
} from 'lucide-react';
import { db, auth } from '../firebase';
import { collection, query, getDocs, addDoc, serverTimestamp, orderBy } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { getDefaultPipelineProjectState } from '../lib/projectState';

// --- SEED DATA ---
const DEFAULT_MARKETPLACE_ITEMS = [
  {
    id: 'item-1',
    title: 'SaaS Starter Kit',
    description: 'A complete Next.js + Firebase boilerplate with authentication, Stripe billing, and a user dashboard. Get to MRR faster.',
    category: 'Template',
    price: 0,
    author: 'Yacht Labs',
    metrics: { installs: 1240, revenue: 0, engagement: 98 },
    files: {
      'architecture.md': '# SaaS Starter Kit\n\nIncludes Auth, Billing, and Dashboard.',
      'index.html': '<h1>SaaS Starter</h1>'
    },
    icon: LayoutTemplate,
    color: 'text-blue-400',
    bgColor: 'bg-blue-400/10'
  },
  {
    id: 'item-2',
    title: 'AI Customer Support Agent',
    description: 'An autonomous agent workflow that connects to your Zendesk/Intercom and resolves 60% of L1 support tickets using GPT-4o.',
    category: 'AI Workflow',
    price: -1, // Pro
    author: 'Yacht Labs',
    metrics: { installs: 850, revenue: 0, engagement: 95 },
    files: {
      'agent.ts': '// AI Support Agent Logic\nimport OpenAI from "openai";'
    },
    icon: Cpu,
    color: 'text-emerald-400',
    bgColor: 'bg-emerald-400/10'
  },
  {
    id: 'item-3',
    title: 'Fintech Dashboard UI',
    description: 'High-density, data-rich financial dashboard components. Includes charts, transaction tables, and portfolio summaries.',
    category: 'UI Kit',
    price: 49,
    author: 'DesignSystems Inc',
    metrics: { installs: 320, revenue: 15680, engagement: 92 },
    files: {
      'dashboard.tsx': 'export default function Dashboard() { return <div>Fintech</div> }'
    },
    icon: Layers,
    color: 'text-purple-400',
    bgColor: 'bg-purple-400/10'
  },
  {
    id: 'item-4',
    title: 'Programmatic SEO Engine',
    description: 'Generate thousands of SEO-optimized landing pages dynamically based on a dataset. Perfect for directories and marketplaces.',
    category: 'Growth System',
    price: 99,
    author: 'GrowthHackers',
    metrics: { installs: 210, revenue: 20790, engagement: 88 },
    files: {
      'seo-engine.ts': '// Generates pages based on CSV data'
    },
    icon: Rocket,
    color: 'text-orange-400',
    bgColor: 'bg-orange-400/10'
  },
  {
    id: 'item-5',
    title: 'Web3 DApp Boilerplate',
    description: 'Connect wallets, interact with smart contracts, and build decentralized applications instantly. Includes wagmi and viem.',
    category: 'Template',
    price: 0,
    author: 'CryptoBuilders',
    metrics: { installs: 560, revenue: 0, engagement: 85 },
    files: {
      'web3.ts': '// Web3 connection logic'
    },
    icon: Zap,
    color: 'text-yellow-400',
    bgColor: 'bg-yellow-400/10'
  },
  {
    id: 'item-6',
    title: 'Newsletter CRM',
    description: 'Manage subscribers, send broadcasts, and track open rates. A lightweight alternative to Mailchimp built on your own infra.',
    category: 'System',
    price: -1, // Pro
    author: 'Yacht Labs',
    metrics: { installs: 430, revenue: 0, engagement: 91 },
    files: {
      'crm.ts': '// Newsletter logic'
    },
    icon: ShieldCheck,
    color: 'text-rose-400',
    bgColor: 'bg-rose-400/10'
  },
  {
    id: 'item-7',
    title: 'E-commerce Recommendation Engine',
    description: 'Personalize product recommendations for your users based on their browsing history and purchase behavior using vector search.',
    category: 'AI Workflow',
    price: 149,
    author: 'DataWizards',
    metrics: { installs: 150, revenue: 22350, engagement: 96 },
    files: {
      'recommend.ts': '// Vector search logic'
    },
    icon: Star,
    color: 'text-cyan-400',
    bgColor: 'bg-cyan-400/10'
  },
  {
    id: 'item-8',
    title: 'Internal Admin Panel',
    description: 'A robust admin panel template with role-based access control (RBAC), data tables, and user management.',
    category: 'Template',
    price: 0,
    author: 'Yacht Labs',
    metrics: { installs: 1890, revenue: 0, engagement: 89 },
    files: {
      'admin.tsx': '// Admin panel components'
    },
    icon: Terminal,
    color: 'text-zinc-400',
    bgColor: 'bg-zinc-400/10'
  },
  {
    id: 'item-9',
    title: 'Voice AI Outbound Caller',
    description: 'Set up an autonomous voice agent that makes outbound calls to leads, qualifies them, and books meetings directly on your calendar.',
    category: 'AI Workflow',
    price: 299,
    author: 'FutureVoice',
    metrics: { installs: 85, revenue: 25415, engagement: 99 },
    files: {
      'voice.ts': '// Twilio + Gemini Voice integration'
    },
    icon: Zap,
    color: 'text-red-400',
    bgColor: 'bg-red-400/10'
  }
];

export default function Marketplace({ profile }: { profile?: any }) {
  const [items, setItems] = useState<any[]>(DEFAULT_MARKETPLACE_ITEMS);
  const [loading, setLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState<any | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [isDeploying, setIsDeploying] = useState(false);
  const navigate = useNavigate();

  const categories = ['All', 'Template', 'AI Workflow', 'UI Kit', 'Growth System', 'System'];

  useEffect(() => {
    const fetchItems = async () => {
      try {
        const q = query(collection(db, 'marketplace'), orderBy('createdAt', 'desc'));
        const snapshot = await getDocs(q);
        if (!snapshot.empty) {
          const fetchedItems = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
          setItems(fetchedItems);
        }
      } catch (error) {
        console.error('Error fetching marketplace items:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchItems();
  }, []);

  const filteredItems = items.filter(item => {
    const matchesSearch = item.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          item.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = activeCategory === 'All' || item.category === activeCategory;
    return matchesSearch && matchesCategory;
  });

  const handleDeploy = async (item: any) => {
    if (!auth.currentUser) {
      toast.error('Please sign in to deploy this item.');
      navigate('/#auth');
      return;
    }

    if (item.price > 0) {
      toast.info('Stripe integration required for paid items. (Mocking success)');
      // In a real app, redirect to Stripe Checkout here
    } else if (item.price === -1 && !profile?.isPro) {
      toast.error('This item requires a Pro subscription.');
      return;
    }

    setIsDeploying(true);
    try {
      // 1. Create a new project
      const projectRef = await addDoc(collection(db, 'projects'), {
        name: item.title,
        description: `Deployed from Marketplace: ${item.description}`,
        ownerId: auth.currentUser.uid,
        autopilot: false,
        isLaunched: false,
        ...getDefaultPipelineProjectState(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      // 2. Create documents for each file in the template
      if (item.files) {
        for (const [filename, content] of Object.entries(item.files)) {
          await addDoc(collection(db, `projects/${projectRef.id}/documents`), {
            title: filename,
            content: content,
            projectId: projectRef.id,
            ownerId: auth.currentUser.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          });
        }
      } else {
        // Fallback if no files defined
        await addDoc(collection(db, `projects/${projectRef.id}/documents`), {
          title: 'Architecture.md',
          content: `# ${item.title}\n\nDeployed from Marketplace.`,
          projectId: projectRef.id,
          ownerId: auth.currentUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      }

      toast.success(`${item.title} deployed successfully!`);
      setSelectedItem(null);
      navigate(`/studio/build?project=${projectRef.id}`);
    } catch (error: any) {
      console.error('Deployment error:', error);
      toast.error(`Failed to deploy: ${error.message}`);
    } finally {
      setIsDeploying(false);
    }
  };

  const getPriceDisplay = (price: number) => {
    if (price === 0) return <span className="text-emerald-400 font-mono text-sm uppercase tracking-widest">Free</span>;
    if (price === -1) return <span className="text-purple-400 font-mono text-sm uppercase tracking-widest flex items-center gap-1"><Zap size={14} /> Pro</span>;
    return <span className="text-white font-mono text-sm uppercase tracking-widest">${price}</span>;
  };

  return (
    <div className={`min-h-screen bg-[#050505] text-white ${!profile ? 'pt-24' : ''}`}>
      {/* Public Header (if not in studio) */}
      {!profile && (
        <header className="fixed top-0 left-0 right-0 z-50 bg-[#050505]/80 backdrop-blur-md border-b border-[#222222]">
          <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
            <div className="flex items-center gap-3 cursor-pointer" onClick={() => navigate('/')}>
              <div className="grid grid-cols-3 gap-0.5 w-5 h-5">
                {[...Array(9)].map((_, i) => (
                  <div key={i} className={`w-full h-full ${i % 2 === 0 ? 'bg-white' : 'bg-[#333333]'}`} />
                ))}
              </div>
              <span className="font-mono text-xl tracking-tighter uppercase">Yacht Labs</span>
            </div>
            <button 
              onClick={() => navigate('/#auth')}
              className="px-4 py-2 bg-white text-black text-xs font-mono uppercase tracking-widest font-bold hover:bg-zinc-200 transition-colors"
            >
              Sign In
            </button>
          </div>
        </header>
      )}

      <div className="max-w-7xl mx-auto px-6 py-12">
        {/* Header Section */}
        <div className="mb-12">
          <div className="flex items-center gap-3 mb-4">
            <Store className="text-[#0074D9]" size={32} />
            <h1 className="text-4xl font-mono uppercase tracking-tighter">Marketplace</h1>
          </div>
          <p className="text-[#888888] font-light max-w-2xl text-lg">
            Discover high-quality, ready-to-use project templates, growth systems, and AI workflows. 
            Deploy them instantly into your workspace.
          </p>
        </div>

        {/* Filters & Search */}
        <div className="flex flex-col md:flex-row gap-4 mb-12 items-center justify-between bg-[#0A0A0A] p-4 rounded-xl border border-[#222222]">
          <div className="flex items-center gap-2 overflow-x-auto w-full md:w-auto pb-2 md:pb-0 hide-scrollbar">
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`px-4 py-2 rounded-lg font-mono text-xs uppercase tracking-widest whitespace-nowrap transition-all ${
                  activeCategory === cat 
                    ? 'bg-[#111111] text-white border border-[#333333]' 
                    : 'text-[#888888] hover:text-white border border-transparent hover:bg-[#111111]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <div className="relative w-full md:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#555555]" size={16} />
            <input 
              type="text"
              placeholder="Search assets..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#111111] border border-[#222222] rounded-lg py-2 pl-10 pr-4 text-sm text-white placeholder:text-[#555555] focus:outline-none focus:border-[#0074D9] transition-colors font-mono"
            />
          </div>
        </div>

        {/* Grid */}
        {loading ? (
          <div className="flex justify-center py-32">
            <div className="w-8 h-8 border-2 border-[#333333] border-t-[#0074D9] rounded-full animate-spin" />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredItems.map((item, index) => {
              const Icon = item.icon || Layers;
              return (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: index * 0.05 }}
                  onClick={() => setSelectedItem(item)}
                  className="group bg-[#0A0A0A] border border-[#222222] rounded-xl overflow-hidden cursor-pointer hover:border-[#0074D9]/50 hover:shadow-[0_0_20px_rgba(0,116,217,0.05)] transition-all flex flex-col h-full"
                >
                  <div className="p-6 flex-1">
                    <div className="flex items-start justify-between mb-4">
                      <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${item.bgColor || 'bg-[#111111]'}`}>
                        <Icon className={item.color || 'text-white'} size={24} />
                      </div>
                      <div className="bg-[#111111] border border-[#222222] px-3 py-1 rounded-full">
                        {getPriceDisplay(item.price)}
                      </div>
                    </div>
                    <h3 className="text-xl font-mono uppercase tracking-tight mb-2 group-hover:text-[#0074D9] transition-colors">{item.title}</h3>
                    <p className="text-[#888888] text-sm font-light line-clamp-3 mb-4">{item.description}</p>
                  </div>
                  <div className="px-6 py-4 border-t border-[#222222] bg-[#080808] flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-1.5 text-[#555555] text-xs font-mono">
                        <Download size={14} />
                        {item.metrics?.installs.toLocaleString() || 0}
                      </div>
                      <div className="flex items-center gap-1.5 text-[#555555] text-xs font-mono">
                        <Star size={14} />
                        {item.metrics?.engagement || 0}%
                      </div>
                    </div>
                    <span className="text-xs font-mono uppercase tracking-widest text-[#555555]">{item.category}</span>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}

        {filteredItems.length === 0 && !loading && (
          <div className="text-center py-32 border border-dashed border-[#222222] rounded-xl">
            <Search className="mx-auto text-[#333333] mb-4" size={48} />
            <h3 className="text-xl font-mono uppercase tracking-tight text-[#888888] mb-2">No items found</h3>
            <p className="text-[#555555] font-light">Try adjusting your search or filters.</p>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      <AnimatePresence>
        {selectedItem && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 md:p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedItem(null)}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-4xl max-h-[90vh] bg-[#0A0A0A] border border-[#222222] rounded-2xl overflow-hidden shadow-2xl flex flex-col md:flex-row"
            >
              {/* Left Column: Info */}
              <div className="flex-1 p-8 overflow-y-auto border-r border-[#222222]">
                <button 
                  onClick={() => setSelectedItem(null)}
                  className="absolute top-4 right-4 md:hidden text-[#555555] hover:text-white"
                >
                  <X size={24} />
                </button>
                
                <div className="flex items-center gap-3 mb-6">
                  <span className="px-3 py-1 bg-[#111111] border border-[#222222] rounded-full text-xs font-mono uppercase tracking-widest text-[#888888]">
                    {selectedItem.category}
                  </span>
                  <span className="text-xs font-mono text-[#555555]">by {selectedItem.author}</span>
                </div>

                <h2 className="text-3xl font-mono uppercase tracking-tighter mb-4">{selectedItem.title}</h2>
                <p className="text-[#888888] font-light text-lg mb-8 leading-relaxed">
                  {selectedItem.description}
                </p>

                <div className="space-y-6">
                  <div>
                    <h4 className="text-xs font-mono uppercase tracking-widest text-[#555555] mb-3">What's Included</h4>
                    <ul className="space-y-2">
                      {selectedItem.files && Object.keys(selectedItem.files).map(file => (
                        <li key={file} className="flex items-center gap-2 text-sm text-[#cccccc] font-mono bg-[#111111] p-2 rounded-lg border border-[#222222]">
                          <Code2 size={16} className="text-[#0074D9]" />
                          {file}
                        </li>
                      ))}
                      {!selectedItem.files && (
                        <li className="flex items-center gap-2 text-sm text-[#cccccc] font-mono bg-[#111111] p-2 rounded-lg border border-[#222222]">
                          <LayoutTemplate size={16} className="text-[#0074D9]" />
                          Full Project Architecture
                        </li>
                      )}
                    </ul>
                  </div>

                  <div>
                    <h4 className="text-xs font-mono uppercase tracking-widest text-[#555555] mb-3">Social Proof</h4>
                    <div className="grid grid-cols-3 gap-4">
                      <div className="bg-[#111111] border border-[#222222] p-4 rounded-xl text-center">
                        <div className="text-2xl font-mono text-white mb-1">{selectedItem.metrics?.installs.toLocaleString() || 0}</div>
                        <div className="text-[10px] font-mono uppercase tracking-widest text-[#555555]">Installs</div>
                      </div>
                      <div className="bg-[#111111] border border-[#222222] p-4 rounded-xl text-center">
                        <div className="text-2xl font-mono text-white mb-1">{selectedItem.metrics?.engagement || 0}%</div>
                        <div className="text-[10px] font-mono uppercase tracking-widest text-[#555555]">Engagement</div>
                      </div>
                      <div className="bg-[#111111] border border-[#222222] p-4 rounded-xl text-center">
                        <div className="text-2xl font-mono text-emerald-400 mb-1">
                          ${selectedItem.metrics?.revenue >= 1000 ? `${(selectedItem.metrics.revenue / 1000).toFixed(1)}k` : selectedItem.metrics?.revenue || 0}
                        </div>
                        <div className="text-[10px] font-mono uppercase tracking-widest text-[#555555]">Gen. Rev</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Action */}
              <div className="w-full md:w-80 bg-[#080808] p-8 flex flex-col relative">
                <button 
                  onClick={() => setSelectedItem(null)}
                  className="absolute top-4 right-4 hidden md:block text-[#555555] hover:text-white transition-colors"
                >
                  <X size={24} />
                </button>

                <div className="flex-1 flex flex-col justify-center">
                  <div className="text-center mb-8">
                    <div className="text-sm font-mono uppercase tracking-widest text-[#555555] mb-2">Price</div>
                    <div className="text-4xl font-mono tracking-tighter">
                      {selectedItem.price === 0 ? 'Free' : selectedItem.price === -1 ? 'Pro Only' : `$${selectedItem.price}`}
                    </div>
                  </div>

                  <button
                    onClick={() => handleDeploy(selectedItem)}
                    disabled={isDeploying}
                    className={`w-full py-4 rounded-xl font-mono text-sm uppercase tracking-widest font-bold flex items-center justify-center gap-2 transition-all ${
                      isDeploying 
                        ? 'bg-[#333333] text-[#888888] cursor-not-allowed'
                        : selectedItem.price === -1 && !profile?.isPro
                          ? 'bg-purple-500/10 text-purple-400 border border-purple-500/20 hover:bg-purple-500/20'
                          : 'bg-white text-black hover:bg-zinc-200 hover:scale-[1.02]'
                    }`}
                  >
                    {isDeploying ? (
                      <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                    ) : selectedItem.price === -1 && !profile?.isPro ? (
                      <>
                        <Lock size={18} />
                        Unlock with Pro
                      </>
                    ) : (
                      <>
                        <Zap size={18} />
                        Deploy to Build
                      </>
                    )}
                  </button>

                  <div className="mt-6 space-y-3">
                    <div className="flex items-center gap-2 text-xs font-mono text-[#888888]">
                      <CheckCircle size={14} className="text-emerald-400" />
                      One-click deployment
                    </div>
                    <div className="flex items-center gap-2 text-xs font-mono text-[#888888]">
                      <CheckCircle size={14} className="text-emerald-400" />
                      Full source code access
                    </div>
                    <div className="flex items-center gap-2 text-xs font-mono text-[#888888]">
                      <CheckCircle size={14} className="text-emerald-400" />
                      Pre-configured architecture
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
