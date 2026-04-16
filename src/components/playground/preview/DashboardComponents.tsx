import React from 'react';
import EditableText from '../EditableText';
import { DollarSign, Users, Zap, Activity, TrendingUp, TrendingDown, Plus } from 'lucide-react';
import type { PaletteKey } from '../../../lib/playgroundSchema';
import type { DesignMode } from '../../../lib/design-matrix';
import { getDesign } from '../../../lib/design-matrix';
import { PageHeader, MetricCard, DataTable } from './DesignSystemComponents';

export interface PreviewProps {
  props: Record<string, unknown>;
  onUpdateProp: (path: string, value: string) => void;
  palette: PaletteKey;
  isDark: boolean;
  designMode: DesignMode;
}

const ICON_MAP: Record<string, React.FC<{ size?: number; className?: string }>> = {
  DollarSign, Users, Zap, Activity,
};

// ---------------------------------------------------------------------------
// DashboardHeaderPreview
// ---------------------------------------------------------------------------
export function DashboardHeaderPreview({ props, onUpdateProp, designMode }: PreviewProps) {
  const title = props.title as string;
  const subtitle = props.subtitle as string;
  const ctaText = props.ctaText as string;
  const design = getDesign(designMode);

  return (
    <PageHeader
      mode={designMode}
      title={<EditableText value={title} onChange={(v) => onUpdateProp('title', v)} tag="h1" className="text-current" />}
      subtitle={<EditableText value={subtitle} onChange={(v) => onUpdateProp('subtitle', v)} tag="p" className="text-current" />}
      action={(
        <button className={design.buttonStyle.primary}>
          <Plus size={16} />
          <EditableText value={ctaText} onChange={(v) => onUpdateProp('ctaText', v)} tag="span" className="text-current" />
        </button>
      )}
    />
  );
}

export function MetricCardsPreview({ props, onUpdateProp, designMode }: PreviewProps) {
  const items = (props.items as Array<{ label: string; value: string; change: string; trend: 'up' | 'down'; icon: string }>) ?? [];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
      {items.map((item, i) => {
        const Icon = ICON_MAP[item.icon] ?? Activity;
        const isUp = item.trend === 'up';
        return (
          <MetricCard
            key={i}
            mode={designMode}
            label={<EditableText value={item.label} onChange={(v) => onUpdateProp(`items.${i}.label`, v)} tag="span" className="text-current" />}
            value={<EditableText value={item.value} onChange={(v) => onUpdateProp(`items.${i}.value`, v)} tag="span" className="text-current" />}
            icon={<div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center"><Icon size={15} className="text-indigo-600" /></div>}
            meta={(
              <div className={`inline-flex items-center gap-1 ${isUp ? 'text-emerald-600' : 'text-red-500'}`}>
                {isUp ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
                <EditableText value={item.change} onChange={(v) => onUpdateProp(`items.${i}.change`, v)} tag="span" className="text-current" />
              </div>
            )}
          />
        );
      })}
    </div>
  );
}

export function DataTablePreview({ props, designMode }: PreviewProps) {
  const title = props.title as string;
  const columns = (props.columns as string[]) ?? [];
  const rows = (props.rows as Array<Record<string, string>>) ?? [];
  return <DataTable mode={designMode} title={title} columns={columns} rows={rows} />;
}
