import { Logo } from '../Logo';

export function TopNav({ title = 'Yacht Labs' }: { title?: string }) {
  return (
    <header className="flex h-14 items-center justify-between border-b border-slate-200 bg-white px-5">
      <h1 className="flex items-center gap-2 text-sm font-semibold tracking-wide text-slate-900">
        <Logo size={16} />
        {title}
      </h1>
      <div className="text-xs text-slate-500">Generator Scaffold</div>
    </header>
  );
}
