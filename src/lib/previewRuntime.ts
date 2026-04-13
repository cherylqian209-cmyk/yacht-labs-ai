export type PreviewNavigationAction = 'ignore' | 'external' | 'blocked-internal';

export const classifyPreviewNavigation = (href: string, baseUrl = 'https://preview.yacht-labs.local'): PreviewNavigationAction => {
  const raw = (href || '').trim();
  if (!raw || raw === '#' || raw.startsWith('#')) return 'ignore';
  if (/^javascript:/i.test(raw)) return 'ignore';

  try {
    const url = new URL(raw, baseUrl);
    const isExternal = /^https?:$/i.test(url.protocol) && url.origin !== new URL(baseUrl).origin;
    if (isExternal) return 'external';
    return 'blocked-internal';
  } catch {
    return 'blocked-internal';
  }
};

const PREVIEW_GUARD_SCRIPT = `<script id="yacht-preview-guard">
(() => {
  const root = document.documentElement || document.body;
  const safeStorageFactory = (kind) => {
    const readStore = () => {
      try {
        return window[kind];
      } catch {
        return null;
      }
    };

    return {
      getItem(key) {
        try {
          const store = readStore();
          if (!store) return null;
          return store.getItem(key);
        } catch {
          return null;
        }
      },
      setItem(key, value) {
        try {
          const store = readStore();
          if (!store) return false;
          store.setItem(key, value);
          return true;
        } catch {
          return false;
        }
      },
      removeItem(key) {
        try {
          const store = readStore();
          if (!store) return false;
          store.removeItem(key);
          return true;
        } catch {
          return false;
        }
      },
      clear() {
        try {
          const store = readStore();
          if (!store) return false;
          store.clear();
          return true;
        } catch {
          return false;
        }
      }
    };
  };

  window.__ylSafeStorage = {
    local: safeStorageFactory('localStorage'),
    session: safeStorageFactory('sessionStorage')
  };

  const renderPreviewError = (message) => {
    try {
      const existing = document.getElementById('yl-preview-runtime-error');
      if (existing) existing.remove();
      const panel = document.createElement('aside');
      panel.id = 'yl-preview-runtime-error';
      panel.setAttribute('role', 'status');
      panel.style.cssText = 'position:fixed;bottom:12px;left:12px;right:12px;z-index:2147483647;background:#111827;color:#f9fafb;border:1px solid #374151;border-radius:12px;padding:10px 12px;font:500 12px/1.4 Inter,system-ui,sans-serif;box-shadow:0 12px 30px rgba(0,0,0,.35)';
      panel.textContent = 'Preview recovered from runtime error: ' + message;
      (document.body || root).appendChild(panel);
    } catch {}
  };

  const report = (type, payload) => {
    try {
      window.parent.postMessage({ type, payload }, '*');
    } catch {}
  };

  window.addEventListener('error', (event) => {
    renderPreviewError(event.message || 'Unknown runtime error');
    report('YL_PREVIEW_RUNTIME_ERROR', { message: event.message || 'Unknown runtime error' });
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    const message = typeof reason === 'string' ? reason : reason?.message || 'Unhandled promise rejection';
    renderPreviewError(message);
    report('YL_PREVIEW_RUNTIME_REJECTION', { message });
  });

  const isExternalHref = (href) => {
    try {
      const url = new URL(href, window.location.href);
      return /^https?:$/i.test(url.protocol) && url.origin !== window.location.origin;
    } catch {
      return false;
    }
  };

  document.addEventListener('click', (event) => {
    const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null;
    if (!anchor) return;
    const href = (anchor.getAttribute('href') || '').trim();

    if (!href || href === '#' || href.startsWith('#') || /^javascript:/i.test(href)) {
      event.preventDefault();
      return;
    }

    if (isExternalHref(href)) {
      event.preventDefault();
      window.open(new URL(href, window.location.href).toString(), '_blank', 'noopener,noreferrer');
      return;
    }

    event.preventDefault();
    report('YL_PREVIEW_NAVIGATION_BLOCKED', { href });
  }, true);
})();
</script>`;

export const createPreviewSrcDoc = (html: string): string => {
  const source = (html || '').trim();
  if (!source) return source;
  if (/yacht-preview-guard/.test(source)) return source;

  if (/<head[^>]*>/i.test(source)) {
    return source.replace(/<head([^>]*)>/i, `<head$1>${PREVIEW_GUARD_SCRIPT}`);
  }
  if (/<body[^>]*>/i.test(source)) {
    return source.replace(/<body([^>]*)>/i, `<body$1>${PREVIEW_GUARD_SCRIPT}`);
  }

  return `<!doctype html><html><head>${PREVIEW_GUARD_SCRIPT}</head><body>${source}</body></html>`;
};
