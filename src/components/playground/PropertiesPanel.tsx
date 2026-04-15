import React from 'react';
import { X, Plus, Trash2 } from 'lucide-react';
import type { SchemaComponent } from '../../lib/playgroundSchema';

interface PropertiesPanelProps {
  component: SchemaComponent | null;
  onUpdateProp: (path: string, value: string) => void;
  onClose: () => void;
}

// Render a simple string field
function StringField({
  label,
  value,
  path,
  onUpdate,
  multiline = false,
}: {
  label: string;
  value: string;
  path: string;
  onUpdate: (path: string, value: string) => void;
  multiline?: boolean;
}) {
  return (
    <div>
      <label className="block text-[10px] font-semibold text-[#555] uppercase tracking-widest mb-1">
        {label}
      </label>
      {multiline ? (
        <textarea
          value={value}
          onChange={(e) => onUpdate(path, e.target.value)}
          rows={3}
          className="w-full px-2.5 py-2 bg-[#111] border border-[#222] hover:border-[#333] focus:border-indigo-500/60 rounded-lg text-sm text-white outline-none resize-none transition-colors placeholder:text-[#333] font-sans"
        />
      ) : (
        <input
          value={value}
          onChange={(e) => onUpdate(path, e.target.value)}
          className="w-full px-2.5 py-2 bg-[#111] border border-[#222] hover:border-[#333] focus:border-indigo-500/60 rounded-lg text-sm text-white outline-none transition-colors"
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Per-component property editors
// ---------------------------------------------------------------------------

function NavbarProps({ props, onUpdate }: { props: Record<string, unknown>; onUpdate: (p: string, v: string) => void }) {
  return (
    <div className="space-y-3">
      <StringField label="Brand" value={props.brand as string} path="brand" onUpdate={onUpdate} />
      <StringField label="CTA Text" value={props.ctaText as string} path="ctaText" onUpdate={onUpdate} />
    </div>
  );
}

function HeroProps({ props, onUpdate }: { props: Record<string, unknown>; onUpdate: (p: string, v: string) => void }) {
  return (
    <div className="space-y-3">
      <StringField label="Badge" value={(props.badge as string) ?? ''} path="badge" onUpdate={onUpdate} />
      <StringField label="Headline" value={props.headline as string} path="headline" onUpdate={onUpdate} multiline />
      <StringField label="Subheadline" value={props.subheadline as string} path="subheadline" onUpdate={onUpdate} multiline />
      <StringField label="Primary CTA" value={props.ctaText as string} path="ctaText" onUpdate={onUpdate} />
      <StringField label="Secondary CTA" value={(props.ctaSecondaryText as string) ?? ''} path="ctaSecondaryText" onUpdate={onUpdate} />
    </div>
  );
}

function StatsProps({ props, onUpdate }: { props: Record<string, unknown>; onUpdate: (p: string, v: string) => void }) {
  const items = (props.items as Array<{ value: string; label: string }>) ?? [];
  return (
    <div className="space-y-3">
      {items.map((item, i) => (
        <div key={i} className="p-2.5 bg-[#111] rounded-lg border border-[#1a1a1a] space-y-2">
          <StringField label={`Stat ${i + 1} value`} value={item.value} path={`items.${i}.value`} onUpdate={onUpdate} />
          <StringField label="Label" value={item.label} path={`items.${i}.label`} onUpdate={onUpdate} />
        </div>
      ))}
    </div>
  );
}

function FeaturesProps({ props, onUpdate }: { props: Record<string, unknown>; onUpdate: (p: string, v: string) => void }) {
  const items = (props.items as Array<{ icon: string; title: string; description: string }>) ?? [];
  return (
    <div className="space-y-3">
      <StringField label="Headline" value={props.headline as string} path="headline" onUpdate={onUpdate} />
      <StringField label="Subheadline" value={props.subheadline as string} path="subheadline" onUpdate={onUpdate} multiline />
      <div className="mt-1">
        <label className="block text-[10px] font-semibold text-[#555] uppercase tracking-widest mb-2">
          Features ({items.length})
        </label>
        <div className="space-y-2">
          {items.map((item, i) => (
            <div key={i} className="p-2.5 bg-[#111] rounded-lg border border-[#1a1a1a] space-y-1.5">
              <StringField label="Title" value={item.title} path={`items.${i}.title`} onUpdate={onUpdate} />
              <StringField label="Description" value={item.description} path={`items.${i}.description`} onUpdate={onUpdate} multiline />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function CTAProps({ props, onUpdate }: { props: Record<string, unknown>; onUpdate: (p: string, v: string) => void }) {
  return (
    <div className="space-y-3">
      <StringField label="Headline" value={props.headline as string} path="headline" onUpdate={onUpdate} />
      <StringField label="Subheadline" value={props.subheadline as string} path="subheadline" onUpdate={onUpdate} multiline />
      <StringField label="Primary CTA" value={props.ctaText as string} path="ctaText" onUpdate={onUpdate} />
      <StringField label="Secondary CTA" value={(props.ctaSecondaryText as string) ?? ''} path="ctaSecondaryText" onUpdate={onUpdate} />
    </div>
  );
}

function FooterProps({ props, onUpdate }: { props: Record<string, unknown>; onUpdate: (p: string, v: string) => void }) {
  return (
    <div className="space-y-3">
      <StringField label="Brand" value={props.brand as string} path="brand" onUpdate={onUpdate} />
      <StringField label="Tagline" value={props.tagline as string} path="tagline" onUpdate={onUpdate} multiline />
      <StringField label="Copyright" value={props.copyright as string} path="copyright" onUpdate={onUpdate} />
    </div>
  );
}

function DashboardHeaderProps({ props, onUpdate }: { props: Record<string, unknown>; onUpdate: (p: string, v: string) => void }) {
  return (
    <div className="space-y-3">
      <StringField label="Title" value={props.title as string} path="title" onUpdate={onUpdate} />
      <StringField label="Subtitle" value={props.subtitle as string} path="subtitle" onUpdate={onUpdate} />
      <StringField label="CTA Text" value={props.ctaText as string} path="ctaText" onUpdate={onUpdate} />
    </div>
  );
}

function MetricCardsProps({ props, onUpdate }: { props: Record<string, unknown>; onUpdate: (p: string, v: string) => void }) {
  const items = (props.items as Array<{ label: string; value: string; change: string }>) ?? [];
  return (
    <div className="space-y-2">
      {items.map((item, i) => (
        <div key={i} className="p-2.5 bg-[#111] rounded-lg border border-[#1a1a1a] space-y-1.5">
          <StringField label="Label" value={item.label} path={`items.${i}.label`} onUpdate={onUpdate} />
          <StringField label="Value" value={item.value} path={`items.${i}.value`} onUpdate={onUpdate} />
          <StringField label="Change" value={item.change} path={`items.${i}.change`} onUpdate={onUpdate} />
        </div>
      ))}
    </div>
  );
}

function GenericProps({ props, onUpdate }: { props: Record<string, unknown>; onUpdate: (p: string, v: string) => void }) {
  return (
    <div className="space-y-3">
      {Object.entries(props)
        .filter(([, v]) => typeof v === 'string')
        .map(([key, value]) => (
          <StringField key={key} label={key} value={value as string} path={key} onUpdate={onUpdate} />
        ))}
    </div>
  );
}

const PROP_EDITORS: Record<string, React.FC<{ props: Record<string, unknown>; onUpdate: (p: string, v: string) => void }>> = {
  Navbar: NavbarProps,
  Hero: HeroProps,
  Stats: StatsProps,
  Features: FeaturesProps,
  CTA: CTAProps,
  Footer: FooterProps,
  DashboardHeader: DashboardHeaderProps,
  MetricCards: MetricCardsProps,
};

// ---------------------------------------------------------------------------
// Panel
// ---------------------------------------------------------------------------

export default function PropertiesPanel({ component, onUpdateProp, onClose }: PropertiesPanelProps) {
  if (!component) return null;

  const Editor = PROP_EDITORS[component.type] ?? GenericProps;

  return (
    <div className="w-72 shrink-0 bg-[#080808] border-l border-[#1a1a1a] flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#1a1a1a]">
        <div>
          <div className="text-xs font-semibold text-white">{component.type}</div>
          <div className="text-[10px] text-[#444] font-mono mt-0.5">{component.id}</div>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-lg hover:bg-[#1a1a1a] text-[#444] hover:text-white transition-colors"
        >
          <X size={14} />
        </button>
      </div>

      {/* Props */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
        <Editor props={component.props} onUpdate={onUpdateProp} />
      </div>

      {/* Hint */}
      <div className="px-4 py-3 border-t border-[#1a1a1a]">
        <p className="text-[10px] text-[#333] leading-relaxed">
          You can also click any text in the canvas to edit it directly.
        </p>
      </div>
    </div>
  );
}
