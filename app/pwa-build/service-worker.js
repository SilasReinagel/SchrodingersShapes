// These two values are filled by the Vite production build.
const cacheName = '__RELEASE_CACHE__'
const files = /*__RELEASE_FILES__*/ []
const paths = new Set(files.map(([path]) => path))

self.addEventListener('install', event => {
  // addAll commits only after the whole release has downloaded. Integrity
  // checks prevent a deploy during installation from creating a mixed build.
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName)
    await cache.addAll(files.map(([url, integrity]) => new Request(url, { cache: 'reload', integrity })))
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    const previous = keys.filter(key => key.startsWith('shapes-release-') && key !== cacheName)
    await Promise.all(previous.map(key => caches.delete(key)))
    await self.clients.claim()
    if (previous.length) {
      const windows = await self.clients.matchAll({ type: 'window' })
      // Start all navigations, including older clients that do not listen for
      // controller changes. Do not await them: their fetches await activation.
      for (const client of windows) void client.navigate(client.url).catch(() => {})
    }
  })())
})

self.addEventListener('fetch', event => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/.netlify/') || url.pathname.startsWith('/api/')) return
  const path = paths.has(url.pathname) ? url.pathname : request.mode === 'navigate' ? '/index.html' : null
  if (!path) return
  event.respondWith((async () => {
    const cached = await (await caches.open(cacheName)).match(path)
    return cached ?? fetch(request)
  })())
})
