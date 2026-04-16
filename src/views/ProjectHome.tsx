/**
 * ProjectHome — per-project dashboard at /studio/:projectId
 *
 * Shows only real backend-derived state:
 * - Project name
 * - Current AppSpec readiness
 * - Latest build status (from real BuildRecord)
 * - Latest deployment status (from real DeploymentRecord)
 * - Actionable CTAs based on actual project status
 *
 * No fake metrics. No invented social activity. No speculative copy.
 */

import React from 'react';
import { useParams, Link } from 'react-router-dom';
import { useAppState } from '../context/AppStateContext';
import {
  Sparkles,
  Layers,
  Code2,
  Rocket,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  Loader2,
  ArrowRight,
  Globe,
  CreditCard,
  ExternalLink,
} from 'lucide-react';
import { ACTIVE_BUILD_STATUSES, type BuildStageStatus, type ProjectStatus } from '../lib/appSpec';

const STATUS_LABEL: Record<ProjectStatus, string> = {
  draft: 'Draft',
  planned: 'Planned',
  editing: 'In progress',
  ready_to_build: 'Ready to build',
  building: 'Building…',
  build_failed: 'Build failed',
  built: 'Built — ready to deploy',
  deploying: 'Deploying…',
  live: 'Live',
};

const STATUS_COLOR: Record<ProjectStatus, string> = {
  draft: 'text-zinc-400',
  planned: 'text-blue-400',
  editing: 'text-amber-400',
  ready_to_build: 'text-emerald-400',
  building: 'text-cyan-400',
  build_failed: 'text-red-400',
  built: 'text-indigo-400',
  deploying: 'text-purple-400',
  live: 'text-green-400',
};

function StatusIcon({ status }: { status: ProjectStatus }) {
  switch (status) {
    case 'live': return <CheckCircle2 size={14} className="text-green-400" />;
    case 'build_failed': return <XCircle size={14} className="text-red-400" />;
    case 'building':
    case 'deploying': return <Loader2 size={14} className="animate-spin text-cyan-400" />;
    case 'ready_to_build':
    case 'built': return <CheckCircle2 size={14} className="text-indigo-400" />;
    default: return <Clock size={14} className="text-zinc-500" />;
  }
}

