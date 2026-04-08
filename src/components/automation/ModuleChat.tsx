import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageSquare, Send, Sparkles, X, User, Cpu } from 'lucide-react';

interface ModuleChatProps {
  module: string;
}

export default function ModuleChat({ module }: ModuleChatProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [chatHistory, setChatHistory] = useState<any[]>([
    { 
      role: 'ai', 
      text: `Hello! I'm your context-aware assistant for the ${module} module. How can I help you refine your growth strategy today?`,
      time: 'Just now'
    }
  ]);

  const handleSend = () => {
    if (!message.trim()) return;
    
    const newHistory = [
      ...chatHistory,
      { role: 'user', text: message, time: 'Just now' }
    ];
    setChatHistory(newHistory);
    setMessage('');

    // Simulate AI response
    setTimeout(() => {
      setChatHistory(prev => [
        ...prev,
        { 
          role: 'ai', 
          text: `Synthesizing insights for your request about ${module}... I'm collaborating with the Yacht Labs team to ensure your project achieves 100% resonance.`,
          time: 'Just now'
        }
      ]);
    }, 1000);
  };

  return (
    <div className="mt-12">
      {!isOpen ? (
        <button 
          onClick={() => setIsOpen(true)}
          className="flex items-center gap-3 px-6 py-3 bg-zinc-900 border border-zinc-800 rounded-2xl text-zinc-400 hover:text-zinc-100 hover:border-zinc-700 transition-all group"
        >
          <MessageSquare size={18} className="group-hover:scale-110 transition-transform" />
          <span className="text-xs font-mono uppercase tracking-widest">Open {module} AI Chat</span>
          <div className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
        </button>
      ) : (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-zinc-900/30 border border-zinc-800 rounded-[32px] overflow-hidden flex flex-col h-[500px] shadow-2xl"
        >
          <div className="p-6 border-b border-zinc-800 flex items-center justify-between bg-zinc-900/50">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-blue-600/20 rounded-lg flex items-center justify-center">
                <Sparkles size={16} className="text-blue-500" />
              </div>
              <div>
                <h3 className="text-sm font-mono uppercase tracking-widest text-zinc-100">{module} Assistant</h3>
                <p className="text-[8px] text-zinc-500 uppercase tracking-widest">Collaborating with Yacht Labs</p>
              </div>
            </div>
            <button onClick={() => setIsOpen(false)} className="text-zinc-600 hover:text-zinc-400 transition-colors">
              <X size={18} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
            {chatHistory.map((msg, i) => (
              <div key={i} className={`flex gap-4 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                <div className={`w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center border ${
                  msg.role === 'ai' ? 'bg-blue-600/10 border-blue-500/20 text-blue-500' : 'bg-zinc-800 border-zinc-700 text-zinc-400'
                }`}>
                  {msg.role === 'ai' ? <Cpu size={14} /> : <User size={14} />}
                </div>
                <div className={`flex-1 space-y-1 ${msg.role === 'user' ? 'text-right' : ''}`}>
                  <div className="flex items-center gap-2 justify-start">
                    {msg.role === 'user' && <span className="flex-1" />}
                    <span className="text-[10px] font-mono text-zinc-500 uppercase">{msg.role === 'ai' ? 'AI Assistant' : 'You'}</span>
                    <span className="text-[8px] font-mono text-zinc-700 uppercase">{msg.time}</span>
                    {msg.role === 'ai' && <span className="flex-1" />}
                  </div>
                  <div className={`inline-block p-4 rounded-2xl text-xs leading-relaxed ${
                    msg.role === 'ai' ? 'bg-zinc-900/50 border border-zinc-800 text-zinc-300' : 'bg-blue-600 text-white'
                  }`}>
                    {msg.text}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="p-6 border-t border-zinc-800 bg-zinc-900/50">
            <div className="relative">
              <input 
                type="text"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                placeholder={`Ask about ${module}...`}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl py-3 pl-4 pr-12 text-xs font-mono text-zinc-300 focus:outline-none focus:border-zinc-700 transition-colors"
              />
              <button 
                onClick={handleSend}
                disabled={!message.trim()}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-600 hover:text-blue-500 disabled:opacity-50 transition-colors"
              >
                <Send size={18} />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
