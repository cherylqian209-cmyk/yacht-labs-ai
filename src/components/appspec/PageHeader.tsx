export function PageHeader({ title, description, ctaLabel }: { title: string; description: string; ctaLabel: string }) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>
        <p className="mt-1 text-sm text-slate-600">{description}</p>
      </div>
      <button type="button" className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white">
        {ctaLabel}
      </button>
    </header>
  );
}
