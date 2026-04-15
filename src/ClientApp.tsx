'use client';

/**
 * ClientApp — bridges Next.js (App Router) to the full Vite/React Router SPA.
 *
 * BrowserRouter relies on `window.history` / `window.location`, so it must
 * never run during server-side rendering.  `ssr: false` guarantees that: the
 * component is only evaluated in the browser.
 *
 * Every route that Next.js doesn't own a specific page file for falls through
 * to the catch-all at src/app/[...slug]/page.tsx, which renders this wrapper,
 * letting React Router handle client-side navigation as normal.
 */

import dynamic from 'next/dynamic';

const App = dynamic(() => import('./App'), {
  ssr: false,
  loading: () => (
    <div
      style={{
        minHeight: '100vh',
        background: '#050505',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          width: 32,
          height: 32,
          borderRadius: '50%',
          border: '2px solid #222222',
          borderTopColor: '#ffffff',
          animation: 'yl-spin 1s linear infinite',
        }}
      />
      {/* Inline keyframe — avoids needing a separate stylesheet just for the loader */}
      <style>{`@keyframes yl-spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  ),
});

export default function ClientApp() {
  return <App />;
}
