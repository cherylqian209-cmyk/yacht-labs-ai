import React from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { YachtLogo } from '../components/YachtLogo';
import { Book, Code, Store, MessageSquare, ArrowRight, Github, Mail } from 'lucide-react';

import Navbar from '../components/Navbar';

import { useTheme } from '../contexts/ThemeContext';

export default function Resources() {
  const { theme } = useTheme();
  const resources = [
    {
      title: "Documentation",
      description: "Deep dive into the Yacht Labs architecture, engine logic, and deployment strategies.",
      icon: Book,
      link: "/docs"
    },
    {
      title: "Community Blog",
      description: "Insights on the future of product development, AI synthesis, and founder leverage.",
      icon: MessageSquare,
      link: "/blog"
    },
    {
      title: "Build Marketplace",
      description: "Explore and clone high-fidelity build modules synthesized by the community.",
      icon: Store,
      link: "/marketplace"
    }
  ];

  return (
    <div className="min-h-screen bg-bg text-text-primary font-sans selection:bg-accent/30 selection:text-text-primary flex flex-col transition-colors duration-300">
      <Navbar />

      <main className="flex-1">
        <section className="pt-48 pb-24 px-8">
          <div className="max-w-6xl mx-auto text-center space-y-8">
            <motion.h1 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-6xl md:text-8xl font-sans font-medium tracking-tighter mb-8 bg-gradient-to-b from-text-primary to-text-secondary bg-clip-text text-transparent italic"
            >
              The Commons.
            </motion.h1>
            <p className="text-text-muted text-xl font-light max-w-2xl mx-auto leading-relaxed">
              Knowledge and tools to help you master the art of product synthesis. From advanced documentation to community-driven modules.
            </p>
          </div>
        </section>

        <section className="py-24 px-8">
          <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8">
            {resources.map((resource, i) => (
              <Link 
                key={i}
                to={resource.link}
                className="group p-12 border border-border bg-surface rounded-[40px] hover:border-accent/30 transition-all"
              >
                <div className="w-16 h-16 bg-bg border border-border rounded-2xl flex items-center justify-center text-text-muted group-hover:text-accent group-hover:bg-accent/10 transition-all mb-12">
                   <resource.icon size={32} />
                </div>
                <h3 className="text-3xl font-sans font-medium text-text-primary mb-6">{resource.title}</h3>
                <p className="text-text-muted font-light leading-relaxed mb-8">{resource.description}</p>
                <div className="flex items-center gap-3 text-[10px] font-mono uppercase tracking-[0.2em] text-accent group-hover:gap-5 transition-all">
                  Access Resource <ArrowRight size={14} />
                </div>
              </Link>
            ))}
          </div>
        </section>

        <section className="py-32 px-8 bg-surface border-t border-border">
           <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center gap-16">
              <div className="flex-1 space-y-8">
                <h2 className="text-[10px] font-mono uppercase tracking-[0.2em] text-accent font-bold">The Laboratory</h2>
                <h3 className="text-4xl font-sans font-medium tracking-tight leading-tight text-text-primary">Join the conversation on the future of code.</h3>
                <p className="text-text-muted text-lg font-light leading-relaxed">
                   We're building an ecosystem for ambitious builders. Follow our progress on GitHub, or reach out to the team directly for early access to experimental features.
                </p>
                <div className="flex gap-4">
                   <a href="#" className="px-6 py-3 border border-border bg-bg rounded-xl text-xs font-mono uppercase tracking-widest text-text-muted hover:text-text-primary hover:border-text-primary transition-all flex items-center gap-2">
                     <Github size={14} /> GitHub
                   </a>
                   <a href="mailto:hello@yacht-labs.com" className="px-6 py-3 border border-border bg-bg rounded-xl text-xs font-mono uppercase tracking-widest text-text-muted hover:text-text-primary hover:border-text-primary transition-all flex items-center gap-2">
                     <Mail size={14} /> Contact
                   </a>
                </div>
              </div>
              <div className="flex-1 h-64 bg-bg border border-border rounded-[32px] p-8 flex items-center justify-center">
                 <YachtLogo className="w-24 h-24 opacity-10" />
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
