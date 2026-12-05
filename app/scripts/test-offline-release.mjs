// Run after npm run build: node scripts/test-offline-release.mjs [dist-directory]
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { runInNewContext } from 'node:vm'

const dist = process.argv[2] ?? fileURLToPath(new URL('../dist/', import.meta.url))
const origin = 'https://shapes.example'
const worker = await readFile(resolve(dist, 'sw.js'), 'utf8')
const release = JSON.parse(await readFile(resolve(dist, 'release.json'), 'utf8'))
assert.match(release.version, /^[a-f0-9]{20}$/)
assert.equal(release.worker, '/sw-' + release.version + '.js')
assert.equal(await readFile(resolve(dist, release.worker.slice(1)), 'utf8'), worker)
const handlers = {}
const storage = new Map()
const navigated = []
const windows = ['current', 'playing'].map(id => ({
  id, url: origin + '/game?window=' + id,
  navigate: async url => { assert(claimed); navigated.push(url) },
}))
let claimed = false
let activated = false
let online = true
let corruptPath
let releaseName
const pathFor = value => new URL(value, origin).pathname

async function openCache(name) {
  let values = storage.get(name)
  if (!values) storage.set(name, values = new Map())
  return {
    async addAll(requests) {
      const responses = await Promise.all(requests.map(async request => {
        assert(online)
        assert.equal(request.cache, 'reload')
        const path = pathFor(request.url)
        const data = await readFile(resolve(dist, '.' + path))
        if (path === corruptPath) data[0] ^= 1
        assert.equal('sha256-' + createHash('sha256').update(data).digest('base64'), request.integrity, path)
        return [path, data]
      }))
      for (const [path, data] of responses) values.set(path, data)
      releaseName = name
    },
    match: path => values.get(pathFor(path)),
  }
}
runInNewContext(worker, {
  URL,
  Request: class extends Request { constructor(input, init) { super(new URL(input, origin), init) } },
  fetch: () => { throw Error('Unexpected network request') },
  caches: {
    open: openCache,
    keys: async () => Array.from(storage.keys()),
    delete: async name => storage.delete(name),
  },
  self: {
    addEventListener: (type, callback) => { handlers[type] = callback },
    location: { origin },
    clients: { claim: async () => { claimed = true }, matchAll: async () => windows },
    skipWaiting: async () => { activated = true },
  },
})
function lifetime(type, init = {}) {
  let operation
  handlers[type]({ ...init, waitUntil(result) { operation = result } })
  return operation
}
function get(path, mode = 'cors', method = 'GET') {
  let response
  handlers.fetch({
    request: { url: new URL(path, origin).href, method, mode },
    respondWith(result) { response = result },
  })
  return response
}

storage.set('shapes-release-old', new Map())
storage.set('another-app', new Map())
corruptPath = '/index.html'
await assert.rejects(lifetime('install'))
assert.equal(activated, false)
assert(storage.has('shapes-release-old'))
assert([...storage.values()].every(cache => !cache.size))
corruptPath = undefined
await lifetime('install')
assert.equal(activated, true)
const saved = storage.get(releaseName)
assert(!saved.has('/release.json'), 'Update discovery must use the network, not an old release cache')
online = false
const shell = saved.get('/index.html')
assert(shell)
for (const path of ['/game', '/challenge/v1-example?shared=1', '/notebook', '/tutorial']) {
  assert.deepEqual(await get(path, 'navigate'), shell)
}
const manifest = JSON.parse((await get('/site.webmanifest')).toString())
assert.equal(manifest.display, 'standalone')
assert.equal(manifest.start_url, '/')
for (const icon of manifest.icons) assert(await get(icon.src))
for (const file of await readdir(resolve(dist, 'assets'), { recursive: true })) {
  if (/\.(js|css|wasm|webp|json)$/.test(file)) assert(saved.has('/assets/' + file), file)
}
// Verify public dependencies independently, including each @font-face URL.
for (const [path, data] of saved) {
  if (!/\.(css|html|js|webmanifest)$/.test(path)) continue
  const content = data.toString()
  const deps = [
    ...content.matchAll(/(?:href|src)="([^"#]+)"/g),
    ...content.matchAll(/url\(\s*["']?([^)'"]+)["']?\s*\)/g),
    ...content.matchAll(/["'](\/(?:art|fonts|assets)\/[^"'?#\s]+\.(?:png|jpe?g|svg|webp|woff2?|ttf|js|css|wasm|json))["']/g),
  ]
  for (const [, ref] of deps) {
    if (!ref || ref.includes('${') || /^[#a-z]+:|^#|^\/\//i.test(ref)) continue
    const url = new URL(ref.trim(), origin + path)
    if (/\.(?:png|ico|jpe?g|svg|webp|woff2?|ttf|js|css|webmanifest|wasm|json)$/.test(url.pathname)) {
      assert(saved.has(url.pathname), path + ' depends on uncached ' + url.pathname)
    }
  }
}
for (const path of saved.keys()) assert.deepEqual(await get(path), saved.get(path))
assert.equal(get('/.netlify/functions/lab-events', 'navigate'), undefined)
assert.equal(get('/game', 'cors', 'POST'), undefined)
assert.equal(get('https://example.com/game', 'navigate'), undefined)

await lifetime('activate')
assert(claimed)
assert(storage.has(releaseName))
assert(!storage.has('shapes-release-old'))
assert(storage.has('another-app'))
assert.deepEqual(navigated, windows.map(client => client.url))
// With no previous release, activation prepares offline play without a restart.
navigated.length = 0
await lifetime('activate')
assert.deepEqual(navigated, [])
const bytes = [...saved.values()].reduce((total, value) => total + value.length, 0)
console.log('Offline release verified:', saved.size, 'files,', bytes, 'bytes; deep links, integrity and automatic multi-window update passed.')
