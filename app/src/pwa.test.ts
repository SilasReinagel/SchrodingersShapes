import { afterEach, expect, it, vi } from 'vitest'

const firstWorker = 'https://shapes.example/sw-' + 'a'.repeat(20) + '.js'
const firstRelease = { version: 'a'.repeat(20), worker: '/sw-' + 'a'.repeat(20) + '.js' }
const nextRelease = { version: 'b'.repeat(20), worker: '/sw-' + 'b'.repeat(20) + '.js' }

async function setup({ controlled = true, loaded = true, updateAvailable = false } = {}) {
  vi.useFakeTimers()
  vi.stubEnv('PROD', true)
  const reload = vi.fn()
  const browser = Object.assign(new EventTarget(), {
    matchMedia: () => Object.assign(new EventTarget(), { matches: false }),
    location: { reload }, setInterval,
  })
  const document = Object.assign(new EventTarget(), {
    readyState: loaded ? 'complete' : 'loading', visibilityState: 'visible',
  })
  const waiting = { postMessage: vi.fn(), scriptURL: 'https://shapes.example' + nextRelease.worker }
  const registration = Object.assign(new EventTarget(), {
    waiting: waiting as typeof waiting | null,
    installing: null as (EventTarget & { state: string }) | null,
    active: { scriptURL: firstWorker },
  })
  const workers = Object.assign(new EventTarget(), {
    controller: controlled ? { scriptURL: firstWorker } : null,
    register: vi.fn().mockResolvedValue(registration),
    ready: Promise.resolve(registration),
  })
  const navigator = { serviceWorker: workers, onLine: true }
  const stored = new Map<string, string>()
  const fetch = vi.fn().mockImplementation(async () => ({ ok: true, json: async () => updateAvailable ? nextRelease : firstRelease }))
  vi.stubGlobal('window', browser)
  vi.stubGlobal('document', document)
  vi.stubGlobal('navigator', navigator)
  vi.stubGlobal('fetch', fetch)
  vi.stubGlobal('localStorage', { getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, value: string) => stored.set(key, value) })
  const pwa = await import('./pwa')
  pwa.registerPwa()
  return { pwa, browser, document, workers, registration, waiting, reload, fetch, navigator }
}

afterEach(() => {
  vi.clearAllTimers()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.resetModules()
})

it('prepares the initial offline copy after load without an update prompt', async () => {
  const { pwa, browser, fetch, workers } = await setup({ controlled: false, loaded: false, updateAvailable: true })
  pwa.registerPwa()
  browser.dispatchEvent(new Event('focus'))
  browser.dispatchEvent(new Event('online'))
  expect(fetch).not.toHaveBeenCalled()
  browser.dispatchEvent(new Event('load'))
  await vi.waitFor(() => expect(workers.register).toHaveBeenCalledTimes(1))
  expect(workers.register).toHaveBeenCalledWith(nextRelease.worker, { scope: '/', updateViaCache: 'none' })
  expect(pwa.pwaSnapshot()).toMatchObject({ offlineReady: true, update: 'none' })
})

it('checks on launch, foreground, focus, pageshow, reconnect and periodically without duplicate requests', async () => {
  const { pwa, browser, document, navigator, fetch, workers } = await setup()
  await pwa.checkPwaUpdate()
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(fetch).toHaveBeenLastCalledWith('/release.json', expect.objectContaining({ cache: 'no-store' }))
  browser.dispatchEvent(new Event('focus'))
  browser.dispatchEvent(new Event('pageshow'))
  document.dispatchEvent(new Event('visibilitychange'))
  expect(fetch).toHaveBeenCalledTimes(1)
  await vi.advanceTimersByTimeAsync(30_000)
  document.visibilityState = 'hidden'
  document.dispatchEvent(new Event('visibilitychange'))
  expect(fetch).toHaveBeenCalledTimes(1)
  document.visibilityState = 'visible'
  document.dispatchEvent(new Event('visibilitychange'))
  await pwa.checkPwaUpdate()
  expect(fetch).toHaveBeenCalledTimes(2)
  await vi.advanceTimersByTimeAsync(30_000)
  browser.dispatchEvent(new Event('focus'))
  await pwa.checkPwaUpdate()
  expect(fetch).toHaveBeenCalledTimes(3)
  await vi.advanceTimersByTimeAsync(30_000)
  browser.dispatchEvent(new Event('pageshow'))
  await pwa.checkPwaUpdate()
  expect(fetch).toHaveBeenCalledTimes(4)
  browser.dispatchEvent(new Event('online'))
  await pwa.checkPwaUpdate()
  expect(fetch).toHaveBeenCalledTimes(5)
  await vi.advanceTimersByTimeAsync(5 * 60_000)
  expect(fetch).toHaveBeenCalledTimes(6)
  navigator.onLine = false
  await vi.advanceTimersByTimeAsync(5 * 60_000)
  expect(fetch).toHaveBeenCalledTimes(6)
  navigator.onLine = true
  document.visibilityState = 'hidden'
  await vi.advanceTimersByTimeAsync(5 * 60_000)
  expect(fetch).toHaveBeenCalledTimes(6)
  expect(workers.register).not.toHaveBeenCalled()
})

