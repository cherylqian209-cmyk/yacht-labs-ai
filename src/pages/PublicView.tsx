import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { db, doc, collection, query, where, orderBy, limit, addDoc, serverTimestamp, auth } from '../firebase';
import { getDocCached, getDocsLimited, onSnapshotTracked } from '../lib/firestoreUtils';
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { YachtLogo } from '../components/YachtLogo';
import { motion, AnimatePresence } from 'framer-motion';
import { Globe, Zap, Layers, Share2, Copy, Check, FileText, ChevronRight, MessageSquare, Send, User, Download, Eye, Code, Smartphone, Tablet, Monitor, Layout, Maximize2, X as CloseIcon, Activity, AlertCircle, ShieldAlert } from 'lucide-react';
import { toast, Toaster } from 'sonner';

const DEVICE_PRESETS = [
  { id: 'iphone', name: 'iPhone (iOS)', width: 390, height: 844, icon: Smartphone, category: 'Mobile' },
  { id: 'iphone-se', name: 'iPhone SE', width: 375, height: 667, icon: Smartphone, category: 'Mobile' },
  { id: 'iphone-plus', name: 'iPhone Plus', width: 428, height: 926, icon: Smartphone, category: 'Mobile' },
  { id: 'android-small', name: 'Small Android', width: 360, height: 640, icon: Smartphone, category: 'Mobile' },
  { id: 'android-std', name: 'Standard Android', width: 360, height: 800, icon: Smartphone, category: 'Mobile' },
  { id: 'android-large', name: 'Large Android', width: 412, height: 915, icon: Smartphone, category: 'Mobile' },
  { id: 'ipad-mini', name: 'iPad Mini', width: 768, height: 1024, icon: Tablet, category: 'Tablet' },
  { id: 'ipad-air', name: 'iPad Air', width: 820, height: 1180, icon: Tablet, category: 'Tablet' },
  { id: 'ipad-pro-11', name: 'iPad Pro 11"', width: 834, height: 1194, icon: Tablet, category: 'Tablet' },
  { id: 'ipad-pro-12', name: 'iPad Pro 12.9"', width: 1024, height: 1366, icon: Tablet, category: 'Tablet' },
  { id: 'laptop-small', name: 'Small Laptop', width: 1280, height: 800, icon: Monitor, category: 'Desktop' },
  { id: 'desktop-std', name: 'Standard Desktop', width: 1440, height: 900, icon: Monitor, category: 'Desktop' },
  { id: 'desktop-large', name: 'Large Desktop', width: 1920, height: 1080, icon: Monitor, category: 'Desktop' },
  { id: 'responsive', name: 'Responsive', width: '100%', height: '100%', icon: Layout, category: 'Desktop' },
];

interface ParsedFile {
  name: string;
  content: string;
}

