export function MetricCard({ label = 'Metric', value = '0', delta = '+0%' }: { label?: string; value?: string; delta?: string }) {
  return (
    <article className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-slate-900">{value}</p>
      <p className="mt-1 text-xs text-emerald-600">{delta}</p>
    </article>
  );
}
