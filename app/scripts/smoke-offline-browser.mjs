// After npm run build, start npm run preview, then run:
// node scripts/smoke-offline-browser.mjs http://localhost:4173
// Set PWA_BROWSER=webkit for Playwright WebKit, or PWA_CHANNEL=chrome for system Chrome.
import assert from 'node:assert/strict'
import { chromium, webkit, devices } from 'playwright'

const origin = process.argv[2] ?? 'http://localhost:4173'
const engine = process.env.PWA_BROWSER === 'webkit' ? webkit : chromium
const browser = await engine.launch({ channel: process.env.PWA_CHANNEL })
try {
  const context = await browser.newContext(devices['iPhone 13'])
  let page = await context.newPage()
  await page.goto(origin)
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  await page.getByText('Install guide', { exact: true }).click()
  await page.getByText('Ready for offline play on this device.').waitFor()
  await context.setOffline(true)
  await page.close()
  page = await context.newPage()
  // This shared board has one cat that must become a square. It has never been visited.
  const challenge = new URL('/challenge/b1-0_p00i1.p00n0', origin).href
  await page.goto(challenge)
  const board = page.getByRole('group', { name: 'Puzzle board' })
  await board.getByRole('button').first().click()
  await page.getByRole('dialog').getByRole('button', { name: 'Square', exact: true }).click()
  await page.getByRole('region', { name: 'Experiment result' }).waitFor()
  await page.close()
  page = await context.newPage()
  await page.goto(challenge)
  await page.getByRole('region', { name: 'Experiment result' }).waitFor()
  await page.goto(new URL('/game', origin).href)
  await page.getByRole('group', { name: 'Puzzle board' }).waitFor()
  assert(await page.evaluate(() => navigator.onLine === false))
  console.log('Offline cold launch, new challenge, solve, saved result and campaign verified.')
} finally {
  await browser.close()
}
