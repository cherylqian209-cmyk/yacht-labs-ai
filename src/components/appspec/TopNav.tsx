import Link from 'next/link';

export function TopNav({ navigation }: { navigation: Array<{ label: string; path: string }> }) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <nav className="mx-auto flex max-w-6xl items-center gap-3 p-4">
        {navigation.map((item) => (
          <Link key={item.path} href={item.path} className="rounded-md px-3 py-2 text-sm text-slate-700 hover:bg-slate-100">
            {item.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
