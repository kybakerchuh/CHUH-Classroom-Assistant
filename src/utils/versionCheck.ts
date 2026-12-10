const RELOAD_GUARD_KEY = 'chuh_reloaded_build_id';
const PRELOAD_RELOAD_TS_KEY = 'chuh_preload_reload_ts';
const CHECK_THROTTLE_MS = 15_000;
const POLL_INTERVAL_MS = 60_000;

let initialized = false;
let lastCheckedAt = 0;
let isChecking = false;

interface VersionManifest {
  buildId?: string;
  builtAt?: string;
}

function getVersionManifestUrl(): string {
  try {
    if (import.meta.url.includes('/assets/')) {
      const url = new URL('../version.json', import.meta.url);
      url.searchParams.set('cb', `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
      return url.toString();
    }
  } catch {
    // Fallback below
  }
  const fallback = new URL('./version.json', document.baseURI);
  fallback.searchParams.set('cb', `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
  return fallback.toString();
}

async function clearBrowserCaches(): Promise<void> {
  try {
    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.allSettled(registrations.map((reg) => reg.unregister()));
    }
  } catch {
    // Ignore unsupported environments
  }

  try {
    if ('caches' in window) {
      const keys = await window.caches.keys();
      await Promise.allSettled(keys.map((key) => window.caches.delete(key)));
    }
  } catch {
    // Ignore storage access errors
  }
}

function cleanCacheBustParamIfCurrent(): void {
  try {
    const currentUrl = new URL(window.location.href);
    const urlVersion = currentUrl.searchParams.get('_v');
    if (urlVersion && urlVersion === __APP_BUILD_ID__) {
      currentUrl.searchParams.delete('_v');
      window.history.replaceState(null, '', currentUrl.toString());
    }
  } catch {
    // Ignore malformed URLs
  }
}

async function reloadWithFreshVersion(targetBuildId: string): Promise<void> {
  try {
    if (window.sessionStorage.getItem(RELOAD_GUARD_KEY) === targetBuildId) {
      return;
    }
    window.sessionStorage.setItem(RELOAD_GUARD_KEY, targetBuildId);
  } catch {
    // Ignore sessionStorage failures
  }

  await clearBrowserCaches();

  const nextUrl = new URL(window.location.href);
  nextUrl.searchParams.set('_v', targetBuildId);
  window.location.replace(nextUrl.toString());
}

async function checkForLatestVersion(reason: 'startup' | 'pageshow' | 'visibility' | 'poll'): Promise<void> {
  if (import.meta.env.DEV || isChecking) return;

  const now = Date.now();
  if (reason !== 'startup' && reason !== 'pageshow' && now - lastCheckedAt < CHECK_THROTTLE_MS) {
    return;
  }

  // Never interrupt an active whiteboard presentation during background polls or tab switches.
  // Explicit manual refreshes ("startup") and bfcache restores ("pageshow") always update immediately.
  if (
    (reason === 'visibility' || reason === 'poll') &&
    document.body?.dataset?.projectorActive === 'true'
  ) {
    return;
  }

  isChecking = true;
  lastCheckedAt = now;

  try {
    const res = await fetch(getVersionManifestUrl(), {
      method: 'GET',
      cache: 'no-store',
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        Pragma: 'no-cache',
      },
    });
    if (!res.ok) return;

    const data = (await res.json()) as VersionManifest;
    if (typeof data?.buildId === 'string' && data.buildId && data.buildId !== __APP_BUILD_ID__) {
      await reloadWithFreshVersion(data.buildId);
    }
  } catch {
    // Ignore transient offline or network errors
  } finally {
    isChecking = false;
  }
}

export function initVersionAutoRefresh(): void {
  if (initialized || import.meta.env.DEV || typeof window === 'undefined') {
    return;
  }
  initialized = true;

  cleanCacheBustParamIfCurrent();
  void checkForLatestVersion('startup');

  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      void checkForLatestVersion('pageshow');
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      void checkForLatestVersion('visibility');
    }
  });

  window.addEventListener('vite:preloadError', (event) => {
    try {
      const lastPreloadReload = Number(window.sessionStorage.getItem(PRELOAD_RELOAD_TS_KEY) || '0');
      if (Date.now() - lastPreloadReload < 30_000) {
        return;
      }
      window.sessionStorage.setItem(PRELOAD_RELOAD_TS_KEY, String(Date.now()));
    } catch {
      // Ignore storage errors
    }
    event.preventDefault();
    void reloadWithFreshVersion(`chunk-${Date.now().toString(36)}`);
  });

  window.setInterval(() => {
    if (document.visibilityState === 'visible') {
      void checkForLatestVersion('poll');
    }
  }, POLL_INTERVAL_MS);
}