export default function PublicView() {
  const { id } = useParams();
  const [deployment, setDeployment] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [files, setFiles] = useState<ParsedFile[]>([]);
  const [activeFileIndex, setActiveFileIndex] = useState(0);
  const [viewMode, setViewMode] = useState<'code' | 'preview'>('preview');
  const [selectedDevice, setSelectedDevice] = useState(DEVICE_PRESETS.find(d => d.id === 'desktop-std') || DEVICE_PRESETS[21]);
  const [showDeviceMenu, setShowDeviceMenu] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [comments, setComments] = useState<any[]>([]);
  const [newComment, setNewComment] = useState('');
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [startTime] = useState(Date.now());
  const [acousticsLogs, setAcousticsLogs] = useState<any[]>([]);

  useEffect(() => {
    const unsub = auth.onAuthStateChanged((u) => setUser(u));
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!id) return;
    const q = query(
      collection(db, 'acoustics_logs'),
      where('deploymentId', '==', id),
      orderBy('timestamp', 'desc'),
      limit(10)
    );
    const unsub = onSnapshotTracked(q, (snap) => {
      setAcousticsLogs(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });
    return () => unsub();
  }, [id]);

  useEffect(() => {
    // Track time spent on unmount
    return () => {
      const timeSpent = Math.round((Date.now() - startTime) / 1000);
      if (timeSpent > 5) { // Only track if they stayed for more than 5 seconds
        trackEcho('time_spent', { seconds: timeSpent });
      }
    };
  }, [startTime]);

  useEffect(() => {
    if (!id) return;
    const q = query(
      collection(db, 'mission_chatter'),
      where('deploymentId', '==', id),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const unsub = onSnapshotTracked(q, (snap) => {
      setComments(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });
    return () => unsub();
  }, [id]);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, []);

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast.error("Authentication Required", {
        description: "Please sign in to join the conversation."
      });
      return;
    }
    if (!newComment.trim() || isSubmittingComment) return;

    setIsSubmittingComment(true);
    try {
      await addDoc(collection(db, 'mission_chatter'), {
        deploymentId: id,
        text: newComment.trim(),
        userId: user.uid,
        userName: user.displayName || 'Anonymous Lab Member',
        userPhoto: user.photoURL,
        createdAt: serverTimestamp()
      });
      setNewComment('');
      toast.success("Comment posted");
    } catch (error) {
      console.error("Comment failed:", error);
      toast.error("Failed to post comment");
    } finally {
      setIsSubmittingComment(false);
    }
  };

  const trackEcho = async (eventType: string, metadata = {}) => {
    if (!deployment?.projectId || !id) return;
    try {
      // We only use the API endpoint for tracking to ensure it's handled 
      // by the server with elevated privileges, bypassing client-side rule restrictions.
      fetch('/api/acoustics/echo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project_id: deployment.projectId,
          event: eventType,
          data: {
            ...metadata,
            screenWidth: window.innerWidth,
            screenHeight: window.innerHeight,
            userAgent: navigator.userAgent,
            path: window.location.pathname
          },
          timestamp: new Date().toISOString()
        })
      }).catch(err => console.debug('Echo suppressed:', err));

      // Send pulse to parent for real-time dashboard updates if in iframe
      if (window.parent !== window) {
        window.parent.postMessage({
          type: 'ACOUSTICS_PULSE',
          event: eventType,
          deploymentId: id,
          timestamp: new Date().toISOString()
        }, '*');
      }
    } catch (error) {
      // Silently fail telemetry - don't disrupt user experience
      console.debug('Echo failed:', error);
    }
  };

  useEffect(() => {
    if (viewMode !== 'preview') return;

    const handleInteraction = (e: any) => {
      const type = e.type;
      const target = e.target as HTMLElement;
      
      // Basic filtering to avoid spam
      const ignoredEvents = ['mousemove', 'mouseenter', 'mouseleave', 'mouseover', 'mouseout', 'wheel', 'scroll'];
      if (ignoredEvents.includes(type)) return;

      // Track significant events only
      let eventName = type;
      if (type === 'click') eventName = 'tap_click';
      if (type === 'dblclick') eventName = 'double_tap';
      if (type === 'touchstart' || type === 'touchend') {
        eventName = 'touch_interaction';
      }
      if (type === 'change' || type === 'submit') eventName = 'input_captured';

      trackEcho(eventName, {
        tagName: target.tagName,
        id: target.id,
        className: target.className,
        text: target.innerText?.slice(0, 30),
        value: (target as HTMLInputElement).value,
        type: (target as HTMLInputElement).type,
        checked: (target as HTMLInputElement).checked,
        x: e.clientX,
        y: e.clientY,
        pageX: e.pageX,
        pageY: e.pageY
      });
    };

    const events = [
      'click', 'dblclick', 'contextmenu', 
      'mousedown', 'mouseup', 'mouseenter', 'mouseleave',
      'touchstart', 'touchend', 'touchmove',
      'keydown', 'scroll', 'wheel', 'change', 'input', 'submit',
      'dragstart', 'dragend', 'drop', 'play', 'pause'
    ];

    events.forEach(name => window.addEventListener(name, handleInteraction, true));
    return () => events.forEach(name => window.removeEventListener(name, handleInteraction, true));
  }, [viewMode, deployment]);

  const cleanContent = (text: string) => {
    let cleaned = text;
    // Remove <thought>...</thought>
    cleaned = cleaned.replace(/<thought>[\s\S]*?<\/thought>/g, '');
    // Remove [Project Architecture Initialized] (case-insensitive)
    cleaned = cleaned.replace(/\[Project Architecture Initialized\]/gi, '');
    
    // Remove markdown code blocks if they wrap the entire content
    cleaned = cleaned.trim();
    
    // Handle cases where the entire output is wrapped in a markdown code block
    if (cleaned.startsWith('```')) {
      const lines = cleaned.split('\n');
      if (lines[0].startsWith('```')) {
        lines.shift();
      }
      if (lines[lines.length - 1].startsWith('```')) {
        lines.pop();
      }
      cleaned = lines.join('\n').trim();
    }
    
    return cleaned;
  };

  const parseFiles = (text: string) => {
    const cleaned = cleanContent(text);
    const files: ParsedFile[] = [];
    
    // More robust regex to handle variations in [FILE: ...] tags
    const parts = cleaned.split(/\[\s*FILE:\s*(.*?)\s*\]/gi);
    
    if (parts.length === 1) {
      // No delimiters found, treat as single file
      let content = cleaned;
      // Strip markdown code blocks if present
      if (content.startsWith('```')) {
        const lines = content.split('\n');
        if (lines[0].startsWith('```')) lines.shift();
        if (lines[lines.length - 1].startsWith('```')) lines.pop();
        content = lines.join('\n').trim();
      }
      files.push({ name: 'index.html', content });
    } else {
      // The first part is usually the preamble/file tree
      if (parts[0].trim()) {
        files.push({ name: 'Architecture', content: parts[0].trim() });
      }
      
      for (let i = 1; i < parts.length; i += 2) {
        const name = parts[i].trim();
        let content = parts[i + 1]?.trim() || '';
        
        // Strip markdown code blocks from individual file content if present
        // Handle variations like ```html, ```javascript, etc.
        if (content.startsWith('```')) {
          const lines = content.split('\n');
          if (lines[0].startsWith('```')) lines.shift();
          if (lines[lines.length - 1].startsWith('```')) lines.pop();
          content = lines.join('\n').trim();
        }
        
        files.push({ name, content });
      }
    }
    
    // Sort index.html to the top
    return files.sort((a, b) => {
      if (a.name.toLowerCase() === 'index.html') return -1;
      if (b.name.toLowerCase() === 'index.html') return 1;
      return 0;
    });
  };

  useEffect(() => {
  const fetchDeployment = async () => {
    if (!id) return;
    try {
      let data: any = null;
      let fetchedId = id;
      
      // 1. Try to fetch by ID directly (Document ID)
      let docRef = doc(db, 'deployments', fetchedId);
      let docSnap = await getDocCached(docRef);
      
      if (docSnap.exists()) {
        data = docSnap.data();
      } else {
        // Try stripping the build suffix if present (e.g., ID_build_841324 -> ID)
        if (fetchedId.includes('_build_')) {
          const baseId = fetchedId.split('_build_')[0];
          docRef = doc(db, 'deployments', baseId);
          docSnap = await getDocCached(docRef);
          if (docSnap.exists()) {
            data = docSnap.data();
          }
        }
      }
      
      // 2. If still not found, try to fetch the latest deployment for this Project ID
      if (!data) {
        const baseProjectId = id.split('_build_')[0];
        const q = query(
          collection(db, 'deployments'),
          where('projectId', '==', baseProjectId),
          orderBy('deployedAt', 'desc'),
          limit(1)
        );
        const querySnap = await getDocsLimited(q);
        if (!querySnap.empty) {
          data = querySnap.docs[0].data();
        }
      }

      // 3. Static Demo Fallbacks for Gallery items
      if (!data) {
        const demoDeployments: Record<string, any> = {
          'saas-starter': {
            title: 'SaaS Alpha Engine',
            description: 'A complete multi-tenant SaaS architecture synthesized in 14 minutes.',
            status: 'Production',
            projectId: 'demo-saas',
            deployedAt: { seconds: Date.now() / 1000 - 86400 },
            content: `[FILE: Architecture]
# SaaS Alpha Engine Architecture

Built for high-velocity multi-tenant scaling.

## Technology Stack
- **Frontend**: React 18, Tailwind CSS, Framer Motion
- **Backend**: Firebase Auth, Firestore, Cloud Functions
- **Deployment**: Yacht Ship Engine (Global Edge)

## Key Primitives
- [X] Multi-tenancy Isolation
- [X] Subscription Kinetics
- [X] Real-time Collaborative Session Management

[FILE: index.html]
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>SaaS Alpha Engine Demo</title>
    <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-zinc-950 text-zinc-100 flex items-center justify-center min-h-screen">
    <div class="text-center space-y-6 max-w-md p-12 border border-zinc-800 rounded-[48px] bg-zinc-900/50 backdrop-blur-xl">
        <div class="w-16 h-16 bg-blue-600 rounded-3xl mx-auto flex items-center justify-center shadow-2xl shadow-blue-500/20">
            <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-zap"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
        </div>
        <h1 class="text-3xl font-mono uppercase tracking-tighter">SaaS Alpha Engine</h1>
        <p class="text-zinc-500 text-sm font-light leading-relaxed">This is a high-fidelity architectural synthesis of a multi-tenant SaaS platform. The core state machine and relational schemas have been synthesized successfully.</p>
        <div class="pt-6">
            <button class="px-8 py-3 bg-blue-600 text-white rounded-2xl text-[10px] font-mono uppercase tracking-widest font-bold">Interactive Demo Restricted</button>
        </div>
    </div>
</body>
</html>`
          },
          'ecomm-stack': {
            title: 'headless_commerce',
            description: 'Next-gen commerce synthesis with automated inventory kinetics.',
            status: 'Live',
            projectId: 'demo-ecomm',
            deployedAt: { seconds: Date.now() / 1000 - 172800 },
            content: `[FILE: Architecture]
# headless_commerce Architecture

Automated inventory kinetics and high-conversion synthesis.

## Core Features
1. Dynamic Catalog Synthesis
2. Kinetic Stock Management
3. Secure Payment Orchestration

[FILE: index.html]
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Headless Commerce Demo</title>
    <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-zinc-950 text-zinc-100 flex items-center justify-center min-h-screen">
    <div class="text-center space-y-6 max-w-md p-12 border border-zinc-800 rounded-[48px] bg-zinc-900/50 backdrop-blur-xl">
        <div class="w-16 h-16 bg-emerald-600 rounded-3xl mx-auto flex items-center justify-center shadow-2xl shadow-emerald-500/20">
            <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-shopping-cart"><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/></svg>
        </div>
        <h1 class="text-3xl font-mono uppercase tracking-tighter">headless_commerce</h1>
        <p class="text-zinc-500 text-sm font-light leading-relaxed">Next-generation commerce synthesis. Optimized for performance and intent resonance.</p>
        <div class="pt-6">
            <button class="px-8 py-3 bg-emerald-600 text-white rounded-2xl text-[10px] font-mono uppercase tracking-widest font-bold">Catalog Exploration Restricted</button>
        </div>
    </div>
</body>
</html>`
          },
          'ai-dashboard': {
            title: 'Neural Monitor V2',
            description: 'Real-time inference tracking with acoustics-ready visualizers.',
            status: 'Online',
            projectId: 'demo-ai',
            deployedAt: { seconds: Date.now() / 1000 - 259200 },
            content: `[FILE: Architecture]
# Neural Monitor V2

Real-time telemetry for distributed inference engines.

## Visualization Layers
- Pulse Density Mapping
- Acoustic Resonance Monitoring
- Throughput Kinetics

[FILE: index.html]
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Neural Monitor Demo</title>
    <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-zinc-950 text-zinc-100 flex items-center justify-center min-h-screen">
    <div class="text-center space-y-6 max-w-md p-12 border border-zinc-800 rounded-[48px] bg-zinc-900/50 backdrop-blur-xl">
        <div class="w-16 h-16 bg-purple-600 rounded-3xl mx-auto flex items-center justify-center shadow-2xl shadow-purple-500/20">
            <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-activity"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>
        </div>
        <h1 class="text-3xl font-mono uppercase tracking-tighter">Neural Monitor V2</h1>
        <p class="text-zinc-500 text-sm font-light leading-relaxed">High-fidelity telemetry for AI systems. Designed for minimal latency and maximum resonance.</p>
        <div class="pt-6">
            <button class="px-8 py-3 bg-purple-600 text-white rounded-2xl text-[10px] font-mono uppercase tracking-widest font-bold">Live Stream Restricted</button>
        </div>
    </div>
</body>
</html>`
          }
        };

        if (demoDeployments[fetchedId]) {
          data = demoDeployments[fetchedId];
        } else {
          // Additional fallbacks for other gallery items
          const extraDemos: Record<string, any> = {
            'social-graph': {
              title: 'Nexus Protocol',
              description: 'Autonomous social graph with identity synthesis layers.',
              status: 'Active',
              projectId: 'demo-social',
              deployedAt: { seconds: Date.now() / 1000 - 345600 },
              content: `[FILE: index.html]
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Nexus Protocol Demo</title>
    <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-zinc-950 text-zinc-100 flex items-center justify-center min-h-screen">
    <div class="text-center space-y-6 max-w-md p-12 border border-zinc-800 rounded-[48px] bg-zinc-900/50 backdrop-blur-xl">
        <div class="w-16 h-16 bg-blue-400 rounded-3xl mx-auto flex items-center justify-center shadow-2xl shadow-blue-400/20">
            <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
        </div>
        <h1 class="text-3xl font-mono uppercase tracking-tighter">Nexus Protocol</h1>
        <p class="text-zinc-500 text-sm font-light leading-relaxed">Identity synthesis and social graph kinetics. This build optimizes for relational integrity and low-latency state synchronization.</p>
        <div class="pt-6">
            <button class="px-8 py-3 bg-blue-400 text-zinc-950 rounded-2xl text-[10px] font-mono uppercase tracking-widest font-bold">Protocol Access Restricted</button>
        </div>
    </div>
</body>
</html>`
            },
            'fin-bridge': {
              title: 'Liquid Ledger',
              description: 'High-frequency transaction synthesis and audit logic.',
              status: 'Live',
              projectId: 'demo-fin',
              deployedAt: { seconds: Date.now() / 1000 - 432000 },
              content: `[FILE: index.html]
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Liquid Ledger Demo</title>
    <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-zinc-950 text-zinc-100 flex items-center justify-center min-h-screen">
    <div class="text-center space-y-6 max-w-md p-12 border border-zinc-800 rounded-[48px] bg-zinc-900/50 backdrop-blur-xl">
        <div class="w-16 h-16 bg-amber-500 rounded-3xl mx-auto flex items-center justify-center shadow-2xl shadow-amber-500/20">
            <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/></svg>
        </div>
        <h1 class="text-3xl font-mono uppercase tracking-tighter">Liquid Ledger</h1>
        <p class="text-zinc-500 text-sm font-light leading-relaxed">High-frequency financial synthesis. Real-time audit trails and transaction kinetics built on immutable Yacht primitives.</p>
        <div class="pt-6">
            <button class="px-8 py-3 bg-amber-500 text-zinc-950 rounded-2xl text-[10px] font-mono uppercase tracking-widest font-bold">Ledger Sync Restricted</button>
        </div>
    </div>
</body>
</html>`
            },
            'asset-forge': {
              title: 'Genesis Builder',
              description: 'The foundation for multi-modal asset synthesis and deployment.',
              status: 'Ready',
              projectId: 'demo-assets',
              deployedAt: { seconds: Date.now() / 1000 - 518400 },
              content: `[FILE: index.html]
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Genesis Builder Demo</title>
    <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-zinc-950 text-zinc-100 flex items-center justify-center min-h-screen">
    <div class="text-center space-y-6 max-w-md p-12 border border-zinc-800 rounded-[48px] bg-zinc-900/50 backdrop-blur-xl">
        <div class="w-16 h-16 bg-rose-600 rounded-3xl mx-auto flex items-center justify-center shadow-2xl shadow-rose-500/20">
            <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 21 1.9-1.9"/><path d="m3.1 7.1 1.9 1.9"/><path d="m15 21 1.9-1.9"/><path d="M21 3.1l-1.9 1.9"/><path d="M5 19h14V5H5v14Z"/><path d="M5 11h14"/><path d="M11 5v14"/></svg>
        </div>
        <h1 class="text-3xl font-mono uppercase tracking-tighter">Genesis Builder</h1>
        <p class="text-zinc-500 text-sm font-light leading-relaxed">Multi-modal asset synthesis engine. Generate and deploy core primitives with automated architectural mapping.</p>
        <div class="pt-6">
            <button class="px-8 py-3 bg-rose-600 text-white rounded-2xl text-[10px] font-mono uppercase tracking-widest font-bold">Forge Access Restricted</button>
        </div>
    </div>
</body>
</html>`
            }
          };
          
          if (extraDemos[fetchedId]) {
            data = extraDemos[fetchedId];
          }
        }
      }

      if (data) {
        setDeployment(data);
        const parsed = parseFiles(data.content);
        setFiles(parsed);
        
        // Track page load using the unified trackEcho helper
        trackEcho('page_load', { url: window.location.href });
      }
    } catch (error: any) {
      console.error('Error fetching deployment:', error);
      if (error?.message?.includes('resource-exhausted') || error?.message?.includes('quota-exceeded')) {
        setDeployment({ 
          title: "System Capacity Reached", 
          isQuotaError: true,
          description: "This application's database quota has been exceeded for today. Please check back after midnight UTC."
        });
      }
    } finally {
      setLoading(false);
    }
  };
    fetchDeployment();
  }, [id]);

  const handleCopy = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    toast.success("Link copied to clipboard");
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const file = files[activeFileIndex];
    if (!file) return;
    
    const blob = new Blob([file.content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    trackEcho('asset_download', { file: file.name });
    toast.success(`Downloading ${file.name}`);
  };

  const isHtml = (filename: string, content: string = '') => {
    if (filename.toLowerCase().endsWith('.html')) return true;
    if (content.trim().toLowerCase().startsWith('<!doctype html>') || content.trim().toLowerCase().startsWith('<html')) return true;
    return false;
  };

  const assembleHtml = (mainFile: ParsedFile, allFiles: ParsedFile[]) => {
    if (!isHtml(mainFile.name, mainFile.content)) return mainFile.content;

    let assembed = mainFile.content;

    // Remove existing meta tags that might conflict with our frame
    assembed = assembed.replace(/<title>.*?<\/title>/gi, '');
    
    // Inline CSS
    allFiles.forEach(file => {
      if (file.name.toLowerCase().endsWith('.css')) {
        // Handle variations: src="file.css", src="./file.css", src="/file.css"
        const escapedName = file.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const linkTag = new RegExp(`<link[^>]*href=["'](?:\\./|/)?${escapedName}["'][^>]*>`, 'gi');
        if (linkTag.test(assembed)) {
          assembed = assembed.replace(linkTag, `<style data-filename="${file.name}">${file.content}</style>`);
        } else if (assembed.includes('</head>')) {
          assembed = assembed.replace('</head>', `<style data-filename="${file.name}">${file.content}</style></head>`);
        } else {
          assembed = `<style data-filename="${file.name}">${file.content}</style>` + assembed;
        }
      }
    });

    // Inline JS
    allFiles.forEach(file => {
      if (file.name.toLowerCase().endsWith('.js')) {
        const escapedName = file.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        // Match <script src="..."></script> or self-closing <script src="..." />
        const scriptTag = new RegExp(`<script[^>]*src=["'](?:\\./|/)?${escapedName}["'][^>]*>\\s*</script>|<script[^>]*src=["'](?:\\./|/)?${escapedName}["'][^>]*/>`, 'gi');
        
        if (scriptTag.test(assembed)) {
          assembed = assembed.replace(scriptTag, `<script data-filename="${file.name}">${file.content}</script>`);
        } else if (assembed.includes('</body>')) {
          assembed = assembed.replace('</body>', `<script data-filename="${file.name}">${file.content}</script></body>`);
        } else {
          assembed = assembed + `<script data-filename="${file.name}">${file.content}</script>`;
        }
      }
    });

    // Add a base tag to handle any remaining relative assets if possible, though inlining is preferred
    if (assembed.includes('<head>') && !assembed.includes('<base')) {
      assembed = assembed.replace('<head>', '<head><base href="/">');
    }

    return assembed;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <motion.div 
          animate={{ rotate: 360 }}
          transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
          className="w-8 h-8 border-2 border-zinc-800 border-t-zinc-100 rounded-full"
        />
      </div>
    );
  }

  if (!deployment) {
    return (
      <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center p-6 text-center">
        <Globe size={48} className="text-zinc-900 mb-6" />
        <h1 className="text-xl font-mono uppercase tracking-widest text-zinc-100 mb-2">404: Not Found</h1>
        <p className="text-sm text-zinc-500 max-w-xs">This deployment does not exist or has been removed.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 selection:bg-zinc-100 selection:text-zinc-950">
      <Toaster position="top-right" theme="dark" />
      
      {/* Public Header */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-zinc-950/80 backdrop-blur-md border-b border-zinc-900">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-zinc-900 rounded-lg flex items-center justify-center">
                <Zap size={16} className="text-zinc-100" />
              </div>
              <span className="text-xs font-mono uppercase tracking-widest font-bold hidden md:block">Yacht Labs / Public</span>
            </div>

            <div className="h-6 w-px bg-zinc-900 hidden md:block" />

            <div className="flex items-center gap-2 bg-zinc-900/50 p-1 rounded-xl border border-zinc-800">
              <button
                onClick={() => setViewMode('code')}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-[10px] font-mono uppercase tracking-widest transition-all ${
                  viewMode === 'code' ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                <Code size={12} /> Code
              </button>
              <button
                onClick={() => setViewMode('preview')}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-[10px] font-mono uppercase tracking-widest transition-all ${
                  viewMode === 'preview' ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                <Eye size={12} /> Preview
              </button>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            {viewMode === 'preview' && (
              <div className="flex items-center gap-2">
                <div className="relative">
                  <button 
                    onClick={() => setShowDeviceMenu(!showDeviceMenu)}
                    className="flex items-center gap-2 px-3 py-2 bg-zinc-900 border border-zinc-800 text-zinc-100 rounded-xl text-[10px] font-mono uppercase tracking-widest hover:bg-zinc-800 transition-all"
                  >
                    <selectedDevice.icon size={12} />
                    <span className="hidden sm:inline">{selectedDevice.name}</span>
                  </button>

                  <AnimatePresence>
                    {showDeviceMenu && (
                      <motion.div 
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        className="absolute top-full mt-2 right-0 w-64 bg-zinc-900 border border-zinc-800 rounded-2xl p-2 shadow-2xl z-50 max-h-[400px] overflow-y-auto"
                      >
                        {['Mobile', 'Tablet', 'Desktop'].map(category => (
                          <div key={category} className="mb-2 last:mb-0">
                            <div className="px-3 py-1 text-[8px] font-mono uppercase text-zinc-600 tracking-[0.2em]">{category}</div>
                            {DEVICE_PRESETS.filter(d => d.category === category).map(device => (
                              <button
                                key={device.id}
                                onClick={() => {
                                  setSelectedDevice(device);
                                  setShowDeviceMenu(false);
                                }}
                                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-[10px] font-mono uppercase tracking-widest transition-all ${
                                  selectedDevice.id === device.id ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-500 hover:bg-zinc-800 hover:text-zinc-300'
                                }`}
                              >
                                <div className="flex items-center gap-2">
                                  <device.icon size={12} />
                                  {device.name}
                                </div>
                                <span className="text-[8px] opacity-50">{device.width}×{device.height}</span>
                              </button>
                            ))}
                          </div>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <button 
                  onClick={() => setIsFullscreen(true)}
                  className="p-2 bg-zinc-900 border border-zinc-800 text-zinc-500 hover:text-zinc-100 rounded-xl transition-all"
                  title="Presentation Mode"
                >
                  <Maximize2 size={14} />
                </button>
              </div>
            )}
            <button
              onClick={handleDownload}
              className="hidden sm:flex items-center gap-2 px-3 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-100 rounded-xl text-[10px] font-mono uppercase tracking-widest transition-all"
            >
              <Download size={12} /> Download
            </button>
            <button 
              onClick={handleCopy}
              className="flex items-center gap-2 px-4 py-2 bg-zinc-100 text-zinc-950 rounded-xl text-[10px] font-mono uppercase tracking-widest font-bold hover:bg-zinc-300 transition-all"
            >
              {copied ? <Check size={14} /> : <Share2 size={14} />}
              <span className="hidden sm:inline">{copied ? 'Copied' : 'Share'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="pt-32 pb-24 px-6">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-[240px_1fr_280px] gap-12">
          {/* Sidebar */}
          <aside className="space-y-8">
            <motion.div 
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              className="space-y-4"
            >
              <div className="flex items-center gap-3 text-zinc-500">
                <Globe size={14} />
                <span className="text-[10px] font-mono uppercase tracking-widest">Live on Global Edge</span>
              </div>
              <h1 className="text-2xl font-sans font-bold tracking-tight leading-tight">
                {deployment.title || 'Untitled Architecture'}
              </h1>
              <div className="flex flex-col gap-2 pt-4 border-t border-zinc-900">
                <div className="flex flex-col">
                  <span className="text-[9px] font-mono uppercase text-zinc-500 tracking-widest">Status</span>
                  <span className={`text-xs ${deployment.isQuotaError ? 'text-red-400' : 'text-zinc-300'}`}>
                    {deployment.isQuotaError ? 'Quota Exhausted' : (deployment.status || 'Live')}
                  </span>
                </div>
                {deployment.deployedAt && (
                  <div className="flex flex-col">
                    <span className="text-[9px] font-mono uppercase text-zinc-500 tracking-widest">Deployed At</span>
                    <span className="text-xs text-zinc-300">
                      {deployment.deployedAt?.seconds 
                        ? new Date(deployment.deployedAt.seconds * 1000).toLocaleString() 
                        : 'Recent'}
                    </span>
                  </div>
                )}
              </div>
            </motion.div>

            <nav className="space-y-2">
              <h3 className="text-[10px] font-mono uppercase tracking-widest text-zinc-600 mb-4">Project Assets</h3>
              {files.map((file, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    setActiveFileIndex(idx);
                    trackEcho('asset_view', { file: file.name });
                  }}
                  className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all group ${
                    activeFileIndex === idx 
                      ? 'bg-zinc-100 text-zinc-950' 
                      : 'bg-zinc-900/30 text-zinc-500 hover:bg-zinc-900/50 hover:text-zinc-300'
                  }`}
                >
                  <FileText size={14} />
                  <span className="text-[10px] font-mono uppercase tracking-widest truncate">{file.name}</span>
                  {activeFileIndex === idx && <ChevronRight size={12} className="ml-auto" />}
                </button>
              ))}
            </nav>
          </aside>

          {/* Content Area */}
          <div className="space-y-8 lg:col-span-2">
            <motion.div 
              key={`${activeFileIndex}-${viewMode}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`synthesis-output max-w-none bg-zinc-900/30 border border-zinc-900 rounded-[32px] overflow-hidden font-sans text-sm leading-relaxed min-h-[600px] transition-all duration-300 ${
                viewMode === 'code' ? 'p-8 md:p-12' : ''
              }`}
            >
              {viewMode === 'code' ? (
                <pre className="text-zinc-300 font-mono whitespace-pre-wrap text-xs leading-relaxed">
                  {files[activeFileIndex]?.content || ''}
                </pre>
              ) : (
                <div className="relative w-full h-full min-h-[600px] flex items-center justify-center bg-zinc-900/20 overflow-auto p-4 md:p-8">
                  <div 
                    style={{ 
                      width: selectedDevice.width === '100%' ? '100%' : `${selectedDevice.width}px`,
                      maxWidth: '100%',
                      height: selectedDevice.height === '100%' ? 'auto' : `${selectedDevice.height}px`,
                      minHeight: selectedDevice.height === '100%' ? '600px' : 'auto'
                    }}
                    className="bg-white shadow-2xl transition-all duration-300 overflow-hidden rounded-2xl shrink-0"
                  >
                    {deployment.isQuotaError ? (
                      <div className="w-full h-full bg-zinc-950 flex flex-col items-center justify-center p-12 text-center space-y-4">
                        <ShieldAlert size={48} className="text-red-900 mb-4" />
                        <h2 className="text-xl font-mono uppercase tracking-widest text-zinc-100 italic">Quota Exhausted</h2>
                        <p className="text-zinc-500 text-xs max-w-sm leading-relaxed">
                          {deployment.description}
                        </p>
                        <div className="pt-8 flex flex-col gap-4 items-center">
                          <p className="text-[10px] font-mono text-zinc-600 uppercase">Updates available at 00:00 UTC</p>
                          <Link 
                            to="/"
                            className="px-6 py-2 bg-zinc-100 text-zinc-950 text-[10px] font-mono uppercase font-bold rounded-xl"
                          >
                            Return to Port
                          </Link>
                        </div>
                      </div>
                    ) : isHtml(files[activeFileIndex]?.name || '', files[activeFileIndex]?.content || '') ? (
                      <div className="relative w-full h-full">
                        <iframe
                          srcDoc={assembleHtml(files[activeFileIndex], files)}
                          className="w-full h-full bg-white border-none"
                          title="Prototype Preview"
                          sandbox="allow-scripts allow-forms allow-popups allow-modals allow-pointer-lock allow-same-origin"
                          onLoad={(e) => {
                            const iframe = e.target as HTMLIFrameElement;
                            iframe.contentWindow?.focus();
                          }}
                        />
                        {deployment.ownerPlan !== 'pro' && (
                          <div className="absolute bottom-4 right-4 z-50">
                            <a 
                              href={window.location.origin} 
                              target="_blank" 
                              rel="noreferrer"
                              className="flex items-center gap-2 px-3 py-2 bg-white/90 backdrop-blur-sm border border-zinc-200 rounded-lg shadow-sm hover:bg-white transition-all group"
                            >
                              <YachtLogo className="w-4 h-4 text-[#0074D9]" />
                              <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-900 font-bold">Built with Yacht Labs</span>
                            </a>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="p-8 md:p-12 bg-zinc-950 min-h-full prose prose-invert prose-zinc max-w-none">
                        <Markdown remarkPlugins={[remarkGfm]}>
                          {files[activeFileIndex]?.content || ''}
                        </Markdown>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </motion.div>

            <AnimatePresence>
              {isFullscreen && (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 z-[100] bg-zinc-950 flex flex-col"
                >
                  <div className="p-4 border-b border-zinc-900 flex items-center justify-between bg-zinc-950/80 backdrop-blur-md">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-zinc-900 rounded-lg flex items-center justify-center">
                        <Zap size={16} className="text-zinc-100" />
                      </div>
                      <span className="text-xs font-mono uppercase tracking-widest font-bold">Presenting: {deployment.title}</span>
                    </div>
                    <button 
                      onClick={() => setIsFullscreen(false)}
                      className="p-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-500 hover:text-zinc-100 rounded-xl transition-all"
                    >
                      <CloseIcon size={20} />
                    </button>
                  </div>
                  <div className="flex-1 bg-white">
                    {isHtml(files[activeFileIndex]?.name || '', files[activeFileIndex]?.content || '') ? (
                      <iframe
                        srcDoc={assembleHtml(files[activeFileIndex], files)}
                        className="w-full h-full border-none"
                        title="Prototype Presentation"
                        sandbox="allow-scripts allow-forms allow-popups allow-modals allow-pointer-lock allow-same-origin"
                        onLoad={(e) => {
                          const iframe = e.target as HTMLIFrameElement;
                          iframe.contentWindow?.focus();
                        }}
                      />
                    ) : (
                      <div className="w-full h-full bg-zinc-950 overflow-auto p-12 md:p-24 prose prose-invert prose-zinc max-w-none">
                        <Markdown remarkPlugins={[remarkGfm]}>
                          {files[activeFileIndex]?.content || ''}
                        </Markdown>
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Comments Section */}
            <section className="space-y-8 pt-12 border-t border-zinc-900">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <MessageSquare size={20} className="text-zinc-500" />
                  <h2 className="text-xl font-sans font-bold tracking-tight">Conversation</h2>
                </div>
                <span className="text-[10px] font-mono uppercase text-zinc-500 tracking-widest">{comments.length} Comments</span>
              </div>

              {user ? (
                <form onSubmit={handleCommentSubmit} className="relative">
                  <textarea 
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    placeholder="Add to the conversation..."
                    className="w-full bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6 text-sm text-zinc-300 focus:outline-none focus:border-zinc-700 resize-none min-h-[120px] transition-all"
                  />
                  <button 
                    type="submit"
                    disabled={!newComment.trim() || isSubmittingComment}
                    className="absolute bottom-4 right-4 flex items-center gap-2 px-6 py-2 bg-zinc-100 text-zinc-950 rounded-xl text-[10px] font-mono uppercase tracking-widest font-bold hover:bg-zinc-300 transition-all disabled:opacity-50"
                  >
                    {isSubmittingComment ? 'Posting...' : 'Post Comment'}
                    <Send size={14} />
                  </button>
                </form>
              ) : (
                <div className="p-8 bg-zinc-900/30 border border-dashed border-zinc-800 rounded-2xl text-center space-y-6">
                  <User size={24} className="text-zinc-700 mx-auto" />
                  <div className="space-y-2">
                    <p className="text-sm text-zinc-300 font-bold uppercase tracking-widest">Authentication Required</p>
                    <p className="text-xs text-zinc-500">Sign in to join the conversation and share your feedback with the builder.</p>
                  </div>
                  <button 
                    onClick={() => {
                      const provider = new GoogleAuthProvider();
                      signInWithPopup(auth, provider).catch(err => toast.error("Sign in failed"));
                    }}
                    className="flex items-center gap-3 px-8 py-3 bg-white text-black rounded-xl text-[10px] font-mono uppercase tracking-widest font-bold hover:bg-zinc-200 transition-all mx-auto shadow-xl"
                  >
                    <div className="w-4 h-4 rounded-full bg-zinc-100 flex items-center justify-center">
                      <Zap size={10} className="text-black" fill="currentColor" />
                    </div>
                    Sign In with Google
                  </button>
                </div>
              )}

              <div className="space-y-6">
                <AnimatePresence mode="popLayout">
                  {comments.map((comment) => (
                    <motion.div 
                      key={comment.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      className="p-6 bg-zinc-900/20 border border-zinc-900 rounded-2xl space-y-4"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          {comment.userPhoto ? (
                            <img src={comment.userPhoto} alt={comment.userName} className="w-8 h-8 rounded-full border border-zinc-800" referrerPolicy="no-referrer" />
                          ) : (
                            <div className="w-8 h-8 bg-zinc-800 rounded-full flex items-center justify-center">
                              <User size={14} className="text-zinc-500" />
                            </div>
                          )}
                          <div>
                            <p className="text-xs font-medium text-zinc-100">{comment.userName}</p>
                            <p className="text-[9px] font-mono uppercase text-zinc-600">
                              {comment.createdAt?.seconds ? new Date(comment.createdAt.seconds * 1000).toLocaleString() : 'Just now'}
                            </p>
                          </div>
                        </div>
                      </div>
                      <p className="text-sm text-zinc-400 leading-relaxed">{comment.text}</p>
                    </motion.div>
                  ))}
                </AnimatePresence>
                
                {comments.length === 0 && (
                  <div className="text-center py-12">
                    <p className="text-[10px] font-mono uppercase text-zinc-700 tracking-widest italic">No comments yet. Be the first to speak.</p>
                  </div>
                )}
              </div>
            </section>

            {/* Footer */}
            <footer className="pt-12 border-t border-zinc-900 text-center space-y-4">
              <p className="text-[10px] font-mono uppercase tracking-widest text-zinc-600">
                Generated & Deployed via Yacht Labs Assembler
              </p>
              <div className="flex items-center justify-center gap-4">
                <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                <span className="text-[9px] font-mono text-zinc-500 uppercase tracking-widest">System Status: Operational</span>
              </div>
            </footer>
          </div>
        </div>
      </main>
    </div>
  );
}
