import React from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { YachtLogo } from '../components/YachtLogo';
import { Zap, ShieldCheck, Box, Activity, Layers, Rocket, ArrowRight, Github, Mail } from 'lucide-react';

import Navbar from '../components/Navbar';

import { useTheme } from '../contexts/ThemeContext';

export default function Product() {
  const { theme } = useTheme();

  return (
    <div className="min-h-screen bg-bg text-text-primary font-sans selection:bg-accent/30 selection:text-text-primary flex flex-col transition-colors duration-300">
      <Navbar />

      <main className="flex-1">
        {/* Hero */}
        <section className="pt-48 pb-32 px-8">
          <div className="max-w-6xl mx-auto">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
            >
              <h1 className="text-6xl md:text-8xl font-sans font-medium tracking-tighter leading-[0.9] mb-8 bg-gradient-to-b from-text-primary to-text-secondary bg-clip-text text-transparent italic">
                The Product <br/>
                Synthesis Engine.
              </h1>
              <p className="text-text-muted text-lg md:text-xl font-light max-w-2xl leading-relaxed">
                A new category of builder. Not a CMS, not an IDE—an autonomous synthesis engine that translates creative intent into technical existence.
              </p>
            </motion.div>
          </div>
        </section>

        {/* Core Pillars */}
        <section className="py-32 px-8 bg-surface border-y border-border">
          <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-12">
            <div className="space-y-6">
              <div className="w-12 h-12 bg-accent/10 border border-accent/20 rounded-2xl flex items-center justify-center text-accent">
                <Box size={24} />
              </div>
              <h3 className="text-xl font-sans font-medium tracking-tight text-text-primary uppercase">The Assembler</h3>
              <p className="text-text-muted font-light leading-relaxed">
                Yacht's core engine doesn't just generate text; it synthesizes production-grade architecture. It understands data models, routing, and component state as a unified whole.
              </p>
            </div>
            <div className="space-y-6">
              <div className="w-12 h-12 bg-bg border border-border rounded-2xl flex items-center justify-center text-text-muted">
                <ShieldCheck size={24} />
              </div>
              <h3 className="text-xl font-sans font-medium tracking-tight text-text-primary uppercase">Refined Integrity</h3>
              <p className="text-text-muted font-light leading-relaxed">
                Zero vendor lock-in. Every build produces clean, readable TypeScript and Tailwind CSS. Export your source code to any environment with zero friction.
              </p>
            </div>
            <div className="space-y-6">
              <div className="w-12 h-12 bg-bg border border-border rounded-2xl flex items-center justify-center text-text-muted">
                <Zap size={24} />
              </div>
              <h3 className="text-xl font-sans font-medium tracking-tight text-text-primary uppercase">Zero-Ops Hosting</h3>
              <p className="text-text-muted font-light leading-relaxed">
                Deployments happen on the global edge. No managing servers, no configuring DNS. Yacht handles the distribution so you can focus on the product.
              </p>
            </div>
          </div>
        </section>

        {/* Feature Walkthrough */}
        <section className="py-32 px-8">
          <div className="max-w-6xl mx-auto space-y-32">
            <div className="flex flex-col md:flex-row items-center gap-24">
              <div className="flex-1 space-y-8">
                <h2 className="text-[10px] font-mono uppercase tracking-[0.2em] text-accent font-bold">Think Stage</h2>
                <h3 className="text-4xl md:text-5xl font-sans font-medium tracking-tighter leading-tight text-text-primary italic">From Raw Research to <span className="text-accent underline decoration-accent/30 underline-offset-8">Technical Briefs.</span></h3>
                <p className="text-text-muted text-lg font-light leading-relaxed">
                  Paste your raw research, founder notes, or competitor teardowns. Our AI Accelerator synthesizes this into a high-fidelity design brief that defines your MVP's core logic.
                </p>
                <div className="flex items-center gap-4 pt-4">
                  <div className="px-4 py-2 bg-surface border border-border rounded-lg text-[10px] font-mono text-text-muted uppercase tracking-widest">Competitive Analysis</div>
                  <div className="px-4 py-2 bg-surface border border-border rounded-lg text-[10px] font-mono text-text-muted uppercase tracking-widest">User Flow Mapping</div>
                </div>
              </div>
              <div className="flex-1 aspect-square bg-surface/30 border border-border rounded-[48px] overflow-hidden p-12">
                <div className="w-full h-full bg-bg border border-border rounded-3xl p-8 space-y-6 shadow-2xl">
                  <div className="h-4 w-1/2 bg-accent/20 rounded-full animate-pulse" />
                  <div className="space-y-3">
                    <div className="h-2 w-full bg-surface rounded-full" />
                    <div className="h-2 w-full bg-surface rounded-full" />
                    <div className="h-2 w-3/4 bg-surface rounded-full" />
                  </div>
                  <div className="grid grid-cols-2 gap-4 pt-8">
                    <div className="h-24 bg-surface/50 rounded-xl border border-border" />
                    <div className="h-24 bg-surface/50 rounded-xl border border-border" />
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-col md:flex-row-reverse items-center gap-24">
              <div className="flex-1 space-y-8">
                <h2 className="text-[10px] font-mono uppercase tracking-[0.2em] text-accent font-bold md:text-left">Build Stage</h2>
                <h3 className="text-4xl md:text-5xl font-sans font-medium tracking-tighter leading-tight text-text-primary italic">Constructing <span className="text-accent underline decoration-accent/30 underline-offset-8">The Matrix.</span></h3>
                <p className="text-text-muted text-lg font-light leading-relaxed">
                  The Workbench provides a high-fidelity interface for structural synthesis. Review your blueprint, refine permissions, and trigger the assembly with zero manual boilerplate.
                </p>
                <div className="flex items-center gap-4 pt-4 md:justify-start justify-end">
                  <div className="px-4 py-2 bg-surface border border-border rounded-lg text-[10px] font-mono text-text-muted uppercase tracking-widest">Type-Safe Blueprints</div>
                  <div className="px-4 py-2 bg-surface border border-border rounded-lg text-[10px] font-mono text-text-muted uppercase tracking-widest">Atomic Assembly</div>
                </div>
              </div>
              <div className="flex-1 aspect-square bg-accent/5 border border-accent/20 rounded-[48px] overflow-hidden p-12">
                <div className="w-full h-full bg-bg border border-border rounded-3xl p-8 flex flex-col justify-between shadow-2xl">
                  <div className="space-y-4">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="flex items-center gap-4">
                        <div className="w-3 h-3 rounded-sm bg-accent/20" />
                        <div className="flex-1 h-2 bg-surface rounded-full" />
                      </div>
                    ))}
                  </div>
                  <div className="h-12 w-full bg-accent text-bg rounded-xl flex items-center justify-center font-mono text-[10px] uppercase font-bold tracking-widest"> Deploying Synthesis... </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Global Distribution */}
        <section className="py-32 px-8 bg-surface border-t border-border">
          <div className="max-w-4xl mx-auto text-center space-y-8">
            <h2 className="text-[10px] font-mono uppercase tracking-[0.2em] text-accent font-bold">Kinetics Engine</h2>
            <h3 className="text-5xl font-sans font-medium tracking-tighter text-text-primary italic">Ship Everywhere. <br/> <span className="text-accent underline decoration-accent/30 underline-offset-8">Instantly.</span></h3>
            <p className="text-text-muted text-lg font-light leading-relaxed">
              Yacht Labs provides a global distribution engine. Deploy your synthesized apps to custom domains, generate Product Hunt kits, and manage your mission control from a single dashboard.
            </p>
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
