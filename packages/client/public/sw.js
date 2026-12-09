const CACHE_VERSION = 'emp-lms-v3';
const APP_SHELL_CACHE = `app-shell-${CACHE_VERSION}`;
const STATIC_CACHE = `static-${CACHE_VERSION}`;
const CURRENT_CACHES = new Set([APP_SHELL_CACHE, STATIC_CACHE]);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(APP_SHELL_CACHE)
      .then((cache) => cache.add(new Request('/index.html', { cache: 'reload' })))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys().catch(() => []);
    // Remove only this application's caches, including the old API cache.
    await Promise.all(keys
      .filter((key) => /^(app-shell|api|static)-emp-lms-v/.test(key) && !CURRENT_CACHES.has(key))
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  // Keep authenticated responses and uploaded learning content out of shared caches.
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/uploads/') || request.headers.has('Authorization')) return;

  if (request.mode === 'navigate') {
    event.respondWith(navigate(request));
  } else if (/^\/assets\/[^/]+-[\w-]{8,}\.(js|css|woff2?|png|jpe?g|svg|webp)$/.test(url.pathname)) {
    // Only production assets with content hashes can use cache-first fetching.
    event.respondWith(cacheAsset(request));
  }
});

async function navigate(request) {
  const cache = await caches.open(APP_SHELL_CACHE).catch(() => null);
  try {
    const response = await fetch(request);
    if (response.ok && response.headers.get('content-type')?.includes('text/html')) {
      // One canonical shell avoids accumulating route URLs and SSO query strings.
      await cache?.put('/index.html', response.clone()).catch(() => {});
    }
    return response;
  } catch {
    return await cache?.match('/index.html').catch(() => undefined) || offline();
  }
}

async function cacheAsset(request) {
  const cache = await caches.open(STATIC_CACHE).catch(() => null);
  const cached = await cache?.match(request).catch(() => undefined);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (response.ok && !response.headers.get('content-type')?.includes('text/html')) {
      await cache?.put(request, response.clone()).catch(() => {});
    }
    return response;
  } catch {
    return offline();
  }
}

function offline() {
  return new Response('Offline', { status: 503, statusText: 'Service Unavailable' });
}
