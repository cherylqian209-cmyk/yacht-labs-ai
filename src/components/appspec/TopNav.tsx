import Link from 'next/link';
import { Logo } from '../Logo';

export function TopNav({ navigation }: { navigation: Array<{ label: string; path: string }> }) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <nav className="mx-auto flex max-w-6xl items-center gap-3 p-4">
        <Link href="/" className="mr-2 flex items-center gap-2 text-sm font-semibold tracking-wide text-slate-900">
          <Logo size={16} />
          Yacht Labs
        </Link>
        {navigation.map((item) => (
          <Link key={item.path} href={item.path} className="rounded-md px-3 py-2 text-sm text-slate-700 hover:bg-slate-100">
            {item.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
