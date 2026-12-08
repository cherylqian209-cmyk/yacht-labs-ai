import React from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { YachtLogo } from '../components/YachtLogo';
import { Layers, Database, Shield, Zap, ArrowRight, Github, Mail } from 'lucide-react';

import Navbar from '../components/Navbar';

import { useTheme } from '../contexts/ThemeContext';

export default function Solutions() {
  const { theme } = useTheme();

  return (
    <div className="min-h-screen bg-bg text-text-primary font-sans selection:bg-accent/30 selection:text-text-primary flex flex-col transition-colors duration-300">
      <Navbar />

      <main className="flex-1">
        <section className="pt-48 pb-24 px-8">
          <div className="max-w-6xl mx-auto">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              className="max-w-3xl"
            >
              <h1 className="text-6xl md:text-8xl font-sans font-medium tracking-tighter mb-8 leading-[0.9] bg-gradient-to-b from-text-primary to-text-secondary bg-clip-text text-transparent italic">
                Architectural <br/> Integrity.
              </h1>
              <p className="text-text-muted text-xl font-light leading-relaxed">
                Yacht Labs provides the solutions needed to build production-grade applications that scale from the first user to millions.
              </p>
            </motion.div>
          </div>
        </section>

        <section className="py-24 px-8 bg-surface border-y border-border">
          <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-16">
            <div className="p-12 border border-border bg-bg rounded-3xl space-y-8 shadow-xl">
              <div className="w-12 h-12 bg-accent/10 border border-accent/20 rounded-2xl flex items-center justify-center text-accent">
                <Database size={24} />
              </div>
              <h3 className="text-2xl font-sans font-medium tracking-tight text-text-primary uppercase">Full-Stack Synthesis</h3>
              <p className="text-text-muted font-light leading-relaxed">
                Synthesis isn't just about UI. Yacht generates the data models, API endpoints, and serverless logic required for complex full-stack applications.
              </p>
              <ul className="space-y-4 text-[10px] font-mono uppercase tracking-widest text-text-muted">
                <li className="flex items-center gap-3"><Zap size={14} className="text-accent" /> Auto-provisioned Databases</li>
                <li className="flex items-center gap-3"><Zap size={14} className="text-accent" /> Real-time Auth Integration</li>
                <li className="flex items-center gap-3"><Zap size={14} className="text-accent" /> Serverless Logic Engine</li>
              </ul>
            </div>

            <div className="p-12 border border-border bg-bg rounded-3xl space-y-8 shadow-xl">
              <div className="w-12 h-12 bg-bg border border-border rounded-2xl flex items-center justify-center text-text-muted">
                <Shield size={24} />
              </div>
              <h3 className="text-2xl font-sans font-medium tracking-tight text-text-primary uppercase">Enterprise Security</h3>
              <p className="text-text-muted font-light leading-relaxed">
                Security shouldn't be an afterthought. Yacht synthesizes applications with best-practice security rules and data isolation policies baked in.
              </p>
              <ul className="space-y-4 text-[10px] font-mono uppercase tracking-widest text-text-muted">
                <li className="flex items-center gap-3"><Shield size={14} className="text-text-primary" /> RBAC Policy Synthesis</li>
                <li className="flex items-center gap-3"><Shield size={14} className="text-text-primary" /> Data Encryption at Rest</li>
                <li className="flex items-center gap-3"><Shield size={14} className="text-text-primary" /> Automated Vulnerability Scans</li>
              </ul>
            </div>
          </div>
        </section>

        <section className="py-32 px-8">
           <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center gap-24">
              <div className="flex-1 space-y-8">
                 <h2 className="text-[10px] font-mono uppercase tracking-[0.2em] text-accent font-bold">The Stack</h2>
                 <h3 className="text-4xl font-sans font-medium tracking-tighter text-text-primary italic">Modern Industry Standards. <span className="text-accent underline decoration-accent/30 underline-offset-8">No Magic.</span></h3>
                 <p className="text-text-muted text-lg font-light leading-relaxed">
                   We build on the tools you already know and trust. Yacht synthesizes high-quality React code, Tailwind CSS utility classes, and Firebase backends.
                 </p>
                 <div className="flex flex-wrap gap-4 pt-4">
                    <div className="px-4 py-2 bg-surface border border-border rounded-lg text-[10px] font-mono text-text-muted uppercase tracking-widest">TypeScript</div>
                    <div className="px-4 py-2 bg-surface border border-border rounded-lg text-[10px] font-mono text-text-muted uppercase tracking-widest">Tailwind CSS</div>
                    <div className="px-4 py-2 bg-surface border border-border rounded-lg text-[10px] font-mono text-text-muted uppercase tracking-widest">PostgreSQL</div>
                    <div className="px-4 py-2 bg-surface border border-border rounded-lg text-[10px] font-mono text-text-muted uppercase tracking-widest">Vite</div>
                 </div>
              </div>
              <div className="flex-1 grid grid-cols-2 gap-4">
                 <div className="h-48 bg-surface rounded-3xl border border-border" />
                 <div className="h-48 bg-accent/10 rounded-3xl border border-accent/20 flex items-center justify-center">
                    <Layers className="text-accent" size={48} />
                 </div>
                 <div className="col-span-2 h-48 bg-surface/50 border border-border rounded-3xl" />
              </div>
           </div>
        </section>
      </main>

      <footer className="p-24 border-t border-border bg-bg">
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-24">
          <div className="col-span-2 space-y-8">
            <Link to="/" className="flex items-center gap-4">
              <YachtLogo className="w-8 h-8" />
              <span className="text-xl font-mono uppercase tracking-widest text-text-primary">Yacht Labs</span>
            </Link>
            <p className="text-text-muted max-w-sm font-light leading-relaxed">
              Synthesizing creative intent into technical existence. The world's first software inference engine for high-fidelity product creation.
            </p>
          </div>

          <div className="space-y-6">
            <h4 className="text-[10px] font-mono uppercase tracking-[0.2em] text-text-primary font-bold">Laboratory</h4>
            <div className="flex flex-col gap-3">
              <Link to="/studio" className="text-sm text-text-muted hover:text-text-primary transition-colors">Studio</Link>
              <Link to="/gallery" className="text-sm text-text-muted hover:text-text-primary transition-colors">Gallery</Link>
              <Link to="/pricing" className="text-sm text-text-muted hover:text-text-primary transition-colors">Synthesis Tiers</Link>
            </div>
          </div>

          <div className="space-y-6">
            <h4 className="text-[10px] font-mono uppercase tracking-[0.2em] text-text-primary font-bold">Connect</h4>
            <div className="flex flex-col gap-3">
              <a href="#" className="text-sm text-text-muted hover:text-text-primary transition-colors">GitHub</a>
              <a href="#" className="text-sm text-text-muted hover:text-text-primary transition-colors">Twitter (X)</a>
              <a href="#" className="text-sm text-text-muted hover:text-text-primary transition-colors">Discord</a>
            </div>
          </div>
        </div>
        <div className="max-w-6xl mx-auto pt-24 border-t border-border mt-24 flex flex-col md:flex-row justify-between items-center gap-8">
          <p className="text-[10px] font-mono uppercase tracking-widest text-text-muted/50">© 2024 Yacht Labs Inc. All rights synthesized.</p>
          <div className="flex gap-8">
            <Link to="/privacy" className="text-[10px] font-mono uppercase tracking-widest text-text-muted/50 hover:text-text-primary transition-colors">Privacy</Link>
            <Link to="/terms" className="text-[10px] font-mono uppercase tracking-widest text-text-muted/50 hover:text-text-primary transition-colors">Terms</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
