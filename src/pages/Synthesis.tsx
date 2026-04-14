import React, { useMemo, useState } from 'react';
import { Bot, CheckCircle2, Monitor, Smartphone, Wand2, Workflow } from 'lucide-react';
import { SchemaRenderer } from '../components/playground/SchemaRenderer';
import { applyAiCommand } from '../lib/playgroundCommands';
import {
  PlaygroundSchema,
  createLandingDemoSchema,
  inferBackendSuggestion
} from '../lib/playgroundSchema';

type BuildStep = 'Planning' | 'Backend generation' | 'Frontend generation' | 'Deployment';

const BUILD_STEPS: BuildStep[] = ['Planning', 'Backend generation', 'Frontend generation', 'Deployment'];

const setPath = (obj: any, path: string, value: string) => {
  const parts = path.split('.');
  const last = parts.pop();
  if (!last) return;
  let current = obj;
  for (const part of parts) {
    current = current[Number.isInteger(Number(part)) ? Number(part) : part];
    if (!current) return;
  }
  current[Number.isInteger(Number(last)) ? Number(last) : last] = value;
};

export default function Synthesis(_: { profile?: any; lastBuild?: any; setLastBuild?: any }) {
  const [schema, setSchema] = useState<PlaygroundSchema>(createLandingDemoSchema());
  const [selectedComponentId, setSelectedComponentId] = useState<string | null>(null);
  const [command, setCommand] = useState('');
  const [viewport, setViewport] = useState<'mobile' | 'desktop'>('desktop');
  const [showBuildModal, setShowBuildModal] = useState(false);
  const [buildStepIndex, setBuildStepIndex] = useState(-1);

  const selectedComponent = useMemo(
    () => schema.pages[0].components.find((component) => component.id === selectedComponentId) || null,
    [schema, selectedComponentId]
  );

  const pagesDetected = schema.pages.map((page) => page.name);
  const componentsUsed = Array.from(new Set(schema.pages.flatMap((page) => page.components.map((component) => component.type))));

  const runAiCommand = () => {
    setSchema((prev) => applyAiCommand(prev, command));
    setCommand('');
  };

  const handleTextChange = (componentId: string, path: string, value: string) => {
    setSchema((prev) => {
      const next = structuredClone(prev);
      const component = next.pages[0].components.find((candidate) => candidate.id === componentId);
      if (!component) return prev;
      setPath(component.props, path, value);
      return next;
    });
  };

  const handleComponentPropChange = (path: string, value: string) => {
    if (!selectedComponentId) return;
    handleTextChange(selectedComponentId, path, value);
  };

  const simulateBuild = async () => {
    setBuildStepIndex(0);
    for (let idx = 0; idx < BUILD_STEPS.length; idx += 1) {
      setBuildStepIndex(idx);
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-950 to-slate-900 p-6 text-slate-100">
      <div className="mx-auto max-w-[1500px] rounded-3xl border border-white/10 bg-slate-900/70 p-4 shadow-2xl backdrop-blur-xl md:p-6">
        <header className="mb-4 flex flex-col gap-3 rounded-2xl border border-white/10 bg-slate-900/80 p-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-sky-500/20 p-2 text-sky-300">
              <Workflow size={18} />
            </div>
            <div>
              <p className="text-sm uppercase tracking-[0.2em] text-slate-400">Live App Playground</p>
              <p className="text-lg font-semibold text-white">{schema.appName}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              className={`rounded-lg px-3 py-2 text-sm ${viewport === 'mobile' ? 'bg-white text-slate-900' : 'bg-white/10 text-white'}`}
              onClick={() => setViewport('mobile')}
            >
              <Smartphone size={16} className="mr-1 inline" /> Mobile
            </button>
            <button
              className={`rounded-lg px-3 py-2 text-sm ${viewport === 'desktop' ? 'bg-white text-slate-900' : 'bg-white/10 text-white'}`}
              onClick={() => setViewport('desktop')}
            >
              <Monitor size={16} className="mr-1 inline" /> Desktop
            </button>
            <button
              className="rounded-lg bg-sky-500 px-4 py-2 text-sm font-medium text-white hover:bg-sky-400"
              onClick={() => setShowBuildModal(true)}
            >
              Approve → Build
            </button>
          </div>
        </header>

        <div className="mb-4 rounded-2xl border border-white/10 bg-slate-900/80 p-3">
          <div className="flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-slate-400">
            <Bot size={14} /> AI Command Bar
          </div>
          <div className="mt-2 flex gap-2">
            <input
              value={command}
              onChange={(event) => setCommand(event.target.value)}
              onKeyDown={(event) => event.key === 'Enter' && runAiCommand()}
              placeholder="Try: make this a dashboard · add a login flow · make this a pricing page"
              className="w-full rounded-xl border border-white/10 bg-slate-950 px-4 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-sky-400"
            />
            <button onClick={runAiCommand} className="rounded-xl bg-white px-4 text-sm font-medium text-slate-900">
              <Wand2 size={15} className="mr-1 inline" /> Apply
            </button>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-[220px_minmax(0,1fr)_300px]">
          <aside className="rounded-2xl border border-white/10 bg-slate-900/80 p-4">
            <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Quick hints</p>
            <ul className="mt-3 space-y-2 text-sm text-slate-300">
              <li>• Click to edit this text</li>
              <li>• Try: “turn this into a dashboard”</li>
              <li>• Toggle mobile/desktop above</li>
            </ul>
          </aside>

          <main className="rounded-2xl border border-white/10 bg-slate-950/80 p-4">
            <div
              className={`mx-auto transition-all duration-300 ${viewport === 'mobile' ? 'max-w-[375px]' : 'max-w-full'}`}
            >
              <SchemaRenderer
                schema={schema}
                selectedId={selectedComponentId}
                onSelect={setSelectedComponentId}
                onTextChange={handleTextChange}
              />
            </div>
          </main>

          <aside className="rounded-2xl border border-white/10 bg-slate-900/80 p-4">
            <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Contextual editor</p>
            {selectedComponent ? (
              <div className="mt-3 space-y-3 text-sm">
                <div>
                  <p className="text-slate-400">Selected</p>
                  <p className="font-semibold text-white">{selectedComponent.type}</p>
                </div>
                <div>
                  <label className="mb-1 block text-xs uppercase tracking-[0.16em] text-slate-500">Background</label>
                  <input
                    value={selectedComponent.props.background || ''}
                    onChange={(event) => handleComponentPropChange('background', event.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-white"
                  />
                </div>
                {selectedComponent.props.align && (
                  <div>
                    <label className="mb-1 block text-xs uppercase tracking-[0.16em] text-slate-500">Alignment</label>
                    <select
                      value={selectedComponent.props.align}
                      onChange={(event) => handleComponentPropChange('align', event.target.value)}
                      className="w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-white"
                    >
                      <option value="left">Left</option>
                      <option value="center">Center</option>
                    </select>
                  </div>
                )}
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-400">Select any component in the canvas to edit layout props.</p>
            )}
          </aside>
        </div>
      </div>

      {showBuildModal && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-white/10 bg-slate-900 p-6 shadow-2xl">
            <h3 className="text-xl font-semibold text-white">Build Plan Preview</h3>
            <p className="mt-2 text-sm text-slate-300">Approve this architecture to trigger the full-stack generation pipeline.</p>

            <div className="mt-4 grid gap-4 md:grid-cols-3">
              <div className="rounded-xl border border-white/10 bg-slate-950 p-3">
                <p className="text-xs uppercase tracking-[0.14em] text-slate-500">Pages detected</p>
                <ul className="mt-2 text-sm text-slate-200">{pagesDetected.map((name) => <li key={name}>{name}</li>)}</ul>
              </div>
              <div className="rounded-xl border border-white/10 bg-slate-950 p-3">
                <p className="text-xs uppercase tracking-[0.14em] text-slate-500">Components used</p>
                <ul className="mt-2 text-sm text-slate-200">{componentsUsed.map((name) => <li key={name}>{name}</li>)}</ul>
              </div>
              <div className="rounded-xl border border-white/10 bg-slate-950 p-3">
                <p className="text-xs uppercase tracking-[0.14em] text-slate-500">Suggested backend</p>
                <p className="mt-2 text-sm text-slate-200">{inferBackendSuggestion(schema)}</p>
              </div>
            </div>

            <div className="mt-5 rounded-xl border border-white/10 bg-slate-950 p-3">
              <p className="text-xs uppercase tracking-[0.14em] text-slate-500">Build pipeline</p>
              <div className="mt-2 space-y-2">
                {BUILD_STEPS.map((step, idx) => (
                  <div key={step} className="flex items-center justify-between rounded-lg border border-white/10 p-2 text-sm">
                    <span>{step}</span>
                    {buildStepIndex > idx ? (
                      <CheckCircle2 size={16} className="text-emerald-400" />
                    ) : buildStepIndex === idx ? (
                      <span className="text-sky-400">Running...</span>
                    ) : (
                      <span className="text-slate-500">Pending</span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button onClick={() => setShowBuildModal(false)} className="rounded-lg border border-white/20 px-4 py-2 text-sm text-slate-200">
                Close
              </button>
              <button onClick={simulateBuild} className="rounded-lg bg-sky-500 px-4 py-2 text-sm font-medium text-white">
                Start Build
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
