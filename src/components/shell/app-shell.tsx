import type { ReactNode } from 'react';
import { SidebarNav, type SidebarNavItem } from './sidebar-nav';
import { TopNav } from './top-nav';

export function AppShell({ navItems, children }: { navItems: SidebarNavItem[]; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <TopNav />
      <div className="flex min-h-[calc(100vh-3.5rem)]">
        <SidebarNav items={navItems} />
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