export default function ProjectHome({ profile }: { profile: any }) {
  const { projectId } = useParams<{ projectId: string }>();
  const { project, spec, latestBuild, latestDeployment, projectStatus, loading } = useAppState();

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen text-zinc-600">
        <Loader2 size={20} className="animate-spin mr-3" />
        <span className="font-mono text-xs uppercase tracking-widest">Loading project…</span>
      </div>
    );
  }

  const base = `/studio/${projectId}`;
  const projectName = spec?.meta.name ?? 'Untitled Project';
  const readiness = spec?.readiness ?? { score: 0, blockers: [] };
  const hasBlockers = readiness && readiness.blockers.length > 0;

  // Primary CTA depends on current status
  const primaryAction = (() => {
    switch (projectStatus) {
      case 'draft':
      case 'planned': return { label: 'Start in Plan', href: `${base}/plan`, icon: Sparkles };
      case 'editing': return { label: 'Continue in Plan', href: `${base}/plan`, icon: Sparkles };
      case 'ready_to_build': return { label: 'Build App', href: `${base}/build`, icon: Code2 };
      case 'building': return { label: 'View Build', href: `${base}/build`, icon: Code2 };
      case 'build_failed': return { label: 'Fix in Plan', href: `${base}/plan`, icon: Sparkles };
      case 'built': return { label: 'Deploy', href: `${base}/deploy`, icon: Rocket };
      case 'deploying': return { label: 'View Deployment', href: `${base}/deploy`, icon: Rocket };
      case 'live': return { label: 'View Live App', href: latestDeployment?.yachtLabsUrl ?? `${base}/deploy`, icon: Globe, external: true };
    }
  })();

  return (
    <div className="p-8 max-w-4xl mx-auto">

      {/* Header */}
      <header className="mb-10">
        <div className="flex items-center gap-3 mb-1">
          <h1 className="text-2xl font-mono uppercase tracking-tighter text-white">
            {projectName}
          </h1>
          <div className={`flex items-center gap-1.5 text-xs font-mono uppercase tracking-widest ${STATUS_COLOR[projectStatus]}`}>
            <StatusIcon status={projectStatus} />
            {STATUS_LABEL[projectStatus]}
          </div>
        </div>
        {spec?.meta.summary && (
          <p className="text-[#666] text-sm mt-1 max-w-xl">{spec.meta.summary}</p>
        )}
      </header>

      {/* Primary CTA */}
      {primaryAction && (
        <div className="mb-10">
          {primaryAction.external ? (
            <a
              href={primaryAction.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-6 py-3 bg-white text-black rounded-lg font-mono uppercase text-xs tracking-widest hover:bg-zinc-200 transition-colors"
            >
              <primaryAction.icon size={14} />
              {primaryAction.label}
              <ExternalLink size={12} />
            </a>
          ) : (
            <Link
              to={primaryAction.href}
              className="inline-flex items-center gap-2 px-6 py-3 bg-white text-black rounded-lg font-mono uppercase text-xs tracking-widest hover:bg-zinc-200 transition-colors"
            >
              <primaryAction.icon size={14} />
              {primaryAction.label}
              <ArrowRight size={14} />
            </Link>
          )}
        </div>
      )}

      {/* Pipeline strip */}
      <section className="mb-10">
        <p className="text-[10px] font-mono uppercase tracking-widest text-[#444] mb-4">Pipeline</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
            { step: '01', label: 'Plan', href: `${base}/plan`, icon: Sparkles, done: project.spec.status !== 'empty', active: ['draft', 'planned', 'editing'].includes(projectStatus), enabled: true },
            { step: '02', label: 'Playground', href: `${base}/playground`, icon: Layers, done: canOpenPlayground, active: projectStatus === 'editing', enabled: canOpenPlayground },
            { step: '03', label: 'Build', href: `${base}/build`, icon: Code2, done: Boolean(project.build.lastSuccessfulBuildId), active: ['ready_to_build', 'building', 'build_failed'].includes(projectStatus), enabled: canBuild },
            { step: '04', label: 'Deploy', href: `${base}/deploy`, icon: Rocket, done: project.deploy.status === 'succeeded', active: ['built', 'deploying'].includes(projectStatus), enabled: canDeploy },
          ].map(item => (
            <Link
              key={item.label}
              to={item.enabled ? item.href : '#'}
              onClick={item.enabled ? undefined : (e) => e.preventDefault()}
              className={`relative p-4 rounded-xl border transition-all group ${
                item.active
                  ? 'bg-[#0d1117] border-[#0074D9]/30'
                  : item.done
                  ? 'bg-[#0a0a0a] border-[#1a1a1a] hover:border-[#2a2a2a]'
                  : 'bg-[#060606] border-[#111] opacity-60'
              }`}
            >
              {item.done && (
                <div className="absolute top-2 right-2">
                  <CheckCircle2 size={10} className="text-emerald-500" />
                </div>
              )}
              <div className="flex items-center gap-2 mb-2">
                <span className="text-[9px] font-mono text-[#333]">{item.step}</span>
                <item.icon size={13} className={item.active ? 'text-[#0074D9]' : item.done ? 'text-[#555]' : 'text-[#333]'} />
              </div>
              <p className={`text-xs font-mono uppercase tracking-widest ${item.active ? 'text-white' : item.done ? 'text-[#666]' : 'text-[#333]'}`}>
                  {item.label}
                </p>
                {!item.enabled && (
                  <p className="text-[9px] text-[#444] font-mono mt-1">Locked</p>
                )}
            </Link>
          ))}
        </div>
      </section>

      {/* Two-column detail */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

        {/* Spec readiness */}
        <section className="bg-[#0a0a0a] border border-[#1a1a1a] rounded-xl p-5">
          <h2 className="text-[10px] font-mono uppercase tracking-widest text-[#444] mb-4">
            Spec Readiness ({spec ? `${readiness.score}%` : '0%'})
          </h2>
          {!spec ? (
            <p className="text-[#444] text-xs">Spec is initializing…</p>
          ) : (
            <div className="space-y-2">
              <p className="text-[10px] font-mono text-[#666] mb-3">
                Readiness score: {readiness?.readinessScore ?? 0}%
              </p>
              {[
                { label: 'Problem defined', ok: readiness?.problemDefined },
                { label: 'Target users defined', ok: readiness?.targetUsersDefined },
                { label: 'Core pages defined', ok: readiness?.corePagesDefined },
                { label: 'Primary workflow defined', ok: readiness?.primaryWorkflowDefined },
                { label: 'Data model defined', ok: readiness?.dataModelDefined },
                { label: 'Auth decided', ok: readiness?.authDecided },
                { label: 'Design direction defined', ok: readiness?.designDirectionDefined },
                { label: 'Integrations decided', ok: readiness?.integrationsDecided },
                { label: 'Acceptance criteria defined', ok: readiness?.acceptanceCriteriaDefined },
              ].map(row => (
                <div key={row.label} className="flex items-center gap-2">
                  {row.ok
                    ? <CheckCircle2 size={12} className="text-emerald-500 flex-shrink-0" />
                    : <div className="w-3 h-3 rounded-full border border-[#333] flex-shrink-0" />
                  }
                  <span className={`text-xs font-mono ${row.ok ? 'text-[#aaa]' : 'text-[#444]'}`}>
                    {row.label}
                  </span>
                </div>
              ))}
              {hasBlockers && (
                <div className="mt-3 pt-3 border-t border-[#111] space-y-1">
                  {readiness!.blockers.map(b => (
                    <div key={b} className="flex items-start gap-2">
                      <AlertTriangle size={10} className="text-amber-500 flex-shrink-0 mt-0.5" />
                      <span className="text-[10px] text-amber-600 leading-snug">{b}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Build + deployment status */}
        <section className="bg-[#0a0a0a] border border-[#1a1a1a] rounded-xl p-5">
          <h2 className="text-[10px] font-mono uppercase tracking-widest text-[#444] mb-4">
            Build & Deploy
          </h2>
          <div className="space-y-4">
            {/* Latest build */}
            <div>
              <p className="text-[9px] font-mono uppercase tracking-widest text-[#333] mb-1.5">Latest Build</p>
              {!latestBuild ? (
                <p className="text-[#333] text-xs font-mono">No builds yet</p>
              ) : (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {latestBuild.status === 'succeeded' && <CheckCircle2 size={12} className="text-emerald-400" />}
                    {latestBuild.status === 'failed' && <XCircle size={12} className="text-red-400" />}
                    {isActiveBuildStatus(latestBuild.status) && (
                      <Loader2 size={12} className="animate-spin text-cyan-400" />
                    )}
                    <span className="text-xs text-[#888] font-mono">
                      {latestBuild.status === 'succeeded' ? 'Build succeeded' : latestBuild.status === 'failed' ? 'Build failed' : `Building (${latestBuild.status})…`}
                    </span>
                  </div>
                  {latestBuild.previewUrl && (
                    <a href={latestBuild.previewUrl} target="_blank" rel="noopener noreferrer"
                      className="text-[9px] font-mono uppercase tracking-widest text-[#0074D9] hover:text-[#4499ff] flex items-center gap-1">
                      Preview <ExternalLink size={9} />
                    </a>
                  )}
                </div>
              )}
            </div>

            {/* Latest deployment */}
            <div className="pt-3 border-t border-[#111]">
              <p className="text-[9px] font-mono uppercase tracking-widest text-[#333] mb-1.5">Deployment</p>
              {!latestDeployment ? (
                <p className="text-[#333] text-xs font-mono">No deployments yet</p>
              ) : (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {latestDeployment.status === 'live' && <CheckCircle2 size={12} className="text-green-400" />}
                    {latestDeployment.status === 'failed' && <XCircle size={12} className="text-red-400" />}
                    {latestDeployment.status === 'deploying' && <Loader2 size={12} className="animate-spin text-cyan-400" />}
                    <span className="text-xs text-[#888] font-mono">
                      {latestDeployment.status === 'live' ? 'Live' : latestDeployment.status === 'failed' ? 'Deploy failed' : 'Deploying…'}
                    </span>
                  </div>
                  {latestDeployment.yachtLabsUrl && latestDeployment.status === 'live' && (
                    <a href={latestDeployment.yachtLabsUrl} target="_blank" rel="noopener noreferrer"
                      className="text-[9px] font-mono uppercase tracking-widest text-[#0074D9] hover:text-[#4499ff] flex items-center gap-1">
                      Open <ExternalLink size={9} />
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Quick links */}
          <div className="mt-4 pt-3 border-t border-[#111] flex gap-3">
            <Link to={`${base}/build`}
              className="text-[9px] font-mono uppercase tracking-widest text-[#444] hover:text-[#888] transition-colors flex items-center gap-1">
              Build history
            </Link>
            <Link to={`${base}/deploy`}
              className="text-[9px] font-mono uppercase tracking-widest text-[#444] hover:text-[#888] transition-colors flex items-center gap-1">
              Deploy settings
            </Link>
            <Link to={`${base}/billing`}
              className="text-[9px] font-mono uppercase tracking-widest text-[#444] hover:text-[#888] transition-colors flex items-center gap-1">
              <CreditCard size={9} /> Billing
            </Link>
          </div>
        </section>
      </div>

      <section className="mt-6 bg-[#080808] border border-[#1a1a1a] rounded-xl p-4">
        <p className="text-[10px] font-mono uppercase tracking-widest text-[#444] mb-2">Debug: canonical project state</p>
        <div className="grid grid-cols-2 gap-2 text-[11px] font-mono text-[#888]">
          <div>project.id: <span className="text-[#aaa]">{projectId}</span></div>
          <div>spec.status: <span className="text-[#aaa]">{project.spec.status}</span></div>
          <div>appSpec exists: <span className="text-[#aaa]">{String(Boolean(project.spec.appSpec))}</span></div>
          <div>readinessScore: <span className="text-[#aaa]">{project.spec.readinessScore}</span></div>
          <div>build.status: <span className="text-[#aaa]">{project.build.status}</span></div>
          <div>lastSuccessfulBuildId: <span className="text-[#aaa]">{project.build.lastSuccessfulBuildId ?? 'null'}</span></div>
        </div>
      </section>
    </div>
  );
}
const isActiveBuildStatus = (status: string): boolean =>
  ACTIVE_BUILD_STATUSES.includes(status as BuildStageStatus);
