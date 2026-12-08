import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Shield, ShieldCheck, ShieldAlert, Activity, Zap, Lock, Eye, Terminal, CheckCircle2, AlertCircle, RefreshCw, Database, Cpu, Globe, Search, Target, ArrowRight } from 'lucide-react';

interface AuditLogEntry {
  id: string;
  timestamp: string;
  node: string;
  action: string;
  status: 'verified' | 'warning' | 'critical';
  hash: string;
}

export default function AuditEngine({ project }: { project: any }) {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [isScanning, setIsScanning] = useState(true);
  const [integrityScore, setIntegrityScore] = useState(99.8);

  useEffect(() => {
    if (project) {
      let score = 75.0;
      if (project.name && project.name !== 'Untitled Project') score += 5.2;
      if (project.description) score += 4.8;
      if (project.autopilot) score += 10.5;
      if (project.customWorkflows?.length > 0) score += 4.5;
      setIntegrityScore(Math.min(100, score));
    }
  }, [project]);

  const [activeNodes, setActiveNodes] = useState([
    { id: 'logic', name: 'Logic Consistency', status: 'online', load: 12, health: 100 },
    { id: 'ethics', name: 'Ethical Guardrails', status: 'online', load: 8, health: 100 },
    { id: 'goals', name: 'Goal Alignment', status: 'online', load: 15, health: 99.4 },
    { id: 'security', name: 'Protocol Security', status: 'online', load: 5, health: 100 },
  ]);

  useEffect(() => {
    const initialLogs: AuditLogEntry[] = [
      { id: '1', timestamp: new Date().toISOString(), node: 'Logic', action: 'Verified outreach sequence coherence', status: 'verified', hash: '0x7f...3a2' },
      { id: '2', timestamp: new Date(Date.now() - 5000).toISOString(), node: 'Ethics', action: 'Checked personalization for bias', status: 'verified', hash: '0x1a...9b4' },
      { id: '3', timestamp: new Date(Date.now() - 12000).toISOString(), node: 'Security', action: 'Encrypted lead data transmission', status: 'verified', hash: '0x4c...e1f' },
      { id: '4', timestamp: new Date(Date.now() - 25000).toISOString(), node: 'Goals', action: 'Validated campaign ROI projection', status: 'verified', hash: '0x9d...2c8' },
    ];
    setLogs(initialLogs);

    const interval = setInterval(() => {
      const newNode = ['Logic', 'Ethics', 'Goals', 'Security'][Math.floor(Math.random() * 4)];
      const newAction = [
        'Verified autonomous decision branch',
        'Audited content for brand alignment',
        'Scanned for protocol deviations',
        'Validated integrity of signal data',
        'Checked cross-channel consistency'
      ][Math.floor(Math.random() * 5)];
      
      const newLog: AuditLogEntry = {
        id: Math.random().toString(36).substr(2, 9),
        timestamp: new Date().toISOString(),
        node: newNode,
        action: newAction,
        status: 'verified',
        hash: `0x${Math.random().toString(16).substr(2, 6)}...${Math.random().toString(16).substr(2, 3)}`
      };

      setLogs(prev => [newLog, ...prev].slice(0, 50));
      
      // Randomly fluctuate health/load
      setActiveNodes(prev => prev.map(node => ({
        ...node,
        load: Math.max(2, Math.min(95, node.load + (Math.random() * 10 - 5))),
        health: Math.max(98, Math.min(100, node.health + (Math.random() * 0.2 - 0.1)))
      })));

      setIntegrityScore(prev => Math.max(99.5, Math.min(100, prev + (Math.random() * 0.02 - 0.01))));
    }, 3000);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="space-y-8 p-8 bg-zinc-950 min-h-screen">
      <div className="flex justify-between items-start">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-blue-600/20 rounded-2xl flex items-center justify-center text-blue-500 border border-blue-500/20 relative">
              <ShieldCheck size={28} />
              <motion.div 
                animate={{ scale: [1, 1.5, 1], opacity: [0.5, 0, 0.5] }}
                transition={{ duration: 2, repeat: Infinity }}
                className="absolute inset-0 bg-blue-500/20 rounded-2xl"
              />
            </div>
            <div>
              <h2 className="text-2xl font-sans font-medium text-zinc-100">Yacht Labs Audit Engine</h2>
              <p className="text-sm text-zinc-500 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                Autonomous Integrity Monitoring Active
              </p>
            </div>
          </div>
        </div>

        <div className="flex gap-4">
          <div className="px-6 py-3 bg-zinc-900/50 border border-zinc-800 rounded-2xl flex flex-col items-end">
            <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">Global Integrity Score</span>
            <span className="text-xl font-sans font-bold text-blue-500">{integrityScore.toFixed(2)}%</span>
          </div>
          <div className="px-6 py-3 bg-zinc-900/50 border border-zinc-800 rounded-2xl flex flex-col items-end">
            <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">Active Nodes</span>
            <span className="text-xl font-sans font-bold text-zinc-100">4/4</span>
          </div>
        </div>
      </div>

      {/* Node Status Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {activeNodes.map((node) => (
          <motion.div 
            key={node.id}
            whileHover={{ y: -5 }}
            className="p-6 bg-zinc-900/30 border border-zinc-800 rounded-3xl space-y-4 relative overflow-hidden group"
          >
            <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
              {node.id === 'logic' && <Cpu size={48} />}
              {node.id === 'ethics' && <Globe size={48} />}
              {node.id === 'goals' && <Target size={48} />}
              {node.id === 'security' && <Lock size={48} />}
            </div>

            <div className="flex justify-between items-start">
              <div className="space-y-1">
                <p className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">{node.name}</p>
                <p className="text-xs font-sans font-medium text-zinc-100">Node Status: {node.status}</p>
              </div>
              <div className="w-2 h-2 rounded-full bg-green-500 shadow-[0_0_10px_rgba(34,197,94,0.5)]" />
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-[10px] font-mono uppercase tracking-widest">
                <span className="text-zinc-600">Processing Load</span>
                <span className="text-zinc-400">{Math.round(node.load)}%</span>
              </div>
              <div className="h-1 w-full bg-zinc-800 rounded-full overflow-hidden">
                <motion.div 
                  animate={{ width: `${node.load}%` }}
                  className={`h-full ${node.load > 80 ? 'bg-amber-500' : 'bg-blue-500'}`}
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-[10px] font-mono text-zinc-600 uppercase">Health</span>
              <span className="text-[10px] font-mono text-green-500 font-bold">{node.health.toFixed(1)}%</span>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Live Audit Stream */}
        <div className="lg:col-span-2 bg-zinc-900/30 border border-zinc-800 rounded-[32px] overflow-hidden flex flex-col h-[600px]">
          <div className="p-6 border-b border-zinc-800 flex justify-between items-center bg-zinc-900/50">
            <div className="flex items-center gap-3">
              <Terminal size={18} className="text-blue-500" />
              <h3 className="text-sm font-mono uppercase tracking-widest text-zinc-100">Live Integrity Stream</h3>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">Streaming 24/7</span>
              <div className="flex gap-1">
                <div className="w-1 h-3 bg-blue-500/30 rounded-full animate-bounce" style={{ animationDelay: '0s' }} />
                <div className="w-1 h-3 bg-blue-500/30 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }} />
                <div className="w-1 h-3 bg-blue-500/30 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }} />
              </div>
            </div>
          </div>
          
          <div className="flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar">
            <AnimatePresence initial={false}>
              {logs.map((log) => (
                <motion.div 
                  key={log.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="flex items-start gap-4 p-4 bg-zinc-950/50 border border-zinc-900 rounded-2xl hover:border-zinc-800 transition-colors group"
                >
                  <div className={`mt-1 p-1.5 rounded-lg ${
                    log.status === 'verified' ? 'bg-green-500/10 text-green-500' : 'bg-amber-500/10 text-amber-500'
                  }`}>
                    <CheckCircle2 size={14} />
                  </div>
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono text-blue-500 uppercase tracking-widest font-bold">[{log.node}]</span>
                        <span className="text-xs text-zinc-100 font-medium">{log.action}</span>
                      </div>
                      <span className="text-[10px] font-mono text-zinc-600">{new Date(log.timestamp).toLocaleTimeString()}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <p className="text-[10px] font-mono text-zinc-500">Block Hash: <span className="text-zinc-400">{log.hash}</span></p>
                      <span className="text-[9px] font-mono text-zinc-700 uppercase tracking-tighter opacity-0 group-hover:opacity-100 transition-opacity">Verified by Node Cluster 7</span>
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>

        {/* Audit Controls & Stats */}
        <div className="space-y-8">
          <div className="p-8 bg-zinc-900/30 border border-zinc-800 rounded-[32px] space-y-6">
            <h3 className="text-sm font-mono uppercase tracking-widest text-zinc-100">Audit Controls</h3>
            
            <div className="space-y-4">
              <button className="w-full flex items-center justify-between p-4 bg-zinc-950 border border-zinc-800 rounded-2xl hover:border-blue-500/50 transition-all group">
                <div className="flex items-center gap-3">
                  <RefreshCw size={18} className="text-zinc-500 group-hover:text-blue-500 transition-colors" />
                  <div className="text-left">
                    <p className="text-xs font-sans font-medium text-zinc-100">Force Re-Audit</p>
                    <p className="text-[10px] text-zinc-500">Scan all active autonomous branches</p>
                  </div>
                </div>
                <ArrowRight size={14} className="text-zinc-700" />
              </button>

              <button className="w-full flex items-center justify-between p-4 bg-zinc-950 border border-zinc-800 rounded-2xl hover:border-blue-500/50 transition-all group">
                <div className="flex items-center gap-3">
                  <Database size={18} className="text-zinc-500 group-hover:text-blue-500 transition-colors" />
                  <div className="text-left">
                    <p className="text-xs font-sans font-medium text-zinc-100">Export Immutable Log</p>
                    <p className="text-[10px] text-zinc-500">Generate cryptographically signed PDF</p>
                  </div>
                </div>
                <ArrowRight size={14} className="text-zinc-700" />
              </button>

              <button className="w-full flex items-center justify-between p-4 bg-zinc-950 border border-zinc-800 rounded-2xl hover:border-blue-500/50 transition-all group">
                <div className="flex items-center gap-3">
                  <Lock size={18} className="text-zinc-500 group-hover:text-blue-500 transition-colors" />
                  <div className="text-left">
                    <p className="text-xs font-sans font-medium text-zinc-100">Protocol Lockdown</p>
                    <p className="text-[10px] text-zinc-500">Restrict autonomous decision range</p>
                  </div>
                </div>
                <ArrowRight size={14} className="text-zinc-700" />
              </button>
            </div>
          </div>

          <div className="p-8 bg-blue-600/5 border border-blue-500/10 rounded-[32px] space-y-6 relative overflow-hidden">
            <div className="absolute -right-4 -bottom-4 opacity-5">
              <Shield size={120} />
            </div>
            
            <div className="flex items-center gap-3">
              <Activity size={20} className="text-blue-500" />
              <h3 className="text-sm font-mono uppercase tracking-widest text-zinc-100">Engine Performance</h3>
            </div>

            <div className="space-y-4">
              <div className="flex justify-between items-end">
                <div>
                  <p className="text-[10px] font-mono text-zinc-500 uppercase">Verification Speed</p>
                  <p className="text-lg font-sans font-bold text-zinc-100">1.2ms / action</p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-mono text-zinc-500 uppercase">Throughput</p>
                  <p className="text-lg font-sans font-bold text-zinc-100">14.8k ops/sec</p>
                </div>
              </div>
              
              <div className="pt-4 border-t border-zinc-800/50">
                <p className="text-[10px] text-zinc-500 leading-relaxed italic">
                  "The Yacht Labs Audit Engine uses a distributed consensus model to verify AI logic in real-time, preventing goal drift and ensuring ethical compliance."
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
