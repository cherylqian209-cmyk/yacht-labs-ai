import Link from 'next/link';
import { Logo } from '../Logo';
import { SidebarNav } from './SidebarNav';
import { TopNav } from './TopNav';

interface AppShellProps {
  mode: 'sidebar' | 'topnav';
  navigation: Array<{ label: string; path: string }>;
  children: React.ReactNode;
}

export function AppShell({ mode, navigation, children }: AppShellProps) {
  if (mode === 'topnav') {
    return (
      <div className="min-h-screen bg-slate-50">
        <TopNav navigation={navigation} />
        <main className="mx-auto max-w-6xl p-6">{children}</main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 md:grid md:grid-cols-[240px_1fr]">
      <aside className="border-r border-slate-200 bg-white p-4">
        <Link href="/" className="mb-6 flex items-center gap-2 text-sm font-semibold tracking-wide text-slate-700">
          <Logo size={16} />
          Yacht Labs
        </Link>
        <SidebarNav navigation={navigation} />
      </aside>
      <main className="p-6">{children}</main>
    </div>
  );
}
