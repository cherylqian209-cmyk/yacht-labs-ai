import React from 'react';
import { PlaygroundComponent, PlaygroundSchema } from '../../lib/playgroundSchema';

type RendererProps = {
  schema: PlaygroundSchema;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onTextChange: (componentId: string, path: string, value: string) => void;
};

const EditableText = ({
  value,
  onChange,
  className
}: {
  value: string;
  onChange: (next: string) => void;
  className?: string;
}) => (
  <span
    suppressContentEditableWarning
    contentEditable
    onBlur={(event) => onChange(event.currentTarget.textContent || '')}
    className={`cursor-text rounded px-1 transition hover:bg-sky-100/70 focus:bg-sky-100/90 focus:outline-none ${className || ''}`}
  >
    {value}
  </span>
);

const clickable = (selected: boolean) =>
  `rounded-2xl border p-6 md:p-8 shadow-sm transition ${selected ? 'border-sky-400 ring-2 ring-sky-200' : 'border-slate-200 hover:border-slate-300'}`;

const ComponentView = ({
  component,
  selected,
  onSelect,
  onTextChange
}: {
  component: PlaygroundComponent;
  selected: boolean;
  onSelect: () => void;
  onTextChange: (path: string, value: string) => void;
}) => {
  const { props } = component;

  if (component.type === 'Navbar') {
    return (
      <div onClick={onSelect} className={`${clickable(selected)} ${props.background || 'bg-white'}`}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <EditableText value={props.brand} onChange={(value) => onTextChange('brand', value)} className="text-xl font-semibold text-slate-900" />
          <div className="flex items-center gap-4 text-sm text-slate-600">
            {props.links?.map((link: string, idx: number) => (
              <EditableText key={idx} value={link} onChange={(value) => onTextChange(`links.${idx}`, value)} />
            ))}
            <button className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white">
              <EditableText value={props.cta} onChange={(value) => onTextChange('cta', value)} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (component.type === 'Hero') {
    return (
      <section onClick={onSelect} className={`${clickable(selected)} bg-gradient-to-br ${props.background}`}>
        <div className={`${props.align === 'center' ? 'mx-auto max-w-3xl text-center' : 'max-w-3xl text-left'}`}>
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-sky-700">
            <EditableText value={props.eyebrow} onChange={(value) => onTextChange('eyebrow', value)} />
          </p>
          <h1 className="mb-4 text-4xl font-semibold leading-tight text-slate-900 md:text-5xl">
            <EditableText value={props.title} onChange={(value) => onTextChange('title', value)} />
          </h1>
          <p className="mb-7 text-base text-slate-600 md:text-lg">
            <EditableText value={props.subtitle} onChange={(value) => onTextChange('subtitle', value)} />
          </p>
          <div className="flex flex-wrap gap-3">
            <button className="rounded-xl bg-slate-900 px-5 py-3 text-sm font-medium text-white">
              <EditableText value={props.primaryCta} onChange={(value) => onTextChange('primaryCta', value)} />
            </button>
            <button className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-700">
              <EditableText value={props.secondaryCta} onChange={(value) => onTextChange('secondaryCta', value)} />
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (component.type === 'Stats') {
    return (
      <section onClick={onSelect} className={`${clickable(selected)} bg-white`}>
        <h2 className="mb-5 text-xl font-semibold text-slate-900">
          <EditableText value={props.title} onChange={(value) => onTextChange('title', value)} />
        </h2>
        <div
          className="grid gap-4"
          style={{ gridTemplateColumns: `repeat(${props.columns || 3}, minmax(0, 1fr))` }}
        >
          {props.metrics?.map((metric: any, idx: number) => (
            <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-sm text-slate-500">
                <EditableText value={metric.label} onChange={(value) => onTextChange(`metrics.${idx}.label`, value)} />
              </p>
              <p className="text-2xl font-semibold text-slate-900">
                <EditableText value={metric.value} onChange={(value) => onTextChange(`metrics.${idx}.value`, value)} />
              </p>
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (component.type === 'Cards') {
    return (
      <section onClick={onSelect} className={`${clickable(selected)} bg-white`}>
        <h2 className="mb-5 text-xl font-semibold text-slate-900">
          <EditableText value={props.title} onChange={(value) => onTextChange('title', value)} />
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          {props.items?.map((item: any, idx: number) => (
            <div key={idx} className="rounded-xl border border-slate-200 p-4">
              <p className="mb-2 text-base font-semibold text-slate-900">
                <EditableText value={item.title} onChange={(value) => onTextChange(`items.${idx}.title`, value)} />
              </p>
              <p className="text-sm text-slate-600">
                <EditableText value={item.body} onChange={(value) => onTextChange(`items.${idx}.body`, value)} />
              </p>
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (component.type === 'Pricing') {
    return (
      <section onClick={onSelect} className={`${clickable(selected)} bg-white`}>
        <h2 className="mb-5 text-xl font-semibold text-slate-900"><EditableText value={props.title} onChange={(v) => onTextChange('title', v)} /></h2>
        <div className="grid gap-4 md:grid-cols-3">
          {props.plans?.map((plan: any, idx: number) => (
            <div key={idx} className="rounded-xl border border-slate-200 p-5">
              <p className="text-lg font-semibold text-slate-900"><EditableText value={plan.name} onChange={(v) => onTextChange(`plans.${idx}.name`, v)} /></p>
              <p className="my-2 text-3xl font-semibold text-slate-900"><EditableText value={plan.price} onChange={(v) => onTextChange(`plans.${idx}.price`, v)} /></p>
              <p className="text-sm text-slate-600"><EditableText value={plan.feature} onChange={(v) => onTextChange(`plans.${idx}.feature`, v)} /></p>
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (component.type === 'Table') {
    return (
      <section onClick={onSelect} className={`${clickable(selected)} bg-white`}>
        <h2 className="mb-4 text-xl font-semibold text-slate-900"><EditableText value={props.title} onChange={(v) => onTextChange('title', v)} /></h2>
        <div className="overflow-hidden rounded-xl border border-slate-200">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                {props.columns?.map((col: string, idx: number) => (
                  <th key={idx} className="px-4 py-3"><EditableText value={col} onChange={(v) => onTextChange(`columns.${idx}`, v)} /></th>
                ))}
              </tr>
            </thead>
            <tbody>
              {props.rows?.map((row: string[], rowIndex: number) => (
                <tr key={rowIndex} className="border-t border-slate-100">
                  {row.map((cell, cellIndex) => (
                    <td key={cellIndex} className="px-4 py-3"><EditableText value={cell} onChange={(v) => onTextChange(`rows.${rowIndex}.${cellIndex}`, v)} /></td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    );
  }

  if (component.type === 'Form') {
    return (
      <section onClick={onSelect} className={`${clickable(selected)} bg-white`}>
        <h2 className="mb-4 text-xl font-semibold text-slate-900"><EditableText value={props.title} onChange={(v) => onTextChange('title', v)} /></h2>
        <div className="space-y-3">
          {props.fields?.map((field: string, idx: number) => (
            <div key={idx}>
              <label className="mb-1 block text-xs uppercase tracking-[0.15em] text-slate-500">
                <EditableText value={field} onChange={(v) => onTextChange(`fields.${idx}`, v)} />
              </label>
              <input className="w-full rounded-lg border border-slate-300 px-3 py-2" placeholder={field} readOnly />
            </div>
          ))}
          <button className="rounded-lg bg-slate-900 px-4 py-2 text-sm text-white"><EditableText value={props.submitLabel} onChange={(v) => onTextChange('submitLabel', v)} /></button>
        </div>
      </section>
    );
  }

  return (
    <section onClick={onSelect} className={`${clickable(selected)} bg-slate-50`}>
      <h2 className="text-xl font-semibold text-slate-900"><EditableText value={props.title} onChange={(v) => onTextChange('title', v)} /></h2>
      <p className="mt-2 text-slate-600"><EditableText value={props.note} onChange={(v) => onTextChange('note', v)} /></p>
      <button className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-sm text-white"><EditableText value={props.button} onChange={(v) => onTextChange('button', v)} /></button>
    </section>
  );
};

export const SchemaRenderer = ({ schema, selectedId, onSelect, onTextChange }: RendererProps) => {
  const page = schema.pages[0];

  return (
    <div className="space-y-4">
      {page.components.map((component) => (
        <ComponentView
          key={component.id}
          component={component}
          selected={selectedId === component.id}
          onSelect={() => onSelect(component.id)}
          onTextChange={(path, value) => onTextChange(component.id, path, value)}
        />
      ))}
    </div>
  );
};
