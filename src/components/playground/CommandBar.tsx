import React, { useState, useRef, useEffect } from 'react';
import { Sparkles, ArrowRight, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface CommandBarProps {
  onSubmit: (command: string) => void;
  isProcessing: boolean;
  lastMessage: string | null;
}

const QUICK_COMMANDS = [
  { label: 'Dashboard', command: 'make this a dashboard' },
  { label: 'Landing', command: 'make this a saas landing page' },
  { label: '+ Pricing', command: 'add pricing section' },
  { label: '+ Testimonials', command: 'add testimonials' },
  { label: '+ Login', command: 'add login form' },
  { label: 'Dark mode', command: 'dark mode' },
];

const SUGGESTIONS = [
  "make this a dashboard",
  "add a pricing section",
  "add testimonials",
  "dark mode",
  "add login form",
  "make the hero bolder",
  "remove footer",
  "add contact form",
  "purple palette",
  "green palette",
];

export default function CommandBar({ onSubmit, isProcessing, lastMessage }: CommandBarProps) {
  const [value, setValue] = useState('');
  const [focused, setFocused] = useState(false);
  const [filtered, setFiltered] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (value.trim().length > 1) {
      setFiltered(
        SUGGESTIONS.filter((s) => s.toLowerCase().includes(value.toLowerCase())).slice(0, 5)
      );
    } else {
      setFiltered([]);
    }
  }, [value]);

  const submit = (cmd?: string) => {
    const command = (cmd ?? value).trim();
    if (!command || isProcessing) return;
    onSubmit(command);
    setValue('');
    setFiltered([]);
    inputRef.current?.blur();
  };

  return (
    <div className="flex flex-col gap-1.5 w-full max-w-xl relative">
      {/* Input */}
      <div
        className={`flex items-center gap-2 bg-[#111111] border rounded-xl px-3 py-2 transition-all duration-150 ${
          focused ? 'border-indigo-500/60 shadow-lg shadow-indigo-950/40' : 'border-[#2a2a2a]'
        }`}
      >
        {isProcessing ? (
          <Loader2 size={15} className="text-indigo-400 shrink-0 animate-spin" />
        ) : (
          <Sparkles size={15} className="text-indigo-400 shrink-0" />
        )}
        <input
          ref={inputRef}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 150)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') submit();
            if (e.key === 'Escape') { setValue(''); inputRef.current?.blur(); }
          }}
          placeholder='Try: "make this a dashboard" or "add pricing"'
          className="flex-1 bg-transparent text-white text-sm placeholder:text-[#444] outline-none min-w-0"
          disabled={isProcessing}
        />
        {value && (
          <button
            onMouseDown={(e) => { e.preventDefault(); submit(); }}
            className="shrink-0 p-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 transition-colors"
          >
            <ArrowRight size={13} className="text-white" />
          </button>
        )}
      </div>

      {/* Autocomplete dropdown */}
      <AnimatePresence>
        {focused && filtered.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.12 }}
            className="absolute top-full mt-1 left-0 right-0 bg-[#111111] border border-[#2a2a2a] rounded-xl overflow-hidden shadow-2xl z-50"
          >
            {filtered.map((s) => (
              <button
                key={s}
                onMouseDown={(e) => { e.preventDefault(); submit(s); }}
                className="w-full text-left px-3 py-2 text-sm text-[#aaa] hover:bg-[#1a1a1a] hover:text-white transition-colors flex items-center gap-2"
              >
                <Sparkles size={12} className="text-indigo-400 shrink-0" />
                {s}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Last message toast */}
      <AnimatePresence>
        {lastMessage && (
          <motion.div
            key={lastMessage}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="absolute -bottom-7 left-0 text-[11px] text-emerald-400 font-medium whitespace-nowrap"
          >
            ✓ {lastMessage}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Quick-action chips (shown in a parent-level row, rendered separately) */}
    </div>
  );
}

// Exported separately so Playground can render chips inline in the toolbar
export function QuickCommandChips({
  onSubmit,
  isProcessing,
}: {
  onSubmit: (command: string) => void;
  isProcessing: boolean;
}) {
  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      {QUICK_COMMANDS.map((qc) => (
        <button
          key={qc.command}
          onClick={() => onSubmit(qc.command)}
          disabled={isProcessing}
          className="px-2.5 py-1 rounded-lg bg-[#1a1a1a] hover:bg-[#252525] border border-[#2a2a2a] hover:border-[#3a3a3a] text-[#888] hover:text-white text-[11px] font-medium transition-all disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {qc.label}
        </button>
      ))}
    </div>
  );
}
