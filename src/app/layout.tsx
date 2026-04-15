import type { Metadata } from 'next';
// Import the main stylesheet which carries Tailwind v4 + design tokens.
// PostCSS (@tailwindcss/postcss) processes the `@import "tailwindcss"` directive.
import '../index.css';

export const metadata: Metadata = {
  title: 'Yacht Labs',
  description: 'Ship your next product in minutes.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
