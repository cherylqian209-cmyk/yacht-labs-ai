export function MetricCard({ label, value, trend }: { label: string; value: string; trend: string }) {
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-slate-900">{value}</p>
      <p className="mt-1 text-xs text-emerald-600">{trend}</p>
    </article>
  );
}
