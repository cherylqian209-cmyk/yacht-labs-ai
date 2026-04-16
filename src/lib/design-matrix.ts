export type DesignMode = 'stripe' | 'linear' | 'notion';

export interface DesignTokens {
  spacing: {
    page: string;
    section: string;
    card: string;
    stack: string;
  };
  density: {
    tableRow: string;
    control: string;
  };
  typography: {
    pageTitle: string;
    sectionTitle: string;
    body: string;
    label: string;
    metric: string;
  };
  layout: {
    container: string;
    section: string;
  };
  cardStyle: string;
  tableStyle: {
    container: string;
    headerRow: string;
    headerCell: string;
    row: string;
    cell: string;
  };
  buttonStyle: {
    primary: string;
    secondary: string;
  };
  tone: {
    page: string;
    surface: string;
    muted: string;
    border: string;
  };
}

const DESIGN_MATRIX: Record<DesignMode, DesignTokens> = {
  stripe: {
    spacing: { page: 'px-8 py-8', section: 'mb-6', card: 'p-5', stack: 'space-y-5' },
    density: { tableRow: 'py-3.5', control: 'py-2.5' },
    typography: {
      pageTitle: 'text-2xl font-semibold tracking-tight',
      sectionTitle: 'text-lg font-semibold',
      body: 'text-sm leading-relaxed',
      label: 'text-xs font-semibold uppercase tracking-wide',
      metric: 'text-2xl font-bold tracking-tight',
    },
    layout: { container: 'max-w-6xl mx-auto', section: 'rounded-2xl border border-gray-100 bg-white shadow-sm' },
    cardStyle: 'rounded-2xl border border-gray-100 bg-white shadow-sm',
    tableStyle: {
      container: 'rounded-2xl border border-gray-100 bg-white shadow-sm overflow-hidden',
      headerRow: 'border-b border-gray-100 bg-gray-50',
      headerCell: 'px-6 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500',
      row: 'border-b border-gray-100 hover:bg-gray-50/70',
      cell: 'px-6 text-sm text-gray-700',
    },
    buttonStyle: {
      primary: 'inline-flex items-center gap-2 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 px-4 py-2 text-sm font-medium',
      secondary: 'inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 px-4 py-2 text-sm font-medium',
    },
    tone: { page: 'bg-gray-50', surface: 'bg-white', muted: 'text-gray-500', border: 'border-gray-100' },
  },
  linear: {
    spacing: { page: 'px-10 py-10', section: 'mb-8', card: 'p-6', stack: 'space-y-6' },
    density: { tableRow: 'py-4', control: 'py-3' },
    typography: {
      pageTitle: 'text-3xl font-bold tracking-tight',
      sectionTitle: 'text-xl font-semibold',
      body: 'text-[15px] leading-7',
      label: 'text-xs font-semibold uppercase tracking-[0.16em]',
      metric: 'text-3xl font-bold tracking-tight',
    },
    layout: { container: 'max-w-7xl mx-auto', section: 'rounded-3xl border border-slate-200 bg-white shadow-[0_8px_32px_rgba(15,23,42,0.08)]' },
    cardStyle: 'rounded-3xl border border-slate-200 bg-white shadow-[0_8px_32px_rgba(15,23,42,0.08)]',
    tableStyle: {
      container: 'rounded-3xl border border-slate-200 bg-white shadow-[0_8px_32px_rgba(15,23,42,0.08)] overflow-hidden',
      headerRow: 'border-b border-slate-200 bg-slate-50',
      headerCell: 'px-7 py-3 text-left text-xs font-semibold uppercase tracking-[0.14em] text-slate-500',
      row: 'border-b border-slate-100 hover:bg-slate-50',
      cell: 'px-7 text-sm text-slate-700',
    },
    buttonStyle: {
      primary: 'inline-flex items-center gap-2 rounded-2xl bg-slate-900 text-white hover:bg-slate-800 px-5 py-2.5 text-sm font-semibold',
      secondary: 'inline-flex items-center gap-2 rounded-2xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 px-5 py-2.5 text-sm font-semibold',
    },
    tone: { page: 'bg-slate-100', surface: 'bg-white', muted: 'text-slate-500', border: 'border-slate-200' },
  },
  notion: {
    spacing: { page: 'px-6 py-6', section: 'mb-4', card: 'p-4', stack: 'space-y-4' },
    density: { tableRow: 'py-2.5', control: 'py-2' },
    typography: {
      pageTitle: 'text-[28px] font-semibold',
      sectionTitle: 'text-base font-semibold',
      body: 'text-sm leading-6',
      label: 'text-[11px] font-medium uppercase tracking-wide',
      metric: 'text-[28px] font-semibold',
    },
    layout: { container: 'max-w-5xl mx-auto', section: 'rounded-xl border border-zinc-200 bg-white' },
    cardStyle: 'rounded-xl border border-zinc-200 bg-white',
    tableStyle: {
      container: 'rounded-xl border border-zinc-200 bg-white overflow-hidden',
      headerRow: 'border-b border-zinc-200 bg-zinc-50',
      headerCell: 'px-4 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-zinc-500',
      row: 'border-b border-zinc-100 hover:bg-zinc-50',
      cell: 'px-4 text-sm text-zinc-700',
    },
    buttonStyle: {
      primary: 'inline-flex items-center gap-2 rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 px-3 py-2 text-xs font-semibold',
      secondary: 'inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 px-3 py-2 text-xs font-semibold',
    },
    tone: { page: 'bg-[#fbfbfa]', surface: 'bg-white', muted: 'text-zinc-500', border: 'border-zinc-200' },
  },
};

export const normalizeDesignMode = (mode: unknown): DesignMode => {
  if (mode === 'stripe' || mode === 'linear' || mode === 'notion') return mode;
  return 'stripe';
};

export const getDesign = (mode: unknown): DesignTokens => DESIGN_MATRIX[normalizeDesignMode(mode)];
