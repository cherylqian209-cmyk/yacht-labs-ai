import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { 
  Repeat, 
  Zap, 
  Activity, 
  Globe, 
  Share2, 
  Database, 
  MessageCircle, 
  ShieldCheck,
  Loader2,
  ChevronLeft,
  Plus,
  Play,
  Pause,
  Terminal,
  Cpu,
  Target,
  Megaphone,
  HeartHandshake,
  MessageSquare
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { db, doc, onSnapshot, updateDoc, serverTimestamp, collection, addDoc, query, orderBy } from '../firebase';
import { toast, Toaster } from 'sonner';
import { trackEvent } from '../lib/analytics';
import { PaywallOverlay } from '../components/PaywallOverlay';

const IntegrationNode = ({ id, name, icon: Icon, status, onConnect, onDisconnect, isConnecting }: any) => (
  <div className="tech-panel p-6 flex flex-col justify-between gap-6 group hover:border-[#333333] transition-all">
    <div className="flex items-center justify-between">
      <div className="w-10 h-10 bg-[#111111] border border-[#222222] rounded-lg flex items-center justify-center text-[#888888] group-hover:text-white transition-colors">
        <Icon size={20} />
      </div>
      <div className={`w-2 h-2 rounded-full ${status === 'Connected' ? 'bg-[#2ECC40] shadow-[0_0_10px_rgba(46,204,64,0.5)]' : 'bg-[#222222]'}`} />
    </div>
    <div>
      <h3 className="tech-label text-white">{name}</h3>
      <p className="text-[10px] text-[#555555] uppercase mt-1">{status}</p>
    </div>
    <button 
      onClick={() => status === 'Connected' ? onDisconnect(id) : onConnect(id, 'https://google.com')}
      disabled={isConnecting}
      className={`w-full py-2.5 rounded text-[10px] font-mono uppercase tracking-widest font-bold transition-all ${
        status === 'Connected' 
          ? 'bg-[#111111] text-[#888888] hover:bg-[#FF4444]/10 hover:text-[#FF4444] border border-transparent hover:border-[#FF4444]/20' 
          : 'bg-[#0074D9] text-white hover:bg-[#0056b3]'
      }`}
    >
      {isConnecting ? <Loader2 className="animate-spin mx-auto" size={14} /> : (status === 'Connected' ? 'Disconnect' : 'Connect Node')}
    </button>
  </div>
);

export default function Automation({ profile }: { profile: any }) {
  const [searchParams] = useSearchParams();
  const projectId = searchParams.get('project');
  const [project, setProject] = useState<any>(null);
  const [isToggling, setIsToggling] = useState(false);
  const [connectingId, setConnectingId] = useState<string | null>(null);

  const [missions, setMissions] = useState<any[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  const [newMission, setNewMission] = useState({ title: '', goal: '', targetUrl: '' });

  const handleToggleAutopilot = async () => {
    if (!projectId || !project) return;
    setIsToggling(true);
    const newState = !project.autopilot;
    try {
      await updateDoc(doc(db, 'projects', projectId), {
        autopilot: newState,
        updatedAt: serverTimestamp()
      });
      trackEvent('autopilot_toggle', { projectId, enabled: newState });
      if (newState) toast.success("Autopilot Engaged");
      else toast.info("Autopilot Standby");
    } catch (error) {
      toast.error("Toggle Failed");
    } finally {
      setIsToggling(false);
    }
  };

  const handleConnect = async (id: string, url: string) => {
    if (!projectId) return;
    setConnectingId(id);
    const toastId = toast.loading(`Connecting to ${id.toUpperCase()}...`);
    try {
      // Simulate OAuth popup
      window.open(url, '_blank', 'width=600,height=700');
      await new Promise(r => setTimeout(r, 2000));
      
      const updatedIntegrations = { ...(project?.integrations || {}), [id]: true };
      await updateDoc(doc(db, 'projects', projectId), {
        integrations: updatedIntegrations,
        updatedAt: serverTimestamp()
      });
      toast.success(`${id.toUpperCase()} Connected`, { id: toastId });
    } catch (error) {
      toast.error(`Connection failed`, { id: toastId });
    } finally {
      setConnectingId(null);
    }
  };

  useEffect(() => {
    if (!projectId) return;
    const unsub = onSnapshot(doc(db, 'projects', projectId), (snap) => {
      if (snap.exists()) setProject({ id: snap.id, ...snap.data() });
    });

    const unsubMissions = onSnapshot(query(collection(db, 'projects', projectId, 'missions'), orderBy('createdAt', 'desc')), (snap) => {
      setMissions(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    return () => {
      unsub();
      unsubMissions();
    };
  }, [projectId]);

  const handleCreateMission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectId || !newMission.title || isCreating) return;
    setIsCreating(true);
    try {
      await addDoc(collection(db, 'projects', projectId, 'missions'), {
        ...newMission,
        status: 'Standby',
        createdAt: serverTimestamp(),
        lastRun: null
      });
      setNewMission({ title: '', goal: '', targetUrl: '' });
      toast.success("Mission Synthesized");
    } catch (error) {
      toast.error("Synthesis Failed");
    } finally {
      setIsCreating(false);
    }
  };

  const handleRunMission = async (mission: any) => {
    if (!mission.targetUrl) {
      toast.error("Target URL Required", { description: "Configure a webhook URL to run this mission." });
      return;
    }

    const toastId = toast.loading(`Executing ${mission.title}...`);
    try {
      // In a real app, we'd fetch the launch package here
      // For now, we'll send a test payload to the webhook
      const response = await fetch(mission.targetUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mission: mission.title,
          project: project?.name,
          timestamp: new Date().toISOString(),
          payload: "Yacht Labs Autopilot Signal"
        })
      });

      if (!response.ok) throw new Error("Webhook failed");

      await updateDoc(doc(db, 'projects', projectId!, 'missions', mission.id), {
        status: 'Active',
        lastRun: serverTimestamp()
      });

      toast.success("Mission Executed", { id: toastId });
    } catch (error) {
      console.error("Mission execution failed:", error);
      toast.error("Execution Failed", { id: toastId, description: "Check your webhook URL and try again." });
    }
  };

  const handleDisconnect = async (id: string) => {
    if (!projectId) return;
    const toastId = toast.loading(`Disconnecting ${id.toUpperCase()}...`);
    try {
      const updatedIntegrations = { ...(project?.integrations || {}) };
      delete updatedIntegrations[id];
      await updateDoc(doc(db, 'projects', projectId), {
        integrations: updatedIntegrations,
        updatedAt: serverTimestamp()
      });
      toast.success(`${id.toUpperCase()} Disconnected`, { id: toastId });
    } catch (error) {
      toast.error(`Disconnect failed`, { id: toastId });
    }
  };

  if (!projectId) {
    return (
      <div className="h-full flex items-center justify-center text-[#555555] font-mono uppercase text-xs tracking-widest bg-[#050505]">
        Select a project from the dashboard to begin automation.
      </div>
    );
  }

  const integrations = [
    { id: 'x', name: 'X (Twitter)', icon: Globe, status: project?.integrations?.x ? 'Connected' : 'Disconnected' },
    { id: 'linkedin', name: 'LinkedIn', icon: Share2, status: project?.integrations?.linkedin ? 'Connected' : 'Disconnected' },
    { id: 'reddit', name: 'Reddit', icon: MessageCircle, status: project?.integrations?.reddit ? 'Connected' : 'Disconnected' },
    { id: 'slack', name: 'Slack', icon: MessageSquare, status: project?.integrations?.slack ? 'Connected' : 'Disconnected' },
    { id: 'discord', name: 'Discord', icon: Globe, status: project?.integrations?.discord ? 'Connected' : 'Disconnected' },
    { id: 'zapier', name: 'Zapier', icon: Zap, status: project?.integrations?.zapier ? 'Connected' : 'Disconnected' },
  ];

  return (
    <div className="h-screen flex flex-col bg-[#050505]">
      <Toaster position="top-right" theme="dark" />
      <header className="tech-header">
        <div className="flex items-center gap-6">
          <Link 
            to="/studio"
            className="w-10 h-10 bg-[#111111] border border-[#222222] rounded-lg flex items-center justify-center text-[#888888] hover:text-white hover:bg-[#1A1A1A] transition-all"
          >
            <ChevronLeft size={18} />
          </Link>
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 bg-[#001F3F] border border-[#0074D9]/30 rounded-lg flex items-center justify-center">
              <Repeat className="text-[#0074D9]" size={18} />
            </div>
            <div>
              <h1 className="tech-label text-white">Autopilot Engine</h1>
              <p className="text-[10px] text-[#888888] font-sans italic">Recursive growth loops and automated distribution.</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-3 px-4 py-2 bg-[#111111] border border-[#222222] rounded-full">
            <span className="text-[10px] font-mono uppercase tracking-widest text-white">System Autopilot</span>
            <button 
              onClick={handleToggleAutopilot}
              disabled={isToggling}
              className={`w-12 h-6 rounded-full relative transition-all duration-300 ${project?.autopilot ? 'bg-[#2ECC40]' : 'bg-[#222222]'}`}
            >
              <motion.div 
                animate={{ x: project?.autopilot ? 24 : 4 }}
                className="absolute top-1 w-4 h-4 bg-white rounded-full shadow-lg"
              />
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto relative no-scrollbar">
        {!profile?.isPro && (
          <PaywallOverlay 
            title="Autopilot Engine Required" 
            description="Unlock cross-platform distribution nodes and recursive growth loops. Pro members get full access to the Autopilot Engine."
          />
        )}
        
        <div className="max-w-6xl mx-auto p-8 md:p-12 space-y-12">
          {/* Integrations Grid */}
          <section>
            <div className="flex items-center justify-between mb-8">
              <h2 className="text-xs font-mono uppercase tracking-[0.3em] text-zinc-500">Ecosystem Nodes</h2>
              <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-widest text-zinc-600">
                <ShieldCheck size={12} className="text-green-500" />
                <span>Secure OAuth 2.0</span>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              {integrations.map((node) => (
                <IntegrationNode 
                  key={node.id} 
                  {...node} 
                  onConnect={handleConnect} 
                  onDisconnect={handleDisconnect}
                  isConnecting={connectingId === node.id}
                />
              ))}
            </div>
          </section>

          {/* Active Missions */}
          <section className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="md:col-span-2 space-y-8">
              <h2 className="text-xs font-mono uppercase tracking-[0.3em] text-[#555555]">Active Missions</h2>
              <div className="space-y-4">
                {missions.length === 0 ? (
                  <div className="p-12 tech-panel border-dashed text-center">
                    <Target size={32} className="text-[#555555] mx-auto mb-4" />
                    <p className="text-xs text-[#888888] font-mono uppercase tracking-widest">No Active Missions</p>
                    <p className="text-[10px] text-[#555555] mt-2 italic">Synthesize a new mission to begin automated distribution.</p>
                  </div>
                ) : (
                  missions.map((mission, i) => (
                    <div key={mission.id} className="tech-panel p-6 flex items-center justify-between group hover:border-[#333333] transition-all">
                      <div className="flex items-center gap-6">
                        <div className={`w-12 h-12 bg-[#111111] border border-[#222222] rounded-lg flex items-center justify-center text-[#888888] group-hover:text-white transition-colors`}>
                          <Target size={24} />
                        </div>
                        <div>
                          <h3 className="tech-label text-white">{mission.title}</h3>
                          <p className="text-[10px] text-[#555555] uppercase mt-1">{mission.goal}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <p className={`text-[10px] font-mono uppercase tracking-widest ${mission.status === 'Active' ? 'text-[#2ECC40]' : 'text-[#888888]'}`}>{mission.status}</p>
                          <p className="text-[8px] text-[#555555] uppercase mt-0.5">
                            Last run: {mission.lastRun ? new Date(mission.lastRun.toDate()).toLocaleTimeString() : 'Never'}
                          </p>
                        </div>
                        <button 
                          onClick={() => handleRunMission(mission)}
                          className="p-2 bg-[#111111] hover:bg-[#222222] border border-[#222222] rounded text-white transition-all"
                        >
                          <Play size={16} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="space-y-8">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-mono uppercase tracking-[0.3em] text-[#555555]">Agentic Missions</h2>
                <div className="flex items-center gap-2 px-3 py-1 bg-[#001F3F] border border-[#0074D9]/30 rounded-full">
                  <Cpu size={10} className="text-[#0074D9]" />
                  <span className="text-[8px] font-mono text-[#0074D9] uppercase tracking-widest">AI Autopilot</span>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="tech-panel p-8 space-y-6 group hover:border-[#0074D9]/30 transition-all">
                  <div className="w-12 h-12 bg-[#001F3F] border border-[#0074D9]/30 rounded-lg flex items-center justify-center text-[#0074D9]">
                    <Target size={24} />
                  </div>
                  <div>
                    <h3 className="tech-label text-white mb-2">Lead Extraction Agent</h3>
                    <p className="text-xs text-[#888888] leading-relaxed">
                      Scans social signals and identifies high-intent leads based on your product brief.
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-4 border-t border-[#222222]">
                    <span className="text-[10px] font-mono text-[#555555] uppercase">Status: Standby</span>
                    <button className="text-[10px] font-mono uppercase text-[#0074D9] hover:text-[#0056b3]">Configure</button>
                  </div>
                </div>

                <div className="tech-panel p-8 space-y-6 group hover:border-[#B10DC9]/30 transition-all">
                  <div className="w-12 h-12 bg-[#B10DC9]/10 border border-[#B10DC9]/30 rounded-lg flex items-center justify-center text-[#B10DC9]">
                    <MessageSquare size={24} />
                  </div>
                  <div>
                    <h3 className="tech-label text-white mb-2">Outreach Autopilot</h3>
                    <p className="text-xs text-[#888888] leading-relaxed">
                      Automatically drafts and sends personalized DMs to identified leads.
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-4 border-t border-[#222222]">
                    <span className="text-[10px] font-mono text-[#555555] uppercase">Status: Standby</span>
                    <button className="text-[10px] font-mono uppercase text-[#B10DC9] hover:text-[#85144b]">Configure</button>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-8">
              <h2 className="text-xs font-mono uppercase tracking-[0.3em] text-[#555555]">Mission Builder</h2>
              <div className="tech-panel p-8 space-y-6">
                <form onSubmit={handleCreateMission} className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-mono uppercase text-[#555555]">Mission Title</label>
                    <input 
                      type="text"
                      value={newMission.title}
                      onChange={(e) => setNewMission({ ...newMission, title: e.target.value })}
                      placeholder="e.g. Daily X Post"
                      className="tech-input w-full"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-mono uppercase text-[#555555]">Goal</label>
                    <input 
                      type="text"
                      value={newMission.goal}
                      onChange={(e) => setNewMission({ ...newMission, goal: e.target.value })}
                      placeholder="e.g. Acquire 50 early adopters"
                      className="tech-input w-full"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-mono uppercase text-[#555555]">Target Webhook URL</label>
                    <input 
                      type="url"
                      value={newMission.targetUrl}
                      onChange={(e) => setNewMission({ ...newMission, targetUrl: e.target.value })}
                      placeholder="https://hooks.zapier.com/..."
                      className="tech-input w-full"
                    />
                  </div>
                  <button 
                    type="submit"
                    disabled={isCreating || !newMission.title}
                    className="tech-button w-full py-4 flex items-center justify-center gap-2"
                  >
                    {isCreating ? <Loader2 className="animate-spin" size={14} /> : <Plus size={14} />}
                    Synthesize Mission
                  </button>
                </form>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
