import Link from 'next/link';
import { Logo } from '../Logo';

export interface SidebarNavItem {
  label: string;
  href: string;
}

export function SidebarNav({ items }: { items: SidebarNavItem[] }) {
  return (
    <aside className="w-64 border-r border-slate-200 bg-white p-4">
      <div className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3 text-sm font-semibold tracking-wide text-slate-900">
        <Logo size={16} />
        Yacht Labs
      </div>
      <nav className="space-y-2">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="block rounded-md px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </aside>
  );
}
