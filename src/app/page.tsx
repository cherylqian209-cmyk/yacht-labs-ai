import ClientApp from '../ClientApp';

/**
 * Root page — delegates entirely to the React Router SPA.
 * ClientApp uses `dynamic(..., { ssr: false })` so BrowserRouter only
 * runs in the browser, never during server rendering.
 */
export default function Page() {
  return <ClientApp />;
}
