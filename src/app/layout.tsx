import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Yacht Labs Settings',
  description: 'Manage API keys, billing, and usage for Yacht Labs',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
