import { afterEach, expect, it, vi } from 'vitest'

const firstWorker = 'https://shapes.example/sw-' + 'a'.repeat(20) + '.js'
const nextRelease = { version: 'b'.repeat(20), worker: '/sw-' + 'b'.repeat(20) + '.js' }

async function setup({ controlled = true, loaded = true } = {}) {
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
  const fetch = vi.fn().mockImplementation(async () => ({ ok: true, json: async () => nextRelease }))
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
  const { pwa, browser, fetch, workers } = await setup({ controlled: false, loaded: false })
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

it('honors Later across restarts and prompts again only for a different release', async () => {
  const { pwa, workers, reload, fetch } = await setup()
  await pwa.checkPwaUpdate()
  expect(pwa.pwaSnapshot()).toMatchObject({ update: 'ready', deferred: false })
  pwa.deferPwaUpdate()
  await pwa.checkPwaUpdate(true)
  expect(pwa.pwaSnapshot().deferred).toBe(true)
  expect(workers.register).not.toHaveBeenCalled()
  workers.dispatchEvent(new Event('controllerchange'))
  expect(reload).not.toHaveBeenCalled()
  vi.resetModules()
  const reopened = await import('./pwa')
  reopened.registerPwa()
  await reopened.checkPwaUpdate()
  expect(reopened.pwaSnapshot()).toMatchObject({ update: 'ready', deferred: true })
  reopened.showPwaUpdate()
  expect(reopened.pwaSnapshot().deferred).toBe(false)
  reopened.deferPwaUpdate()
  const version = 'c'.repeat(20)
  fetch.mockResolvedValue({ ok: true, json: async () => ({ version, worker: '/sw-' + version + '.js' }) })
  await reopened.checkPwaUpdate(true)
  expect(reopened.pwaSnapshot()).toMatchObject({ update: 'ready', deferred: false })
})

it('installs and reloads only after acceptance and keeps the other-window safeguard', async () => {
  const { pwa, workers, waiting, reload } = await setup()
  await pwa.checkPwaUpdate()
  expect(workers.register).not.toHaveBeenCalled()
  await pwa.applyPwaUpdate()
  expect(workers.register).toHaveBeenCalledWith(nextRelease.worker, { scope: '/', updateViaCache: 'none' })
  expect(waiting.postMessage).toHaveBeenCalledWith('apply-update')
  workers.dispatchEvent(new MessageEvent('message', { data: 'update-other-windows' }))
  expect(pwa.pwaSnapshot().update).toBe('other-windows')
  workers.dispatchEvent(new Event('controllerchange'))
  expect(reload).not.toHaveBeenCalled()
  await pwa.applyPwaUpdate()
  workers.dispatchEvent(new Event('controllerchange'))
  expect(reload).toHaveBeenCalledTimes(1)
})

it('waits for the accepted download before asking the worker to activate', async () => {
  const { pwa, registration, waiting } = await setup()
  await pwa.checkPwaUpdate()
  registration.waiting = null
  const installing = Object.assign(new EventTarget(), { state: 'installing' })
  registration.installing = installing
  await pwa.applyPwaUpdate()
  expect(waiting.postMessage).not.toHaveBeenCalled()
  registration.waiting = waiting
  installing.state = 'installed'
  installing.dispatchEvent(new Event('statechange'))
  expect(waiting.postMessage).toHaveBeenCalledWith('apply-update')
})

it('does not let an overlapping release check interrupt an accepted update', async () => {
  const { pwa, fetch, workers, reload } = await setup()
  await pwa.checkPwaUpdate()
  let finish!: (value: unknown) => void
  fetch.mockReturnValueOnce(new Promise(resolve => { finish = resolve }))
  const pending = pwa.checkPwaUpdate(true)
  await pwa.applyPwaUpdate()
  const version = 'c'.repeat(20)
  finish({ ok: true, json: async () => ({ version, worker: '/sw-' + version + '.js' }) })
  await pending
  expect(pwa.pwaSnapshot().update).toBe('applying')
  workers.dispatchEvent(new Event('controllerchange'))
  expect(reload).toHaveBeenCalledTimes(1)
})

it('recovers from unavailable manifests, registration failures and stuck updates', async () => {
  const { pwa, workers, fetch, reload } = await setup()
  await pwa.checkPwaUpdate()
  fetch.mockRejectedValueOnce(new Error('offline'))
  await pwa.checkPwaUpdate(true)
  await pwa.checkPwaUpdate()
  expect(pwa.pwaSnapshot().update).toBe('ready')
  workers.register.mockRejectedValueOnce(new Error('offline'))
  await pwa.applyPwaUpdate()
  expect(pwa.pwaSnapshot().update).toBe('error')
  await pwa.applyPwaUpdate()
  expect(pwa.pwaSnapshot().update).toBe('applying')
  await vi.advanceTimersByTimeAsync(60_000)
  expect(pwa.pwaSnapshot().update).toBe('error')
  expect(reload).not.toHaveBeenCalled()
})

it('ignores invalid manifests and does not prompt for the already installed release', async () => {
  const { pwa, workers, fetch } = await setup()
  await pwa.checkPwaUpdate()
  workers.controller = { scriptURL: 'https://shapes.example' + nextRelease.worker }
  await pwa.checkPwaUpdate(true)
  expect(pwa.pwaSnapshot().update).toBe('none')
  fetch.mockResolvedValue({ ok: true, json: async () => ({ version: 'c'.repeat(20), worker: 'https://other.example/sw.js' }) })
  await pwa.checkPwaUpdate(true)
  expect(pwa.pwaSnapshot().update).toBe('none')
  expect(workers.register).not.toHaveBeenCalled()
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
