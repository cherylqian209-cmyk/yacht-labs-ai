export function EmptyState({ title = 'No data yet', description = 'Create your first record to continue.' }: { title?: string; description?: string }) {
  return (
    <section className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center">
      <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 text-sm text-slate-600">{description}</p>
    </section>
  );
}
