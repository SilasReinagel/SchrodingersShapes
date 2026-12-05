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
    const file = extname(path) ? path.slice(1) : 'index.html'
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
  await page.goto(origin + '/game')
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  assert.equal(await active(), first.worker)
  root = after
  // Reconnection triggers discovery even if the app was already open.
  await context.setOffline(true)
  await context.setOffline(false)
  await page.getByRole('button', { name: 'Update and restart', exact: true }).waitFor()
  await page.screenshot({ path: '/private/tmp/shapes-update-prompt.png' })
  await page.getByRole('button', { name: 'Later', exact: true }).click()
  await page.getByRole('button', { name: 'Update available', exact: true }).waitFor()
  assert.equal(await active(), first.worker)
  assert.equal(await page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration()).waiting), false)
  await page.close()
  page = await context.newPage()
  await page.goto(origin + '/game')
  await page.getByRole('button', { name: 'Update available', exact: true }).waitFor()
  assert.equal(await active(), first.worker, 'Later must survive closing every app window')
  await page.getByRole('button', { name: 'Update available', exact: true }).click()
  const other = await context.newPage()
  await other.goto(origin + '/notebook')
  await page.getByRole('button', { name: 'Update and restart', exact: true }).click()
  await page.getByText('Close other Shapes tabs or windows, then try again.').waitFor()
  assert.equal(await active(), first.worker)
  await other.close()
  await Promise.all([
    page.waitForEvent('load'),
    page.getByRole('button', { name: 'Try update again', exact: true }).click(),
  ])
  await page.waitForFunction(worker => navigator.serviceWorker.controller?.scriptURL.endsWith(worker), second.worker)
  await page.getByRole('group', { name: 'Puzzle board' }).waitFor()
  assert.equal(await active(), second.worker)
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
  console.log('Verified live update discovery, Later across restarts, multi-window protection, explicit activation, and offline restart.')
} finally {
  await browser?.close()
  await new Promise(done => server.close(done))
}
