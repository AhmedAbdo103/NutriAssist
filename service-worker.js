/* Nasaq PWA service worker.
   Cache only the static app shell and same-origin assets. Never cache API responses,
   license activation responses, or user/patient records from network requests. */
const VERSION = 'nasaq-iphone-pwa-v1';
const BASE = new URL('./', self.location.href);
const SHELL = [
  new URL('./', BASE).href,
  new URL('./manifest.webmanifest', BASE).href,
  new URL('./assets/icon-192.png', BASE).href,
  new URL('./assets/icon-512.png', BASE).href,
  new URL('./assets/apple-touch-icon.png', BASE).href,
  new URL('./motion-config.js', BASE).href,
  new URL('./tailwind.css', BASE).href,
  new URL('./lucide.js', BASE).href
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await cache.addAll(SHELL);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('nasaq-') && key !== VERSION).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // HTML entry: network-first so published updates appear, cached copy keeps app launch available offline.
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(VERSION);
      try {
        const response = await fetch(request);
        if (response && response.ok) await cache.put(new URL('./', BASE).href, response.clone());
        return response;
      } catch (_) {
        return (await cache.match(new URL('./', BASE).href)) || Response.error();
      }
    })());
    return;
  }

  // Cache-first for same-origin static files only; avoid query-bearing/dynamic endpoints.
  if (url.search || /\/(api|auth|license|activate|renew|sync)(\/|$)/i.test(url.pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const cached = await cache.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response && response.ok && response.type === 'basic') await cache.put(request, response.clone());
      return response;
    } catch (_) {
      return Response.error();
    }
  })());
});
