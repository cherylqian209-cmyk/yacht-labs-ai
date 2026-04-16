import Link from 'next/link';

export function SidebarNav({ navigation }: { navigation: Array<{ label: string; path: string }> }) {
  return (
    <nav className="space-y-1">
      {navigation.map((item) => (
        <Link key={item.path} href={item.path} className="block rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-100">
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
