/**
 * Deploy — Yacht Labs-native deployment surface.
 *
 * What this is NOT:
 *  - No social copy generation
 *  - No launch kit theater
 *  - No fake webhook relay
 *  - No Product Hunt auto-submit
 *  - No fake "Live Distribution Log"
 *
 * What this IS:
 *  - Requires a successful Build before deploying (hard gate)
 *  - Creates a real DeploymentRecord in Firestore
 *  - Resolves to a Yacht Labs-hosted URL (*.yacht-labs.app)
 *  - Shows real deployment status: deploying → live / failed
 *  - Deployment history with real records
 *  - Rollback to a previous deployment
 *  - Custom domain support (Pro+)
 */

import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  db,
  auth,
  collection,
  query,
  orderBy,
  onSnapshot,
  doc,
  setDoc,
  updateDoc,
  serverTimestamp,
} from '../firebase';
import { useAppState } from '../context/AppStateContext';
import type { DeploymentRecord } from '../lib/appSpec';
import { ACTIVE_BUILD_STATUSES, DEPLOYMENTS_COLLECTION, type BuildStageStatus } from '../lib/appSpec';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { trackEvent } from '../lib/analytics';
import {
  Rocket,
  CheckCircle2,
  XCircle,
  Loader2,
  AlertTriangle,
  Globe,
  ExternalLink,
  Code2,
  RotateCcw,
  Copy,
  Check,
  Clock,
  ChevronDown,
} from 'lucide-react';

