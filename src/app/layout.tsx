import type { Metadata } from 'next';
// Import the main stylesheet which carries Tailwind v4 + design tokens.
// PostCSS processes the `@import "tailwindcss"` directive.
import '../index.css';

export const metadata: Metadata = {
  title: 'Yacht Labs',
  description: 'Ship your next product in minutes.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="icon" type="image/png" href="/favicon.png" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
      </head>
      <body>{children}</body>
    </html>
  );
}
