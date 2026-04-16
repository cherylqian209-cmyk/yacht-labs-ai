import React from 'react';

export function PageHeader({ title, description, actions }: { title: string; description: string; actions?: React.ReactNode }) {
  return (
    <header className="flex items-start justify-between gap-4">
      <div>
        <h1 className="font-mono text-sm uppercase tracking-widest text-white">{title}</h1>
        <p className="text-[10px] text-[#555] font-mono mt-1">{description}</p>
      </div>
      {actions}
    </header>
  );
}

export function SectionCard({
  children,
  className = '',
  ...props
}: React.HTMLAttributes<HTMLElement> & { children: React.ReactNode }) {
  return <section className={`bg-[#0a0a0a] border border-[#1a1a1a] rounded-xl p-5 ${className}`} {...props}>{children}</section>;
}

export function SubnavTabs<T extends string>({
  items,
  active,
  onChange,
}: {
  items: Array<{ id: T; label: string; description?: string; icon?: React.ReactNode }>;
  active: T;
  onChange: (id: T) => void;
}) {
  return (
    <nav className="tech-panel p-3 space-y-1" aria-label="Section navigation">
      {items.map((item) => {
        const isActive = item.id === active;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            className={`w-full text-left p-3 rounded-lg border transition-all ${
              isActive ? 'bg-[#111111] border-[#2c2c2c] text-white' : 'border-transparent hover:bg-[#0D0D0D] text-[#AAAAAA] hover:text-white'
            }`}
          >
            <div className="flex items-center gap-3 text-xs font-mono uppercase tracking-widest">
              {item.icon}
              {item.label}
            </div>
            {item.description ? <p className="text-[11px] text-[#666666] mt-2 leading-relaxed">{item.description}</p> : null}
          </button>
        );
      })}
    </nav>
  );
}

export function InfoTile({ label, value, valueClassName = 'text-white' }: { label: string; value: React.ReactNode; valueClassName?: string }) {
  return (
    <div className="p-5 bg-[#080808] border border-[#222222] rounded-lg">
      <p className="text-[10px] uppercase tracking-widest text-[#555555] font-mono">{label}</p>
      <p className={`mt-2 text-sm break-all ${valueClassName}`}>{value}</p>
    </div>
  );
}

export function ActionButton({
  children,
  variant = 'secondary',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'secondary' | 'danger' }) {
  const base = 'w-full px-4 py-2 rounded text-xs font-mono uppercase tracking-widest disabled:opacity-50';
  const theme = variant === 'danger'
    ? 'bg-[#1a0b0b] border border-[#3d1616] text-[#ff7777] hover:bg-[#2a1111]'
    : 'bg-[#111111] border border-[#2a2a2a] hover:bg-[#1B1B1B]';

  return (
    <button {...props} className={`${base} ${theme} ${props.className ?? ''}`}>
      {children}
    </button>
  );
}