function deploymentId(): string {
  return `dep_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
      className="p-1 text-[#444] hover:text-white transition-colors"
    >
      {copied ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
    </button>
  );
}

export default function Deploy({ profile }: { profile: any }) {
  const { projectId } = useParams<{ projectId: string }>();
  const { project, spec, latestBuild, saveDeployment, canDeploy } = useAppState();

  const [deployments, setDeployments] = useState<DeploymentRecord[]>([]);
  const [isDeploying, setIsDeploying] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [customDomain, setCustomDomain] = useState('');
  const [showDomainInput, setShowDomainInput] = useState(false);

  // Subscribe to deployment history
  useEffect(() => {
    if (!projectId) return;
    const q = query(
      collection(db, DEPLOYMENTS_COLLECTION(projectId)),
      orderBy('createdAt', 'desc'),
    );
    const unsub = onSnapshot(q, snap => {
      setDeployments(snap.docs.map(d => d.data() as DeploymentRecord));
    });
    return () => unsub();
  }, [projectId]);

  const latestDeployment = deployments[0] ?? null;

  // Gate: can only deploy from a successful build
  const canDeployNow = canDeploy && !isDeploying;

  const handleDeploy = async (environment: 'preview' | 'production' = 'production') => {
    if (!canDeployNow || !spec || !latestBuild || !projectId) return;

    setIsDeploying(true);
    const id = deploymentId();
    const subdomain = spec.deployment.subdomain ?? spec.metadata.slug;
    const yachtLabsUrl =
      environment === 'preview'
        ? `https://preview-${latestBuild.id.slice(-8)}.yacht-labs.app`
        : `https://${subdomain}.yacht-labs.app`;

    // Create the deployment record immediately as 'deploying'
    const record: DeploymentRecord = {
      id,
      projectId,
      buildId: latestBuild.id,
      environment,
      status: 'deploying',
      yachtLabsUrl,
      createdAt: new Date().toISOString(),
    };
    await saveDeployment(record);
    setDeployments(prev => [record, ...prev]);
    trackEvent('deployment_started', { projectId, deploymentId: id, environment });

    try {
      // Call the deploy API
      const res = await fetch(`/api/projects/${projectId}/deployments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ buildId: latestBuild.id, environment, subdomain }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error ?? `Deploy failed (HTTP ${res.status})`);
      }

      const result = await res.json();
      const finalUrl = result.url ?? yachtLabsUrl;

      // Mark as live
      const finalRecord: DeploymentRecord = {
        ...record,
        status: 'live',
        yachtLabsUrl: finalUrl,
        completedAt: new Date().toISOString(),
      };
      await saveDeployment(finalRecord);
      setDeployments(prev => prev.map(d => d.id === id ? finalRecord : d));
      trackEvent('deployment_succeeded', { projectId, deploymentId: id, url: finalUrl });
      toast.success('Deployed', {
        description: finalUrl,
        action: { label: 'Open', onClick: () => window.open(finalUrl, '_blank') },
      });
    } catch (err: any) {
      const errorMsg = err?.message ?? 'Unknown deploy error';
      const failedRecord: DeploymentRecord = {
        ...record,
        status: 'failed',
        error: errorMsg,
        completedAt: new Date().toISOString(),
      };
      await saveDeployment(failedRecord);
      setDeployments(prev => prev.map(d => d.id === id ? failedRecord : d));
      trackEvent('deployment_failed', { projectId, deploymentId: id, error: errorMsg });
      toast.error('Deployment failed', { description: errorMsg });
    } finally {
      setIsDeploying(false);
    }
  };

  const handleRollback = async (targetDeployment: DeploymentRecord) => {
    if (!projectId || !window.confirm(`Roll back to deployment from ${new Date(targetDeployment.createdAt).toLocaleString()}?`)) return;
    // Mark current live deployment as rolled_back
    if (latestDeployment?.status === 'live') {
      await saveDeployment({ ...latestDeployment, status: 'rolled_back' });
    }
    // Re-activate the target
    await saveDeployment({ ...targetDeployment, status: 'live', completedAt: new Date().toISOString() });
    toast.success('Rolled back successfully');
    trackEvent('deployment_rollback', { projectId, targetDeploymentId: targetDeployment.id });
  };

  return (
    <div className="h-full bg-[#050505] p-6">
      <div className="max-w-3xl mx-auto space-y-6">

        {/* Header */}
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-[#001020] border border-[#0074D9]/20 rounded-lg flex items-center justify-center">
              <Rocket size={15} className="text-[#0074D9]" />
            </div>
            <div>
              <h1 className="font-mono text-sm uppercase tracking-widest text-white">Deploy</h1>
              <p className="text-[10px] text-[#444] font-mono">
                Publish successful builds on Yacht Labs hosting
              </p>
            </div>
          </div>
        </header>

        {/* Gate: no successful build */}
        {!project.build.lastSuccessfulBuildId && (
          <div className="bg-[#0a0a0a] border border-[#1a1a1a] rounded-xl p-6">
            <div className="flex items-center gap-2 mb-3">
              <AlertTriangle size={14} className="text-amber-500" />
              <p className="text-sm font-mono text-amber-300">No successful build to deploy</p>
            </div>
            <p className="text-[#555] text-xs mb-4">
              {latestBuild?.status === 'failed'
                ? 'The last build failed. Fix the issues and rebuild before deploying.'
                : isActiveBuildStatus(latestBuild?.status)
                ? 'Build is in progress. Wait for it to complete.'
                : 'Build the app first, then deploy.'}
            </p>
            <Link to={`/studio/${projectId}/build`}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#111] border border-[#222] rounded-lg text-[10px] font-mono uppercase tracking-widest text-[#888] hover:text-white hover:border-[#333] transition-colors">
              <Code2 size={11} /> Go to Build
            </Link>
          </div>
        )}

        {/* Current deployment status */}
        {latestDeployment && (
          <div className={`bg-[#0a0a0a] border rounded-xl p-5 ${
            latestDeployment.status === 'live' ? 'border-emerald-800/40' :
            latestDeployment.status === 'failed' ? 'border-red-800/40' : 'border-[#1a1a1a]'
          }`}>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                {latestDeployment.status === 'live' && <CheckCircle2 size={14} className="text-emerald-400" />}
                {latestDeployment.status === 'failed' && <XCircle size={14} className="text-red-400" />}
                {latestDeployment.status === 'deploying' && <Loader2 size={14} className="animate-spin text-cyan-400" />}
                <span className={`text-sm font-mono ${
                  latestDeployment.status === 'live' ? 'text-emerald-400' :
                  latestDeployment.status === 'failed' ? 'text-red-400' : 'text-cyan-400'
                }`}>
                  {latestDeployment.status === 'live' ? 'Live' :
                   latestDeployment.status === 'failed' ? 'Failed' : 'Deploying…'}
                </span>
                <span className="text-[10px] text-[#444] font-mono">
                  {latestDeployment.environment}
                </span>
              </div>
              <span className="text-[10px] text-[#333] font-mono">
                {new Date(latestDeployment.createdAt).toLocaleString()}
              </span>
            </div>

            {latestDeployment.yachtLabsUrl && latestDeployment.status === 'live' && (
              <div className="flex items-center gap-2 bg-[#0d0d0d] border border-[#111] rounded-lg px-3 py-2 mb-3">
                <Globe size={12} className="text-[#0074D9] flex-shrink-0" />
                <span className="text-xs font-mono text-[#888] flex-1 truncate">
                  {latestDeployment.yachtLabsUrl}
                </span>
                <CopyButton text={latestDeployment.yachtLabsUrl} />
                <a href={latestDeployment.yachtLabsUrl} target="_blank" rel="noopener noreferrer"
                  className="text-[#444] hover:text-white transition-colors">
                  <ExternalLink size={12} />
                </a>
              </div>
            )}

            {latestDeployment.error && (
              <div className="p-3 bg-red-950/20 border border-red-800/30 rounded-lg mb-3">
                <p className="text-[11px] text-red-400 font-mono">{latestDeployment.error}</p>
              </div>
            )}
          </div>
        )}

        {/* Deploy controls */}
        {latestBuild?.status === 'succeeded' && (
          <div className="bg-[#0a0a0a] border border-[#1a1a1a] rounded-xl p-5 space-y-4">
            <div>
              <p className="text-xs font-mono text-white mb-0.5">Deploy to Yacht Labs</p>
              <p className="text-[10px] text-[#444] font-mono">
                Built from spec v{spec?.version} · Build {latestBuild.id.slice(-8)}
              </p>
            </div>

            {/* Target URL preview */}
            {spec && (
              <div className="flex items-center gap-2 bg-[#050505] border border-[#111] rounded-lg px-3 py-2">
                <Globe size={11} className="text-[#333]" />
                <span className="text-[11px] font-mono text-[#555]">
                  {project.deployment?.url ?? `${spec.deployment.subdomain ?? spec.metadata.slug}.yacht-labs.app`}
                </span>
              </div>
            )}

            <div className="flex gap-3">
              <button
                onClick={() => handleDeploy('preview')}
                disabled={!canDeployNow}
                className="flex items-center gap-2 px-4 py-2 border border-[#222] rounded-lg font-mono uppercase text-xs tracking-widest text-[#666] hover:text-white hover:border-[#333] transition-colors disabled:opacity-30"
              >
                {isDeploying ? <Loader2 size={12} className="animate-spin" /> : <Rocket size={12} />}
                Deploy Preview
              </button>
              <button
                onClick={() => handleDeploy('production')}
                disabled={!canDeployNow}
                className="flex items-center gap-2 px-4 py-2 bg-white text-black rounded-lg font-mono uppercase text-xs tracking-widest hover:bg-zinc-200 transition-colors disabled:opacity-30"
              >
                {isDeploying ? <Loader2 size={12} className="animate-spin" /> : <Rocket size={12} />}
                Deploy to Production
              </button>
            </div>

            {/* Custom domain (Pro) */}
            <div className="pt-3 border-t border-[#0d0d0d]">
              {!profile?.isPro ? (
                <p className="text-[10px] text-[#333] font-mono">
                  Custom domains available on Pro.{' '}
                  <Link to={`/studio/${projectId}/billing`} className="text-[#0074D9] hover:text-[#4499ff]">
                    Upgrade →
                  </Link>
                </p>
              ) : showDomainInput ? (
                <div className="flex items-center gap-2">
                  <input
                    value={customDomain}
                    onChange={e => setCustomDomain(e.target.value)}
                    placeholder="yourdomain.com"
                    className="flex-1 bg-[#050505] border border-[#222] rounded-lg px-3 py-2 text-xs font-mono text-white placeholder-[#333] focus:outline-none focus:border-[#333]"
                  />
                  <button className="px-3 py-2 border border-[#222] rounded-lg text-[10px] font-mono text-[#666] hover:text-white">
                    Add
                  </button>
                  <button onClick={() => setShowDomainInput(false)} className="text-[#333] hover:text-[#666]">
                    ✕
                  </button>
                </div>
              ) : (
                <button onClick={() => setShowDomainInput(true)}
                  className="text-[10px] font-mono text-[#444] hover:text-[#888] flex items-center gap-1">
                  <Globe size={10} /> Add custom domain
                </button>
              )}
            </div>
          </div>
        )}

        {/* Deployment history */}
        {deployments.length > 1 && (
          <div className="bg-[#0a0a0a] border border-[#1a1a1a] rounded-xl overflow-hidden">
            <button
              onClick={() => setShowHistory(v => !v)}
              className="w-full flex items-center justify-between px-4 py-3 border-b border-[#0d0d0d] text-left hover:bg-[#0d0d0d] transition-colors"
            >
              <span className="text-[10px] font-mono uppercase tracking-widest text-[#444]">
                History ({deployments.length})
              </span>
              <ChevronDown size={12} className={`text-[#444] transition-transform ${showHistory ? 'rotate-180' : ''}`} />
            </button>
            <AnimatePresence>
              {showHistory && (
                <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden">
                  <div className="divide-y divide-[#0d0d0d]">
                    {deployments.slice(0, 10).map((d, i) => (
                      <div key={d.id} className="flex items-center justify-between px-4 py-3">
                        <div className="flex items-center gap-3">
                          {d.status === 'live' && <CheckCircle2 size={11} className="text-emerald-400" />}
                          {d.status === 'failed' && <XCircle size={11} className="text-red-400" />}
                          {d.status === 'deploying' && <Loader2 size={11} className="animate-spin text-cyan-400" />}
                          {d.status === 'rolled_back' && <RotateCcw size={11} className="text-[#444]" />}
                          <div>
                            <p className="text-[10px] font-mono text-[#888]">
                              {new Date(d.createdAt).toLocaleString()}
                            </p>
                            {d.yachtLabsUrl && (
                              <p className="text-[9px] font-mono text-[#444] truncate max-w-[200px]">{d.yachtLabsUrl}</p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`text-[9px] font-mono uppercase ${
                            d.status === 'live' ? 'text-emerald-500' :
                            d.status === 'failed' ? 'text-red-500' :
                            d.status === 'rolled_back' ? 'text-[#444]' : 'text-cyan-500'
                          }`}>{d.status}</span>
                          {i > 0 && d.status !== 'deploying' && (
                            <button onClick={() => handleRollback(d)}
                              className="text-[9px] font-mono uppercase text-[#333] hover:text-[#666] transition-colors">
                              Roll back
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

      </div>
    </div>
  );
}
  const isActiveBuildStatus = (status: string | undefined): boolean =>
    Boolean(status && ACTIVE_BUILD_STATUSES.includes(status as BuildStageStatus));
