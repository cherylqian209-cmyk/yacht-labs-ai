import React from 'react';
import { getDesign, type DesignMode } from '../../../lib/design-matrix';

export function AppShell({ mode, children }: { mode: DesignMode; children: React.ReactNode }) {
  const design = getDesign(mode);
  return (
    <div className={`${design.tone.page} min-h-full ${design.spacing.page}`}>
      <div className={`${design.layout.container} ${design.spacing.stack}`}>{children}</div>
    </div>
  );
}

export function PageHeader({ mode, title, subtitle, action }: { mode: DesignMode; title: React.ReactNode; subtitle?: React.ReactNode; action?: React.ReactNode }) {
  const design = getDesign(mode);
  return (
    <header className={`${design.layout.section} ${design.spacing.card} flex items-start justify-between gap-4`}>
      <div>
        <h1 className={design.typography.pageTitle}>{title}</h1>
        {subtitle ? <p className={`${design.typography.body} ${design.tone.muted}`}>{subtitle}</p> : null}
      </div>
      {action}
    </header>
  );
}

export function MetricCard({ mode, label, value, meta, icon }: { mode: DesignMode; label: React.ReactNode; value: React.ReactNode; meta?: React.ReactNode; icon?: React.ReactNode }) {
  const design = getDesign(mode);
  return (
    <div className={`${design.cardStyle} ${design.spacing.card}`}>
      <div className="flex items-center justify-between mb-2">
        <span className={`${design.typography.label} ${design.tone.muted}`}>{label}</span>
        {icon}
      </div>
      <div className={design.typography.metric}>{value}</div>
      {meta ? <div className="mt-1.5 text-xs">{meta}</div> : null}
    </div>
  );
}

export function DataTable({ mode, title, columns, rows }: { mode: DesignMode; title: string; columns: string[]; rows: Array<Record<string, string>> }) {
  const design = getDesign(mode);
  return (
    <div className={design.tableStyle.container}>
      <div className={`${design.spacing.card} border-b ${design.tone.border}`}>
        <h3 className={design.typography.sectionTitle}>{title}</h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className={design.tableStyle.headerRow}>
              {columns.map((col) => <th key={col} className={design.tableStyle.headerCell}>{col}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, idx) => (
              <tr key={idx} className={design.tableStyle.row}>
                {columns.map((col) => <td key={col} className={`${design.tableStyle.cell} ${design.density.tableRow}`}>{row[col] ?? ''}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function DynamicForm({ mode, fields, ctaText }: { mode: DesignMode; fields: string[]; ctaText: React.ReactNode }) {
  const design = getDesign(mode);
  return (
    <div className={`${design.layout.section} ${design.spacing.card} ${design.spacing.stack}`}>
      {fields.map((field) => (
        <label key={field} className="block">
          <span className={`${design.typography.label} ${design.tone.muted}`}>{field}</span>
          <input
            type={field.toLowerCase().includes('email') ? 'email' : 'text'}
            className={`mt-1 w-full rounded-lg border ${design.tone.border} px-3 ${design.density.control} text-sm`}
            placeholder={field}
          />
        </label>
      ))}
      <button className={design.buttonStyle.primary}>{ctaText}</button>
    </div>
  );
}
