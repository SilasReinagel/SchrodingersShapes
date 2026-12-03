// These two values are filled by the Vite production build.
const cacheName = '__RELEASE_CACHE__'
const files = /*__RELEASE_FILES__*/ []
const paths = new Set(files.map(([path]) => path))

self.addEventListener('install', event => {
  // addAll commits only after the whole release has downloaded. Integrity
  // checks prevent a deploy during installation from creating a mixed build.
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll(files.map(([url, integrity]) => new Request(url, { cache: 'reload', integrity })))
  ))
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    await self.clients.claim()
    const keys = await caches.keys()
    await Promise.all(keys
      .filter(key => key.startsWith('shapes-release-') && key !== cacheName)
      .map(key => caches.delete(key)))
  })())
})

self.addEventListener('message', event => {
  if (event.data !== 'apply-update' || !event.source?.id) return
  event.waitUntil((async () => {
    // A waiting worker can see clients of the previous release. An explicit
    // update here must never replace assets beneath a game in another tab.
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    if (windows.some(client => client.id !== event.source.id)) {
      event.source.postMessage('update-other-windows')
      return
    }
    await self.skipWaiting()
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
