import React from 'react';
import EditableText from '../EditableText';
import {
  DollarSign, Users, Zap, Activity, TrendingUp, TrendingDown, Plus,
} from 'lucide-react';
import type { PaletteKey } from '../../../lib/playgroundSchema';

export interface PreviewProps {
  props: Record<string, unknown>;
  onUpdateProp: (path: string, value: string) => void;
  palette: PaletteKey;
  isDark: boolean;
}

const ICON_MAP: Record<string, React.FC<{ size?: number; className?: string }>> = {
  DollarSign, Users, Zap, Activity,
};

const STATUS_STYLES: Record<string, string> = {
  Live: 'bg-emerald-100 text-emerald-700',
  Building: 'bg-amber-100 text-amber-700',
  Failed: 'bg-red-100 text-red-700',
  Pending: 'bg-gray-100 text-gray-600',
};

// ---------------------------------------------------------------------------
// DashboardHeaderPreview
// ---------------------------------------------------------------------------
export function DashboardHeaderPreview({ props, onUpdateProp }: PreviewProps) {
  const title = props.title as string;
  const subtitle = props.subtitle as string;
  const ctaText = props.ctaText as string;

  return (
    <div className="bg-white border-b border-gray-100 px-8 py-6">
      <div className="max-w-6xl mx-auto flex items-center justify-between">
        <div>
          <EditableText
            value={title}
            onChange={(v) => onUpdateProp('title', v)}
            tag="h1"
            className="text-2xl font-bold text-gray-900"
          />
          <EditableText
            value={subtitle}
            onChange={(v) => onUpdateProp('subtitle', v)}
            tag="p"
            className="mt-0.5 text-sm text-gray-400"
          />
        </div>
        <button className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg transition-colors">
          <Plus size={16} />
          <EditableText
            value={ctaText}
            onChange={(v) => onUpdateProp('ctaText', v)}
            tag="span"
            className="text-white"
          />
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// MetricCardsPreview
// ---------------------------------------------------------------------------
export function MetricCardsPreview({ props, onUpdateProp }: PreviewProps) {
  const items = (props.items as Array<{
    label: string;
    value: string;
    change: string;
    trend: 'up' | 'down';
    icon: string;
  }>) ?? [];

  return (
    <div className="bg-gray-50 px-8 py-6">
      <div className="max-w-6xl mx-auto grid grid-cols-2 lg:grid-cols-4 gap-4">
        {items.map((item, i) => {
          const Icon = ICON_MAP[item.icon] ?? Activity;
          const isUp = item.trend === 'up';
          return (
            <div key={i} className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <EditableText
                  value={item.label}
                  onChange={(v) => onUpdateProp(`items.${i}.label`, v)}
                  tag="span"
                  className="text-xs font-medium text-gray-400 uppercase tracking-wide"
                />
                <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center">
                  <Icon size={15} className="text-indigo-600" />
                </div>
              </div>
              <EditableText
                value={item.value}
                onChange={(v) => onUpdateProp(`items.${i}.value`, v)}
                tag="div"
                className="text-2xl font-bold text-gray-900"
              />
              <div className="mt-1.5 flex items-center gap-1">
                {isUp ? (
                  <TrendingUp size={13} className="text-emerald-500" />
                ) : (
                  <TrendingDown size={13} className="text-red-500" />
                )}
                <EditableText
                  value={item.change}
                  onChange={(v) => onUpdateProp(`items.${i}.change`, v)}
                  tag="span"
                  className={`text-xs font-medium ${isUp ? 'text-emerald-600' : 'text-red-500'}`}
                />
                <span className="text-xs text-gray-400">vs last month</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// DataTablePreview
// ---------------------------------------------------------------------------
export function DataTablePreview({ props, onUpdateProp }: PreviewProps) {
  const title = props.title as string;
  const columns = (props.columns as string[]) ?? [];
  const rows = (props.rows as Array<Record<string, string>>) ?? [];

  return (
    <div className="bg-gray-50 px-8 pb-8">
      <div className="max-w-6xl mx-auto">
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-50 flex items-center justify-between">
            <EditableText
              value={title}
              onChange={(v) => onUpdateProp('title', v)}
              tag="h3"
              className="font-semibold text-gray-900"
            />
            <button className="text-xs text-indigo-600 font-medium hover:text-indigo-700">
              View all →
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-50 bg-gray-50/50">
                  {columns.map((col, ci) => (
                    <th key={ci} className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {rows.map((row, ri) => (
                  <tr key={ri} className="hover:bg-gray-50/50 transition-colors">
                    {columns.map((col, ci) => {
                      const val = row[col] ?? '';
                      if (col === 'Status') {
                        const style = STATUS_STYLES[val] ?? 'bg-gray-100 text-gray-600';
                        return (
                          <td key={ci} className="px-6 py-3.5">
                            <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${style}`}>
                              {val}
                            </span>
                          </td>
                        );
                      }
                      return (
                        <td key={ci} className="px-6 py-3.5 text-gray-600 font-mono text-xs">
                          {val}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
