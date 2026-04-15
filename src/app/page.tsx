import Link from 'next/link';

export default function LandingPage() {
  return (
    <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24 }}>
      <section style={{ maxWidth: 760, width: '100%', border: '1px solid #1f2638', borderRadius: 16, padding: 28, background: '#101523' }}>
        <h1 style={{ marginTop: 0 }}>Yacht Labs</h1>
        <p style={{ color: '#93a0be' }}>
          Production-ready account settings with API key management, Stripe billing, and usage tracking.
        </p>
        <Link href="/settings" style={{ display: 'inline-flex', padding: '10px 14px', background: '#7c8cff', borderRadius: 10, color: '#0a0d18', fontWeight: 700 }}>
          Open Settings
        </Link>
      </section>
    </main>
  );
}
