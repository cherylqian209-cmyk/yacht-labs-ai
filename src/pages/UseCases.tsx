import React from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { YachtLogo } from '../components/YachtLogo';
import { Rocket, Shield, Cpu, Globe, ArrowRight, Github, Mail } from 'lucide-react';

import Navbar from '../components/Navbar';

import { useTheme } from '../contexts/ThemeContext';

export default function UseCases() {
  const { theme } = useTheme();
  const cases = [
    {
      title: "Venture Pre-Seed",
      tag: "Founders",
      description: "Go from napkin sketch to a functional, investor-ready prototype in 48 hours. Not a pitch deck—a product.",
      icon: Rocket
    },
    {
      title: "Enterprise Internal",
      tag: "Operations",
      description: "Synthesize high-security internal dashboards and tools that integrate with existing legacy data silos.",
      icon: Shield
    },
    {
      title: "AI Native Startups",
      tag: "Next-Gen",
      description: "Build applications where AI isn't just a feature, but the core architecture. Leverage native LLM integration.",
      icon: Cpu
    }
  ];

  return (
    <div className="min-h-screen bg-bg text-text-primary font-sans selection:bg-accent/30 selection:text-text-primary flex flex-col transition-colors duration-300">
      <Navbar />

      <main className="flex-1">
        <section className="pt-48 pb-24 px-8">
          <div className="max-w-6xl mx-auto text-center">
            <motion.h1 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-6xl md:text-8xl font-sans font-medium tracking-tighter mb-8 italic"
            >
              Built for <span className="text-accent underline decoration-accent/30 underline-offset-8">Speed.</span>
            </motion.h1>
            <p className="text-text-muted text-xl font-light max-w-2xl mx-auto leading-relaxed">
              Whether you're a solo founder or an enterprise architect, Yacht Labs provides the leverage you need to ship.
            </p>
          </div>
        </section>

        <section className="py-32 px-8">
          <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8">
            {cases.map((useCase, i) => (
              <motion.div 
                key={i}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1 }}
                className="p-10 border border-border bg-bg/50 rounded-[32px] group hover:border-accent/30 transition-all shadow-xl"
              >
                <div className="w-12 h-12 bg-surface border border-border rounded-2xl flex items-center justify-center text-accent mb-8 group-hover:scale-110 transition-transform">
                  <useCase.icon size={24} />
                </div>
                <h2 className="text-[10px] font-mono uppercase tracking-[0.2em] text-accent font-bold mb-4">{useCase.tag}</h2>
                <h3 className="text-2xl font-sans font-medium tracking-tight mb-4 text-text-primary uppercase">{useCase.title}</h3>
                <p className="text-text-muted font-light leading-relaxed mb-8">{useCase.description}</p>
                <Link to="/studio" className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-widest text-text-primary group-hover:gap-4 transition-all">
                  Start Building <ArrowRight size={14} />
                </Link>
              </motion.div>
            ))}
          </div>
        </section>

        <section className="py-32 px-8 bg-surface border-t border-border overflow-hidden">
          <div className="max-w-6xl mx-auto">
             <div className="grid grid-cols-1 md:grid-cols-2 gap-24 items-center">
                <div className="space-y-8">
                  <h2 className="text-[10px] font-mono uppercase tracking-[0.2em] text-accent font-bold">The Founder Flow</h2>
                  <h3 className="text-4xl md:text-5xl font-sans font-medium tracking-tighter leading-tight italic">Ship your MVP before <br/> <span className="text-accent underline decoration-accent/30 underline-offset-8">self-doubt kicks in.</span></h3>
                  <p className="text-text-muted text-lg font-light leading-relaxed">
                    Yacht Labs removes the "technical wall." You focus on the problem and the customer, we handle the synthesis. No more waiting 3 months for a V1.
                  </p>
                  <blockquote className="pl-6 border-l-2 border-accent italic text-text-muted">
                    "Yacht Labs literally shortened our prototyping phase by 12 weeks. We went into our Seed round with a functional app that we built in a weekend."
                  </blockquote>
                </div>
                <div className="relative">
                   <div className="absolute inset-0 bg-accent/10 blur-[120px]" />
                   <div className="relative aspect-video bg-bg border border-border rounded-3xl p-8 overflow-hidden shadow-2xl">
                      <div className="flex items-center gap-2 mb-8">
                        <div className="w-3 h-3 rounded-full bg-surface" />
                        <div className="w-3 h-3 rounded-full bg-surface" />
                        <div className="w-3 h-3 rounded-full bg-surface" />
                      </div>
                      <div className="space-y-4">
                        <div className="h-2 w-3/4 bg-surface rounded-full" />
                        <div className="h-2 w-full bg-surface rounded-full" />
                        <div className="h-2 w-1/2 bg-accent/40 rounded-full" />
                        <div className="pt-8 grid grid-cols-2 gap-4">
                           <div className="h-32 bg-surface/50 border border-border rounded-xl" />
                           <div className="h-32 bg-surface/50 border border-border rounded-xl" />
                        </div>
                      </div>
                   </div>
                </div>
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
