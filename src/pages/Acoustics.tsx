import React, { useState, useEffect, useMemo } from 'react';
import { Music, Mic2, Play, Activity, Volume2, Sparkles, Waves, Disc, MessageSquare, Twitter, TrendingUp, BarChart3, Heart, Bug, Star, MousePointer2, Loader2, Globe, AlertCircle, ShieldAlert, Pin, Send, Users, CheckCircle2, Clock, Share2, MessageCircle, ChevronRight, Layers, Edit2, Zap, ArrowLeft, X } from 'lucide-react';
import { motion } from 'framer-motion';
import { LineChart, Line, ResponsiveContainer, XAxis, YAxis, Tooltip, BarChart, Bar, ScatterChart, Scatter, ZAxis, Cell, Legend } from 'recharts';
import { useSearchParams, Link } from 'react-router-dom';
import { db, collection, query, where, onSnapshot, orderBy, limit, auth } from '../firebase';
import SentimentEchoes, { SentimentEcho } from '../components/SentimentEchoes';
import UserInteractionPanel from '../components/UserInteractionPanel';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

const mockData = [
  { name: 'Mon', vibe: 65 },
  { name: 'Tue', vibe: 72 },
  { name: 'Wed', vibe: 68 },
  { name: 'Thu', vibe: 85 },
  { name: 'Fri', vibe: 92 },
  { name: 'Sat', vibe: 88 },
  { name: 'Sun', vibe: 95 },
];

const mockEchoes: SentimentEcho[] = [
  {
    id: '1',
    content: "This looks like the tool I've been waiting for. Finally, someone gets it.",
    source: 'X',
    sentiment: 'Excitement',
    action: 'Tag as a High-Intent Lead',
    isPinned: true,
    author: '@alex_dev',
    timestamp: '2h ago'
  },
  {
    id: '2',
    content: "I don't get what Synthesis does. Is it just a code generator?",
    source: 'Reddit',
    sentiment: 'Confusion',
    action: 'Update dashboard copy to be simpler',
    isPinned: false,
    author: 'u/curious_builder',
    timestamp: '5h ago'
  },
  {
    id: '3',
    content: "Is this just another AI wrapper? I've seen 100 of these this week.",
    source: 'X',
    sentiment: 'Skepticism',
    action: 'Trigger a Behind the Scenes post showing the raw engine',
    isPinned: false,
    author: '@tech_skeptic',
    timestamp: '1d ago'
  },
  {
    id: '4',
    content: "This looks too expensive for a side project. $49/mo is steep.",
    source: 'Reddit',
    sentiment: 'Fear',
    action: "Highlight the 'Founder's Rate' discount",
    isPinned: false,
    author: 'u/broke_founder',
    timestamp: '2d ago'
  },
  {
    id: '5',
    content: "The UI is too blue. It hurts my eyes after 10 minutes.",
    source: 'Reddit',
    sentiment: 'Negative',
    action: 'Shift Outreach Velocity to LinkedIn (90% positive)',
    isPinned: false,
    author: 'u/ui_critic',
    timestamp: '3d ago'
  }
];

import { PaywallOverlay } from '../components/PaywallOverlay';
import { chatWithGemini } from '../lib/gemini';
import { toast, Toaster } from 'sonner';
import { trackEvent } from '../lib/analytics';

