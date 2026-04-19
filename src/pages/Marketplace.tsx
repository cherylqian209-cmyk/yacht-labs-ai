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
import { YachtLogo } from '../components/YachtLogo';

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
      'index.html': `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>SaaS Starter</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0/css/all.min.css">
</head>
<body class="bg-zinc-950 text-white font-sans">
    <nav class="p-6 border-b border-zinc-900 flex justify-between items-center">
        <div class="font-bold text-xl tracking-tight">SHIP SAAS</div>
        <div class="space-x-4">
            <button class="text-zinc-400 hover:text-white">Login</button>
            <button class="bg-blue-600 px-4 py-2 rounded-lg font-bold">Start Free</button>
        </div>
    </nav>
    <main class="max-w-4xl mx-auto py-20 text-center">
        <h1 class="text-6xl font-bold mb-6">Launch your SaaS <span class="text-blue-500">tonight.</span></h1>
        <p class="text-zinc-400 text-xl mb-10">All-in-one starter kit with Auth, Payments, and Database pre-configured.</p>
        <div class="grid grid-cols-3 gap-6 text-left">
            <div class="bg-zinc-900 p-6 rounded-2xl border border-zinc-800">
                <i class="fas fa-lock text-blue-500 mb-4"></i>
                <h3 class="font-bold mb-2">Auth</h3>
                <p class="text-sm text-zinc-500">Firebase Auth ready to go.</p>
            </div>
            <div class="bg-zinc-900 p-6 rounded-2xl border border-zinc-800">
                <i class="fas fa-credit-card text-blue-500 mb-4"></i>
                <h3 class="font-bold mb-2">Payments</h3>
                <p class="text-sm text-zinc-500">Stripe Checkout integrated.</p>
            </div>
            <div class="bg-zinc-900 p-6 rounded-2xl border border-zinc-800">
                <i class="fas fa-database text-blue-500 mb-4"></i>
                <h3 class="font-bold mb-2">Database</h3>
                <p class="text-sm text-zinc-500">Firestore schema defined.</p>
            </div>
        </div>
    </main>
</body>
</html>`
    },
    icon: LayoutTemplate,
    color: 'text-blue-400',
    bgColor: 'bg-blue-400/10'
  },
  {
    id: 'item-2',
    title: 'AI Customer Support Agent',
    description: 'An autonomous agent workflow that resolves 60% of L1 support tickets using Gemini 1.5 Pro.',
    category: 'AI Workflow',
    price: -1, // Pro
    author: 'Yacht Labs',
    metrics: { installs: 850, revenue: 0, engagement: 95 },
    files: {
      'index.html': `<!DOCTYPE html>
<html>
<head>
    <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-[#050505] text-white flex items-center justify-center h-screen">
    <div class="max-w-md w-full p-8 bg-zinc-900 rounded-3xl border border-zinc-800">
        <div class="w-12 h-12 bg-emerald-500/20 rounded-full flex items-center justify-center mb-6">
            <div class="w-2 h-2 bg-emerald-500 rounded-full animate-ping"></div>
        </div>
        <h2 class="text-2xl font-bold mb-2">AI Support Active</h2>
        <p class="text-zinc-500 text-sm mb-6">Connected to Workspace #829. Analyzing incoming support tickets.</p>
        <div class="space-y-3">
            <div class="p-3 bg-black/40 rounded-xl text-xs border border-zinc-800">Resolved: "How do I reset my password?"</div>
            <div class="p-3 bg-black/40 rounded-xl text-xs border border-zinc-800">Resolved: "Pricing inquiry for Enterprise"</div>
        </div>
    </div>
</body>
</html>`
    },
    icon: Cpu,
    color: 'text-emerald-400',
    bgColor: 'bg-emerald-400/10'
  },
  {
    id: 'item-3',
    title: 'Fintech Dashboard UI',
    description: 'High-density, data-rich financial dashboard components. Includes charts and portfolios.',
    category: 'UI Kit',
    price: 4.9,
    author: 'DesignSystems Inc',
    metrics: { installs: 320, revenue: 15680, engagement: 92 },
    files: {
      'index.html': `<!DOCTYPE html>
<html>
<head>
    <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-gray-50 p-8">
    <div class="max-w-5xl mx-auto grid grid-cols-3 gap-6">
        <div class="col-span-2 bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
            <h3 class="text-gray-400 text-xs font-bold uppercase mb-4">Total Balance</h3>
            <div class="text-4xl font-bold mb-8">$124,592.00</div>
            <div class="h-40 bg-blue-50 rounded-xl flex items-end p-4 gap-2">
                <div class="flex-1 bg-blue-500 rounded-t h-[40%]"></div>
                <div class="flex-1 bg-blue-500 rounded-t h-[60%]"></div>
                <div class="flex-1 bg-blue-500 rounded-t h-[80%]"></div>
                <div class="flex-1 bg-blue-500 rounded-t h-[70%]"></div>
            </div>
        </div>
        <div class="bg-zinc-900 p-6 rounded-2xl text-white">
            <h3 class="text-zinc-500 text-xs font-bold uppercase mb-4">Portfolio</h3>
            <div class="space-y-4">
                <div class="flex justify-between"><span>BTC</span><span class="font-mono text-emerald-400">+5.2%</span></div>
                <div class="flex justify-between"><span>ETH</span><span class="font-mono text-emerald-400">+2.1%</span></div>
                <div class="flex justify-between"><span>SOL</span><span class="font-mono text-red-400">-1.4%</span></div>
            </div>
        </div>
    </div>
</body>
</html>`
    },
    icon: Layers,
    color: 'text-purple-400',
    bgColor: 'bg-purple-400/10'
  },
  {
    id: 'item-4',
    title: 'Programmatic SEO Engine',
    description: 'Generate thousands of SEO-optimized landing pages dynamically based on a dataset.',
    category: 'Growth System',
    price: 9.9,
    author: 'GrowthHackers',
    metrics: { installs: 210, revenue: 20790, engagement: 88 },
    files: {
      'index.html': `<!DOCTYPE html>
<html>
<head><script src="https://cdn.tailwindcss.com"></script></head>
<body class="bg-white text-zinc-900 p-20">
    <div class="max-w-2xl">
        <div class="text-blue-600 font-bold mb-2">Category: Design Tools in New York</div>
        <h1 class="text-5xl font-bold mb-6">Top 10 Design Agencies in New York (2026)</h1>
        <p class="text-zinc-500 text-lg">Compare and hire the best designers in NY based on reviews, pricing, and portfolio.</p>
    </div>
</body>
</html>`
    },
    icon: Rocket,
    color: 'text-orange-400',
    bgColor: 'bg-orange-400/10'
  },
  {
    id: 'item-5',
    title: 'Web3 DApp Boilerplate',
    description: 'Connect wallets, interact with smart contracts, and build decentralized applications instantly.',
    category: 'Template',
    price: 0,
    author: 'CryptoBuilders',
    metrics: { installs: 560, revenue: 0, engagement: 85 },
    files: {
      'index.html': `<!DOCTYPE html>
<html>
<head><script src="https://cdn.tailwindcss.com"></script></head>
<body class="bg-[#0c0c0e] text-white h-screen flex items-center justify-center">
    <div class="bg-[#141416] p-1 border border-zinc-800 rounded-3xl">
        <button class="bg-[#3772ff] px-8 py-4 rounded-2xl font-bold hover:bg-blue-600 transition-all">Connect Wallet</button>
    </div>
</body>
</html>`
    },
    icon: Zap,
    color: 'text-yellow-400',
    bgColor: 'bg-yellow-400/10'
  },
  {
    id: 'item-6',
    title: 'Newsletter CRM',
    description: 'Manage subscribers, send broadcasts, and track open rates. A lightweight alternative to Mailchimp.',
    category: 'System',
    price: -1, // Pro
    author: 'Yacht Labs',
    metrics: { installs: 430, revenue: 0, engagement: 91 },
    files: {
      'index.html': `<!DOCTYPE html>
<html>
<head><script src="https://cdn.tailwindcss.com"></script></head>
<body class="bg-gray-50 flex">
    <div class="w-64 bg-white h-screen border-r border-gray-200 p-6">
        <div class="font-bold mb-8">CRM v1</div>
        <div class="space-y-2 text-sm text-gray-500">
            <div class="bg-blue-50 text-blue-600 p-2 rounded">Audience</div>
            <div class="p-2">Campaigns</div>
            <div class="p-2">Automation</div>
        </div>
    </div>
    <div class="flex-1 p-10">
        <div class="flex justify-between items-center mb-10">
            <h1 class="text-2xl font-bold">Audience Overview</h1>
            <button class="bg-black text-white px-4 py-2 rounded-lg text-sm">Add Subscriber</button>
        </div>
        <div class="bg-white rounded-2xl border border-gray-200 p-8 h-64 flex items-center justify-center text-gray-400">
            Chart: Engagement over time
        </div>
    </div>
</body>
</html>`
    },
    icon: ShieldCheck,
    color: 'text-rose-400',
    bgColor: 'bg-rose-400/10'
  },
  {
    id: 'item-7',
    title: 'E-commerce Recommendation Engine',
    description: 'Personalize product recommendations using AI and vector search.',
    category: 'AI Workflow',
    price: 14.9,
    author: 'DataWizards',
    metrics: { installs: 150, revenue: 22350, engagement: 96 },
    files: {
      'index.html': `<!DOCTYPE html>
<html>
<head><script src="https://cdn.tailwindcss.com"></script></head>
<body class="bg-white p-10">
    <h3 class="font-bold mb-6">Recommended for You</h3>
    <div class="grid grid-cols-4 gap-6">
        <div class="bg-gray-100 aspect-square rounded-xl"></div>
        <div class="bg-gray-100 aspect-square rounded-xl"></div>
        <div class="bg-gray-100 aspect-square rounded-xl"></div>
        <div class="bg-gray-100 aspect-square rounded-xl"></div>
    </div>
</body>
</html>`
    },
    icon: Star,
    color: 'text-cyan-400',
    bgColor: 'bg-cyan-400/10'
  },
  {
    id: 'item-8',
    title: 'Internal Admin Panel',
    description: 'A robust admin panel template with RBAC, data tables, and user management.',
    category: 'Template',
    price: 0,
    author: 'Yacht Labs',
    metrics: { installs: 1890, revenue: 0, engagement: 89 },
    files: {
      'index.html': `<!DOCTYPE html>
<html>
<head><script src="https://cdn.tailwindcss.com"></script></head>
<body class="bg-zinc-950 text-zinc-100 p-10">
    <div class="flex gap-4 mb-10">
        <div class="flex-1 bg-zinc-900 border border-zinc-800 p-6 rounded-2xl">
            <div class="text-zinc-500 text-xs mb-2">Total Users</div>
            <div class="text-2xl font-bold">18,294</div>
        </div>
        <div class="flex-1 bg-zinc-900 border border-zinc-800 p-6 rounded-2xl">
            <div class="text-zinc-500 text-xs mb-2">Active Sessions</div>
            <div class="text-2xl font-bold">452</div>
        </div>
    </div>
    <table class="w-full text-left text-sm">
        <tr class="text-zinc-500 border-b border-zinc-800"><th class="pb-4">User</th><th class="pb-4">Status</th><th class="pb-4">Email</th></tr>
        <tr class="border-b border-zinc-900/50"><td class="py-4">Alex Rivera</td><td><span class="bg-emerald-500/10 text-emerald-500 px-2 py-0.5 rounded">Active</span></td><td>alex@test.com</td></tr>
    </table>
</body>
</html>`
    },
    icon: Terminal,
    color: 'text-zinc-400',
    bgColor: 'bg-zinc-400/10'
  },
  {
    id: 'item-9',
    title: 'Voice AI Outbound Caller',
    description: 'Set up an autonomous voice agent that qualifications leads and books meetings.',
    category: 'AI Workflow',
    price: 29.9,
    author: 'FutureVoice',
    metrics: { installs: 85, revenue: 25415, engagement: 99 },
    files: {
      'index.html': `<!DOCTYPE html>
<html>
<head><script src="https://cdn.tailwindcss.com"></script></head>
<body class="bg-black flex items-center justify-center h-screen">
    <div class="relative w-40 h-40">
        <div class="absolute inset-0 bg-blue-500/20 rounded-full animate-ping"></div>
        <div class="absolute inset-4 bg-blue-500/40 rounded-full animate-pulse"></div>
        <div class="absolute inset-8 bg-blue-500 rounded-full flex items-center justify-center">
            <div class="w-2 h-10 bg-white/20 rounded-full animate-bounce"></div>
            <div class="w-2 h-16 bg-white/40 rounded-full animate-bounce mx-2" style="animation-delay: 0.1s"></div>
            <div class="w-2 h-10 bg-white/20 rounded-full animate-bounce" style="animation-delay: 0.2s"></div>
        </div>
    </div>
</body>
</html>`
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

    if (item.price > 0 && !profile?.isPro) {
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
    if (price === 0) return <span className="text-emerald-400 font-mono text-xs uppercase tracking-widest">Free</span>;
    if (price === -1) return <span className="text-purple-400 font-mono text-xs uppercase tracking-widest flex items-center gap-1"><Zap size={10} /> Pro</span>;
    return <span className={`font-mono text-xs uppercase tracking-widest ${profile?.isPro ? 'text-[#555555] line-through' : 'text-white'}`}>${price}</span>;
  };

  return (
    <div className={`min-h-screen bg-[#050505] text-white ${!profile ? 'pt-24' : ''}`}>
      {/* Public Header (if not in studio) */}
      {!profile && (
        <header className="fixed top-0 left-0 right-0 z-50 bg-[#050505]/80 backdrop-blur-md border-b border-[#222222]">
          <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
            <div className="flex items-center gap-3 cursor-pointer" onClick={() => navigate('/')}>
              <YachtLogo className="w-5 h-5" />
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
                  {/* Preview Area */}
                  <div className="aspect-video bg-black border-b border-[#222222] relative group-hover:bg-[#050505] transition-colors overflow-hidden">
                    {item.files?.['index.html'] ? (
                        <iframe 
                            srcDoc={item.files['index.html']}
                            className="absolute top-0 left-0 w-[400%] h-[400%] origin-top-left scale-[0.25] pointer-events-none opacity-40 group-hover:opacity-100 transition-opacity"
                            tabIndex={-1}
                            title={item.title}
                        />
                    ) : (
                        <div className="absolute inset-0 flex items-center justify-center opacity-20">
                            <Icon size={48} className={item.color} />
                        </div>
                    )}
                    <div className="absolute inset-0 z-10" />
                  </div>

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
