import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.resetModules()
})

it('prepares the offline copy after load and reloads only on a requested, unblocked update', async () => {
  vi.stubEnv('PROD', true)
  const reload = vi.fn()
  const browser = Object.assign(new EventTarget(), {
    matchMedia: () => Object.assign(new EventTarget(), { matches: false }),
    location: { reload },
  })
  const worker = { postMessage: vi.fn() }
  const registration = Object.assign(new EventTarget(), { waiting: worker })
  const workers = Object.assign(new EventTarget(), {
    controller: {},
    register: vi.fn().mockResolvedValue(registration),
    ready: Promise.resolve(registration),
  })
  vi.stubGlobal('window', browser)
  vi.stubGlobal('document', { readyState: 'loading' })
  vi.stubGlobal('navigator', { serviceWorker: workers })
  const pwa = await import('./pwa')
  pwa.registerPwa()
  pwa.registerPwa()
  expect(workers.register).not.toHaveBeenCalled()
  browser.dispatchEvent(new Event('load'))
  await vi.waitFor(() => expect(pwa.pwaSnapshot().offlineReady).toBe(true))
  expect(workers.register).toHaveBeenCalledTimes(1)
  expect(pwa.pwaSnapshot().update).toBe('ready')
  workers.dispatchEvent(new Event('controllerchange'))
  expect(reload).not.toHaveBeenCalled()

  pwa.applyPwaUpdate()
  expect(worker.postMessage).toHaveBeenCalledWith('apply-update')
  workers.dispatchEvent(new MessageEvent('message', { data: 'update-other-windows' }))
  expect(pwa.pwaSnapshot().update).toBe('other-windows')
  workers.dispatchEvent(new Event('controllerchange'))
  expect(reload).not.toHaveBeenCalled()

  pwa.applyPwaUpdate()
  workers.dispatchEvent(new Event('controllerchange'))
  expect(reload).toHaveBeenCalledTimes(1)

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
