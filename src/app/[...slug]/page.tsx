import ClientApp from '../../ClientApp';

/**
 * Catch-all — any path that doesn't match a specific Next.js page file
 * (e.g. /studio/think, /gallery, /blog/:slug, /pub/:id) falls here.
 * React Router inside ClientApp reads window.location and renders the
 * correct component for the current path.
 */
export default function CatchAllPage() {
  return <ClientApp />;
}