it('automatically installs a detected release and ignores previous deferrals', async () => {
  const { pwa, browser, workers, reload } = await setup({ loaded: false, updateAvailable: true })
  localStorage.setItem('shapes.update.deferred', nextRelease.version)
  browser.dispatchEvent(new Event('load'))
  await pwa.checkPwaUpdate()
  expect(workers.register).toHaveBeenCalledWith(nextRelease.worker, { scope: '/', updateViaCache: 'none' })
  expect(pwa.pwaSnapshot().update).toBe('applying')
  workers.dispatchEvent(new Event('controllerchange'))
  expect(pwa.pwaSnapshot().update).toBe('none')
  // Navigation is coordinated by the activating worker, avoiding double reloads.
  expect(reload).not.toHaveBeenCalled()
})

it('retries failed downloads automatically, including after reconnect', async () => {
  const { pwa, browser, workers, navigator } = await setup({ loaded: false, updateAvailable: true })
  workers.register.mockRejectedValueOnce(new Error('offline'))
  browser.dispatchEvent(new Event('load'))
  await pwa.checkPwaUpdate()
  expect(pwa.pwaSnapshot().update).toBe('error')
  await vi.advanceTimersByTimeAsync(30_000)
  expect(workers.register).toHaveBeenCalledTimes(2)
  expect(pwa.pwaSnapshot().update).toBe('applying')
  await vi.advanceTimersByTimeAsync(60_000)
  expect(pwa.pwaSnapshot().update).toBe('error')
  navigator.onLine = false
  await vi.advanceTimersByTimeAsync(30_000)
  expect(workers.register).toHaveBeenCalledTimes(2)
  navigator.onLine = true
  browser.dispatchEvent(new Event('online'))
  await pwa.checkPwaUpdate()
  expect(workers.register).toHaveBeenCalledTimes(3)
})

it('retries an installation that becomes redundant without waiting for player input', async () => {
  const { pwa, browser, registration, workers } = await setup({ loaded: false, updateAvailable: true })
  const installing = Object.assign(new EventTarget(), { state: 'installing' })
  registration.installing = installing
  browser.dispatchEvent(new Event('load'))
  await pwa.checkPwaUpdate()
  installing.state = 'redundant'
  installing.dispatchEvent(new Event('statechange'))
  expect(pwa.pwaSnapshot().update).toBe('error')
  await vi.advanceTimersByTimeAsync(30_000)
  expect(workers.register).toHaveBeenCalledTimes(2)
})

it('coalesces overlapping checks and does not interrupt an installation', async () => {
  const { pwa, fetch, workers } = await setup()
  await pwa.checkPwaUpdate()
  let finish!: (value: unknown) => void
  fetch.mockReturnValueOnce(new Promise(resolve => { finish = resolve }))
  const pending = pwa.checkPwaUpdate(true)
  const overlapping = pwa.checkPwaUpdate(true)
  finish({ ok: true, json: async () => nextRelease })
  await Promise.all([pending, overlapping])
  expect(workers.register).toHaveBeenCalledTimes(1)
  expect(pwa.pwaSnapshot().update).toBe('applying')
  await pwa.checkPwaUpdate(true)
  expect(fetch).toHaveBeenCalledTimes(2)
})

it('recovers from unavailable manifests and rejects invalid worker URLs', async () => {
  const { pwa, workers, fetch } = await setup()
  await pwa.checkPwaUpdate()
  expect(pwa.pwaSnapshot().update).toBe('none')
  fetch.mockRejectedValueOnce(new Error('offline'))
  await pwa.checkPwaUpdate(true)
  await pwa.checkPwaUpdate()
  expect(fetch).toHaveBeenCalledTimes(3)
  fetch.mockResolvedValue({ ok: true, json: async () => ({ version: 'c'.repeat(20), worker: 'https://other.example/sw.js' }) })
  await pwa.checkPwaUpdate(true)
  expect(pwa.pwaSnapshot().update).toBe('none')
  expect(workers.register).not.toHaveBeenCalled()
})

it('reloads an old page if another window already activated the detected release', async () => {
  const { pwa, browser, registration, reload } = await setup({ loaded: false, updateAvailable: true })
  registration.active = { scriptURL: 'https://shapes.example' + nextRelease.worker }
  browser.dispatchEvent(new Event('load'))
  await pwa.checkPwaUpdate()
  expect(reload).toHaveBeenCalledTimes(1)
})

it('preserves the install prompt flow', async () => {
  const { pwa, browser } = await setup()
  const prompt = vi.fn().mockResolvedValue(undefined)
  const install = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt })
  browser.dispatchEvent(install)
  expect(install.defaultPrevented).toBe(true)
  expect(pwa.pwaSnapshot().canInstall).toBe(true)
  await pwa.promptInstall()
  await pwa.promptInstall()
  expect(prompt).toHaveBeenCalledTimes(1)
  browser.dispatchEvent(new Event('appinstalled'))
  expect(pwa.pwaSnapshot().installed).toBe(true)
})
