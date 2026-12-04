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
  await page.getByText('Options', { exact: true }).click()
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
  // Both grid densities must use the same physical tray at each viewport size.
  for (const [width, height] of [[1440, 900], [390, 844], [375, 667], [844, 390]]) {
    await page.setViewportSize({ width, height })
    let openingWidth = 0
    for (const record of ['00-00', '0000-0000-0000-0000']) {
      await page.goto(new URL('/challenge/b1-' + record + '_p00i1.p00n0', origin).href)
      const tray = page.locator('.ded-grid-wrap')
      const cell = page.locator('[data-spot="0-0"]')
      await cell.waitFor()
      const bounds = await tray.boundingBox()
      assert(bounds && bounds.width > Math.min(width, height) * .59, 'Board occupies the stage')
      if (openingWidth) assert(Math.abs(bounds.width - openingWidth) <= 2)
      openingWidth = bounds.width
      for (const pin of await page.locator('.ded-pin').all()) {
        if (await pin.getAttribute('aria-pressed') !== 'true') await pin.click()
      }
      assert.equal(await page.locator('.journal-ribbons button').count(), 2)
      await cell.click()
      const picker = await page.getByRole('dialog').boundingBox()
      const tile = await cell.boundingBox()
      assert(picker && tile && picker.x >= 0 && picker.y >= 0)
      assert(picker.x + picker.width <= width && picker.y + picker.height <= height)
      assert(picker.x >= tile.x + tile.width - 1 || picker.y >= tile.y + tile.height - 1 ||
        picker.x + picker.width <= tile.x + 1 || picker.y + picker.height <= tile.y + 1)
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight + 1))
    }
  }
  console.log('Offline cold launch, new challenge, solve, saved result and campaign verified.')
} finally {
  await browser.close()
}
