// Build two releases into separate directories, then pass their paths here.
// PWA_BROWSER=webkit tests WebKit; PWA_CHANNEL=chrome uses system Chrome.
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { resolve, extname } from 'node:path'
import { chromium, webkit, devices } from 'playwright'

const [before, after] = process.argv.slice(2).map(value => resolve(value))
assert(before && after, 'Pass two built release directories')
const first = JSON.parse(await readFile(resolve(before, 'release.json'), 'utf8'))
const second = JSON.parse(await readFile(resolve(after, 'release.json'), 'utf8'))
assert.notEqual(first.version, second.version)
let root = before
let serverAvailable = true
const types = { '.js': 'application/javascript', '.json': 'application/json', '.html': 'text/html', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' }
const server = createServer(async (request, response) => {
  if (!serverAvailable) { response.destroy(); return }
  const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname)
  try {
    const file = path.startsWith('/challenge/') || !extname(path) ? 'index.html' : path.slice(1)
    response.setHeader('Content-Type', types[extname(file)] ?? 'application/octet-stream')
    response.setHeader('Cache-Control', 'no-store')
    response.end(await readFile(resolve(root, file)))
  } catch { response.writeHead(404); response.end('Not found') }
})
await new Promise(done => server.listen(0, '127.0.0.1', done))
const origin = 'http://127.0.0.1:' + server.address().port
const engine = process.env.PWA_BROWSER === 'webkit' ? webkit : chromium
let browser
try {
  browser = await engine.launch({ channel: process.env.PWA_CHANNEL })
  const context = await browser.newContext(devices['iPhone 13'])
  let page = await context.newPage()
  const active = () => page.evaluate(() => new URL(navigator.serviceWorker.controller.scriptURL).pathname)
  const challenge = '/challenge/b1-00_p00i1.p00n0.p10i2.p10n0'
  await page.goto(origin + challenge)
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  assert.equal(await active(), first.worker)
  // Save one move without solving the puzzle, then keep a second window open.
  await page.getByRole('group', { name: 'Puzzle board' }).getByRole('button').first().click()
  await page.getByRole('dialog').getByRole('button', { name: 'Square', exact: true }).click()
  const savedRuns = await page.evaluate(() => Object.fromEntries(Object.keys(localStorage)
    .filter(key => key.startsWith('schrodingers_shapes_run_')).map(key => [key, localStorage.getItem(key)])))
  assert(Object.values(savedRuns).some(raw => JSON.parse(raw).moves.length === 1))
  const other = await context.newPage()
  await other.goto(origin + '/notebook')
  await other.waitForFunction(() => navigator.serviceWorker.controller !== null)
  root = after
  // Reconnection triggers an automatic install with no player interaction.
  await Promise.all([
    page.waitForEvent('load'),
    other.waitForEvent('load'),
    (async () => { await context.setOffline(true); await context.setOffline(false) })(),
  ])
  for (const window of [page, other]) {
    await window.waitForFunction(worker => navigator.serviceWorker.controller?.scriptURL.endsWith(worker), second.worker)
    assert.equal(await window.getByRole('button', { name: /Later|Skip|Update and restart|Update available/ }).count(), 0)
  }
  assert.equal(new URL(page.url()).pathname, challenge)
  assert.equal(new URL(other.url()).pathname, '/notebook')
  await page.getByRole('group', { name: 'Puzzle board' }).waitFor()
  assert.equal(await active(), second.worker)
  const moves = await page.evaluate(() => Object.keys(localStorage)
    .filter(key => key.startsWith('schrodingers_shapes_run_'))
    .map(key => JSON.parse(localStorage.getItem(key)).moves))
  assert(moves.some(history => history.length === 1 && history[0].shape === 1), 'Saved square placement survives the automatic restart')
  await other.close()
  const offlineCopy = await page.evaluate(async () => {
    const keys = await caches.keys()
    const registration = await navigator.serviceWorker.getRegistration()
    return { keys, active: registration?.active?.scriptURL, state: registration?.active?.state,
      shells: await Promise.all(keys.map(async key => !!(await (await caches.open(key)).match('/index.html')))) }
  })
  assert(offlineCopy.keys.includes('shapes-release-' + second.version))
  assert(offlineCopy.shells.every(Boolean))
  // Make the server unreachable instead of using WebKit's offline emulation,
  // which can reject a cold navigation before dispatching to its worker.
  serverAvailable = false
  await page.close()
  page = await context.newPage()
  await page.goto(origin + '/game')
  await page.getByRole('group', { name: 'Puzzle board' }).waitFor()
  assert.equal(await active(), second.worker)
  console.log('Verified automatic detection, installation, restart of all open windows, saved moves, no skip controls, and offline restart.')
} finally {
  await browser?.close()
  await new Promise(done => server.close(done))
}