export default function Acoustics({ profile }: { profile: any }) {
  const [searchParams] = useSearchParams();
  const projectId = searchParams.get('project');
  const [builds, setBuilds] = useState<any[]>([]);
  const [selectedBuildId, setSelectedBuildId] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<any[]>([]);
  const [surveys, setSurveys] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [vibeScore, setVibeScore] = useState(0);
  const [url, setUrl] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [resonanceReport, setResonanceReport] = useState<any>(null);
  const [echoes, setEchoes] = useState<SentimentEcho[]>(mockEchoes);
  const [acousticsLogs, setAcousticsLogs] = useState<any[]>([]);
  const [presentationMode, setPresentationMode] = useState(false);
  const [timeLeft, setTimeLeft] = useState(600); // 10 minutes in seconds

  useEffect(() => {
    if (!projectId) return;

    // Fetch builds for the dropdown
    const buildsQuery = query(
      collection(db, 'deployments'),
      where('projectId', '==', projectId),
      orderBy('deployedAt', 'desc')
    );
    const unsubBuilds = onSnapshot(buildsQuery, (snap) => {
      setBuilds(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    // Fetch events for charts
    const eventsQuery = query(
      collection(db, 'events'),
      where('properties.projectId', '==', projectId),
      orderBy('timestamp', 'desc'),
      limit(100)
    );
    const unsubEvents = onSnapshot(eventsQuery, (snap) => {
      setEvents(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    // Fetch interaction logs for heatmaps
    const logsQuery = query(
      collection(db, 'interaction_logs'),
      where('projectId', '==', projectId),
      orderBy('timestamp', 'desc'),
      limit(500)
    );
    const unsubLogs = onSnapshot(logsQuery, (snap) => {
      setAcousticsLogs(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    return () => {
      unsubBuilds();
      unsubEvents();
      unsubLogs();
    };
  }, [projectId]);

  useEffect(() => {
    let timer: any;
    if (presentationMode && timeLeft > 0) {
      timer = setInterval(() => {
        setTimeLeft(prev => prev - 1);
      }, 1000);
    } else if (timeLeft === 0) {
      setPresentationMode(false);
      toast.info("Presentation mode ended");
    }
    return () => clearInterval(timer);
  }, [presentationMode, timeLeft]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleAnalyzeSignal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url || isAnalyzing) return;
    setIsAnalyzing(true);
    
    const prompt = `Analyze this market signal (URL or text): ${url}
    
    Identify:
    1. **Core Sentiment**: Overall vibe (Excitement, Skepticism, Confusion, etc.)
    2. **Top 3 Pain Points**: What are people complaining about or asking for?
    3. **Resonance Score**: 1-100 based on market demand.
    4. **Actionable Echoes**: 3 specific quotes or synthesized insights with recommended actions.
    
    FORMAT: Output ONLY a JSON object with keys: sentiment, painPoints (array), resonanceScore (number), echoes (array of { content, sentiment, action, author }).`;

    try {
      const response = await chatWithGemini([
        { role: 'user', content: prompt }
      ], "SYSTEM: Output ONLY valid JSON.");
      
      const report = JSON.parse(response.replace(/```json|```/g, ''));
      setResonanceReport(report);
      setVibeScore(report.resonanceScore);
      setEchoes(report.echoes.map((e: any, i: number) => ({
        id: `real-${i}`,
        ...e,
        source: 'Market',
        isPinned: false,
        timestamp: 'Just now'
      })));
      
      toast.success("Signal Analyzed");
      trackEvent('signal_analyzed', { projectId, url });
    } catch (error) {
      console.error("Signal analysis failed:", error);
      toast.error("Analysis Failed");
    } finally {
      setIsAnalyzing(false);
    }
  };

  useEffect(() => {
    if (!projectId) return;
    setLoading(false);
  }, [projectId]);

  // Filter logs and events by selected build
  const filteredLogs = useMemo(() => {
    if (selectedBuildId === 'all') return acousticsLogs;
    return acousticsLogs.filter(l => l.buildId === selectedBuildId);
  }, [acousticsLogs, selectedBuildId]);

  const filteredEvents = useMemo(() => {
    if (selectedBuildId === 'all') return events;
    return events.filter(e => e.buildId === selectedBuildId);
  }, [events, selectedBuildId]);

  // Aggregate event data for the chart
  const eventCounts = filteredEvents.reduce((acc: any, curr) => {
    acc[curr.eventName] = (acc[curr.eventName] || 0) + 1;
    return acc;
  }, {});

  const chartData = Object.entries(eventCounts).map(([name, value]) => ({ name, value }));

  const acousticsLogsByType = filteredLogs.reduce((acc: any, curr) => {
    const event = curr.event || 'other';
    acc[event] = (acc[event] || 0) + 1;
    return acc;
  }, {});

  const pageLoads = filteredLogs.filter(l => l.event === 'page_load').length;
  const totalInteractions = filteredLogs.length;
  const resonanceRate = totalInteractions > 0 ? Math.round((filteredLogs.filter(l => l.event === 'click' || l.event === 'tap_click').length / totalInteractions) * 100) : 0;

  const interactionCategories = useMemo(() => [
    {
      id: 'navigation',
      title: 'Navigation & Structure',
      events: ['tap_click', 'click', 'double_tap', 'hover', 'scroll', 'swipe', 'drag', 'drop', 'pinch', 'rotate'],
      icon: <Layers size={14} className="text-blue-500" />,
      color: 'bg-blue-500'
    },
    {
      id: 'input',
      title: 'Input & Data Entry',
      events: ['input', 'change', 'submit', 'autofill', 'dropdown_selection', 'radio_selection', 'checkbox_selection', 'toggle_switch', 'date_picker', 'time_picker', 'file_upload'],
      icon: <Edit2 size={14} className="text-purple-500" />,
      color: 'bg-purple-500'
    },
    {
      id: 'feedback',
      title: 'Feedback & System',
      events: ['button_press', 'loading_spinner', 'progress_bar', 'toast', 'snackbar', 'modal', 'tooltip', 'inline_validation', 'haptic'],
      icon: <Activity size={14} className="text-green-500" />,
      color: 'bg-green-500'
    },
    {
      id: 'content',
      title: 'Content Interaction',
      events: ['expand_collapse', 'tabs_switching', 'carousel_scroll', 'video_play', 'video_pause', 'audio_play', 'audio_pause', 'play', 'pause'],
      icon: <Zap size={14} className="text-amber-500" />,
      color: 'bg-amber-500'
    },
    {
      id: 'system',
      title: 'System Events',
      events: ['page_load', 'error', 'warning', 'info', 'heartbeat'],
      icon: <Activity size={14} className="text-zinc-500" />,
      color: 'bg-zinc-500'
    }
  ], []);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {
      navigation: 0,
      input: 0,
      feedback: 0,
      content: 0,
      system: 0,
      other: 0
    };

    filteredLogs.forEach(log => {
      let found = false;
      for (const cat of interactionCategories) {
        if (cat.events.includes(log.event)) {
          counts[cat.id]++;
          found = true;
          break;
        }
      }
      if (!found) counts.other++;
    });

    return counts;
  }, [filteredLogs, interactionCategories]);

  if (!projectId) {
    return (
      <div className="h-full flex items-center justify-center text-zinc-500 font-mono uppercase text-xs tracking-widest bg-zinc-950">
        Select a project from the dashboard to begin listening.
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-zinc-950">
      <Toaster position="top-right" theme="dark" />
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
              <Waves className="text-zinc-100" size={20} />
            </div>
            <div>
              <h1 className="text-sm font-mono uppercase tracking-widest text-zinc-100">Signals: Vibe & Resonance</h1>
              <p className="text-[10px] text-zinc-500 font-sans italic">Monitor market resonance and user sentiment.</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {presentationMode && (
            <div className="flex items-center gap-3 px-4 py-2 bg-blue-600/10 border border-blue-500/20 rounded-xl">
              <Clock size={14} className="text-blue-500 animate-pulse" />
              <span className="text-[10px] font-mono text-blue-400 uppercase tracking-widest">Presentation: {formatTime(timeLeft)}</span>
              <button 
                onClick={() => setPresentationMode(false)}
                className="text-zinc-500 hover:text-zinc-100"
              >
                <X size={14} />
              </button>
            </div>
          )}
          <button 
            onClick={() => {
              setPresentationMode(true);
              setTimeLeft(600);
            }}
            className="px-4 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-[10px] font-mono uppercase tracking-widest text-zinc-500 hover:text-zinc-100 transition-all"
          >
            Presentation Mode
          </button>
          <div className="flex items-center gap-2 px-4 py-2 bg-zinc-900 border border-zinc-800 rounded-xl">
            <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">Build:</span>
            <select 
              value={selectedBuildId}
              onChange={(e) => setSelectedBuildId(e.target.value)}
              className="bg-transparent text-[10px] font-mono uppercase tracking-widest text-zinc-100 focus:outline-none"
            >
              <option value="all">All Builds</option>
              {builds.map(b => (
                <option key={b.id} value={b.id}>{b.title || b.id.slice(0, 8)}</option>
              ))}
            </select>
          </div>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden relative">
        {!profile?.isPro && (
          <PaywallOverlay 
            title="Signals Engine Required" 
            description="The Signals lab provides real-time sentiment analysis and user behavior tracking. Pro Lab members get full access to the Vibe Dashboard and Sentiment Echoes."
          />
        )}
        {/* Listening Controls */}
        <div className="w-80 border-r border-zinc-900 p-6 flex flex-col gap-8 overflow-y-auto bg-zinc-950/50">
          <section>
            <h3 className="text-[10px] font-mono uppercase tracking-widest text-zinc-500 mb-4 flex items-center gap-2">
              <Activity size={12} className="text-blue-500" /> Market Signal Input
            </h3>
            <form onSubmit={handleAnalyzeSignal} className="space-y-4">
              <div className="space-y-2">
                <label className="text-[10px] font-mono uppercase text-zinc-600">Source URL or Text</label>
                <textarea 
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="Paste a Product Hunt URL, Reddit thread, or customer feedback..."
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-4 text-xs text-zinc-100 focus:outline-none focus:border-zinc-600 min-h-[120px] resize-none"
                />
              </div>
              <button 
                type="submit"
                disabled={isAnalyzing || !url}
                className="w-full py-3 bg-zinc-100 text-zinc-950 rounded-xl font-mono uppercase text-[10px] tracking-widest font-bold hover:bg-white transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isAnalyzing ? <Loader2 className="animate-spin" size={14} /> : <Zap size={14} />}
                Analyze Resonance
              </button>
            </form>
          </section>

          {resonanceReport && (
            <motion.section
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <h3 className="text-[10px] font-mono uppercase tracking-widest text-zinc-500 mb-4 flex items-center gap-2">
                <TrendingUp size={12} className="text-blue-500" /> Resonance Analysis
              </h3>
              <div className="space-y-4">
                <div className="p-4 bg-zinc-900/50 border border-zinc-800 rounded-2xl">
                  <p className="text-[10px] font-mono text-zinc-500 uppercase mb-2">Market Sentiment</p>
                  <p className="text-lg font-mono text-zinc-100 uppercase tracking-tighter">{resonanceReport.sentiment}</p>
                </div>
                
                <div className="p-4 bg-zinc-900/50 border border-zinc-800 rounded-2xl">
                  <p className="text-[10px] font-mono text-zinc-500 uppercase mb-3">Top Pain Points</p>
                  <div className="space-y-2">
                    {resonanceReport.painPoints.map((point: string, i: number) => (
                      <div key={i} className="flex items-start gap-2">
                        <div className="w-1 h-1 bg-red-500 rounded-full mt-1.5" />
                        <p className="text-[10px] text-zinc-400 leading-tight">{point}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </motion.section>
          )}

          <section>
            <h3 className="text-[10px] font-mono uppercase tracking-widest text-zinc-500 mb-4 flex items-center gap-2">
              <Activity size={12} className="text-green-500" /> System Status
            </h3>
            <div className="p-4 bg-zinc-900/30 border border-zinc-800 rounded-2xl">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-mono text-zinc-500 uppercase">Radar Health</span>
                <span className="text-[10px] font-mono text-green-500 uppercase">Optimal</span>
              </div>
              <div className="h-1 w-full bg-zinc-800 rounded-full overflow-hidden">
                <div className="h-full bg-green-500 w-[94%]" />
              </div>
            </div>
          </section>
        </div>

        {/* Vibe Dashboard */}
        <div className="flex-1 p-8 md:p-12 overflow-y-auto bg-zinc-950">
          <div className="max-w-5xl mx-auto space-y-12">
            <UserInteractionPanel 
              logs={filteredLogs}
              vibeScore={vibeScore}
              resonanceRate={resonanceRate}
              pageLoads={pageLoads}
              echoes={echoes}
              categories={interactionCategories}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
