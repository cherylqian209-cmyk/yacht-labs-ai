export function EmptyState({ title, description, actionLabel }: { title: string; description: string; actionLabel: string }) {
  return (
    <section className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center">
      <h2 className="text-lg font-medium text-slate-900">{title}</h2>
      <p className="mt-2 text-sm text-slate-600">{description}</p>
      <button type="button" className="mt-4 rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-800">
        {actionLabel}
      </button>
    </section>
  );
}
