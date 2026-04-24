import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Rocket, Zap, Layers, Sparkles, ArrowRight, Shield, Globe, Terminal } from 'lucide-react';
import { YachtLogo } from '../components/YachtLogo';
import { motion } from 'framer-motion';
import Navbar from './Navbar';

export default function Subpage({
  title,
  subtitle,
  description,
  features,
  icon: Icon = Sparkles
}: {
  title: string,
  subtitle: string,
  description: string,
  features: { title: string, description: string, icon: any }[],
  icon?: any
}) {
  return (
    <div className="min-h-screen bg-bg text-text-primary flex flex-col">
      <Navbar />

      <main className="flex-1">
        {/* Hero */}
        <section className="px-8 py-24 md:py-32 flex flex-col items-center text-center max-w-4xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-16 h-16 bg-accent-dark border border-accent/30 rounded-2xl flex items-center justify-center text-accent mb-8 shadow-[0_0_30px_rgba(0,116,217,0.2)]"
          >
            <Icon size={32} />
          </motion.div>
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-5xl md:text-7xl font-sans font-bold tracking-tight mb-6 text-text-primary"
          >
            {title}
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-[10px] font-mono uppercase tracking-[0.4em] text-accent mb-8"
          >
            {subtitle}
          </motion.p>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="text-lg md:text-xl text-text-secondary font-light leading-relaxed mb-12"
          >
            {description}
          </motion.p>
          <Link
            to="/signup"
            className="tech-button px-8 py-4 rounded-xl inline-flex items-center gap-3"
          >
            Start Building Now <ArrowRight size={14} />
          </Link>
        </section>

        {/* Features */}
        <section className="px-8 py-24 bg-surface border-t border-border">
          <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8">
            {features.map((f, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="p-8 bg-bg border border-border rounded-3xl hover:border-border-hover transition-colors group"
              >
                <div className="w-12 h-12 bg-surface-hover border border-border rounded-xl flex items-center justify-center text-text-muted mb-6 group-hover:text-text-primary transition-colors">
                  <f.icon size={24} />
                </div>
                <h3 className="text-xl font-mono uppercase tracking-tight text-text-primary mb-4">{f.title}</h3>
                <p className="text-text-muted font-light text-sm leading-relaxed">{f.description}</p>
              </motion.div>
            ))}
          </div>
        </section>

        {/* CTA */}
        <section className="px-8 py-32 flex flex-col items-center text-center">
          <h2 className="text-3xl md:text-4xl font-sans font-bold tracking-tight mb-8 text-text-primary">
            Ready to accelerate your workflow?
          </h2>
          <div className="flex gap-4">
            <Link
              to="/signup"
              className="tech-button px-8 py-4 rounded-xl"
            >
              Sign Up Free
            </Link>
            <Link
              to="/pricing"
              className="tech-button-secondary px-8 py-4 rounded-xl"
            >
              View Pricing
            </Link>
          </div>
        </section>
      </main>

      <footer className="px-8 py-12 border-t border-border bg-surface">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="flex items-center gap-3">
            <YachtLogo className="w-5 h-5" />
            <span className="font-mono text-sm tracking-tighter uppercase text-text-muted">© 2026 Yacht Labs</span>
          </div>
          <div className="flex items-center gap-8 text-[9px] font-mono uppercase tracking-widest text-text-muted">
            <Link to="/product" className="hover:text-text-secondary transition-colors">Product</Link>
            <Link to="/solutions" className="hover:text-text-secondary transition-colors">Solutions</Link>
            <Link to="/resources" className="hover:text-text-secondary transition-colors">Resources</Link>
            <Link to="/about" className="hover:text-text-secondary transition-colors">Company</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
