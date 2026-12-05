interface InstallPrompt extends Event {
  prompt(): Promise<unknown>
}

type Release = { version: string; worker: string }
type PwaStatus = {
  canInstall: boolean
  installed: boolean
  offlineReady: boolean
  update: 'none' | 'ready' | 'applying' | 'other-windows' | 'error'
  deferred: boolean
}

let status: PwaStatus = { canInstall: false, installed: false, offlineReady: false, update: 'none', deferred: false }
let installPrompt: InstallPrompt | undefined
let registration: ServiceWorkerRegistration | undefined
let release: Release | undefined
let registered = false
let loaded = false
let checking: Promise<void> | undefined
let preparing: Promise<void> | undefined
let lastCheck = -Infinity
let applyTimer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()
const deferredKey = 'shapes.update.deferred'
const checkInterval = 5 * 60_000
const checkCooldown = 30_000

function setStatus(changes: Partial<PwaStatus>) {
  status = { ...status, ...changes }
  listeners.forEach(listener => listener())
}

function storedDeferred() {
  try { return localStorage.getItem(deferredKey) } catch { return null }
}

export const pwaSnapshot = () => status
export function subscribePwa(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function deferPwaUpdate() {
  if (status.update === 'applying') return
  try { if (release) localStorage.setItem(deferredKey, release.version) } catch { /* Keep the session choice in memory. */ }
  setStatus({ deferred: true })
}

export function showPwaUpdate() {
  setStatus({ deferred: false })
}

export async function promptInstall() {
  if (!installPrompt) return
  const prompt = installPrompt
  installPrompt = undefined
  setStatus({ canInstall: false })
  try { await prompt.prompt() } catch { /* The browser may withdraw the prompt. */ }
}

function isRelease(value: unknown): value is Release {
  if (!value || typeof value !== 'object') return false
  const record = value as Partial<Release>
  return typeof record.version === 'string' && /^[a-f0-9]{20}$/.test(record.version)
    && record.worker === '/sw-' + record.version + '.js'
}

function currentWorkerPath() {
  const url = navigator.serviceWorker.controller?.scriptURL
  return url ? new URL(url).pathname : undefined
}

/** Check the release manifest without installing a worker until the player agrees. */
export async function checkPwaUpdate(force = false) {
  if (!registered || !loaded || !import.meta.env.PROD || !('serviceWorker' in navigator)
    || navigator.onLine === false || document.visibilityState === 'hidden' || status.update === 'applying') return
  if (checking) return checking
  if (!force && Date.now() - lastCheck < checkCooldown) return
  lastCheck = Date.now()
  checking = (async () => {
    try {
      const response = await fetch('/release.json', { cache: 'no-store', signal: AbortSignal.timeout(15_000) })
      if (!response.ok) throw new Error('Release unavailable')
      const next: unknown = await response.json()
      if (!isRelease(next)) throw new Error('Invalid release')
      // A check started just before the player accepted must not overwrite
      // the applying state while the worker is being installed.
      if (status.update === 'applying') return
      // A new browser installs its initial offline copy after load. Existing
      // installations only register this immutable URL after explicit consent.
      if (!navigator.serviceWorker.controller) {
        if (!preparing) {
          preparing = navigator.serviceWorker.register(next.worker, { scope: '/', updateViaCache: 'none' })
            .then(reg => { registration = reg })
            .finally(() => { preparing = undefined })
        }
        await preparing
        return
      }
      if (currentWorkerPath() === next.worker) {
        release = undefined
        setStatus({ update: 'none', deferred: false })
        return
      }
      const sameRelease = release?.version === next.version
      release = next
      if (!sameRelease) setStatus({ update: 'ready', deferred: storedDeferred() === next.version })
    } catch {
      // A failed check never interrupts play. Reconnect/focus/interval will retry.
      lastCheck = -Infinity
    }
  })().finally(() => { checking = undefined })
  return checking
}

function sendApply(reg: ServiceWorkerRegistration) {
  if (status.update !== 'applying') return
  if (reg.waiting) reg.waiting.postMessage('apply-update')
  else if (reg.active?.scriptURL && new URL(reg.active.scriptURL).pathname === release?.worker) {
    window.location.reload()
  }
}

export async function applyPwaUpdate() {
  if (!release || status.update === 'applying') return
  setStatus({ update: 'applying', deferred: false })
  clearTimeout(applyTimer)
  applyTimer = setTimeout(() => {
    if (status.update === 'applying') setStatus({ update: 'error' })
  }, 60_000)
  try {
    registration = await navigator.serviceWorker.register(release.worker, { scope: '/', updateViaCache: 'none' })
    const reg = registration
    const watch = () => {
      const worker = reg.installing
      if (!worker) return
      worker.addEventListener('statechange', () => {
        if (status.update !== 'applying') return
        if (worker.state === 'redundant') {
          clearTimeout(applyTimer)
          setStatus({ update: 'error' })
        } else if (worker.state === 'installed') sendApply(reg)
      })
    }
    watch()
    reg.addEventListener('updatefound', watch, { once: true })
    sendApply(reg)
  } catch {
    clearTimeout(applyTimer)
    setStatus({ update: 'error' })
  }
}

export function registerPwa() {
  if (registered || typeof window === 'undefined') return
  registered = true
  loaded = document.readyState === 'complete'
  const standalone = window.matchMedia('(display-mode: standalone)')
  const checkDisplayMode = () => setStatus({
    installed: standalone.matches || (navigator as Navigator & { standalone?: boolean }).standalone === true,
  })
  checkDisplayMode()
  standalone.addEventListener('change', checkDisplayMode)
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault()
    installPrompt = event as InstallPrompt
    setStatus({ canInstall: true })
  })
  window.addEventListener('appinstalled', () => {
    installPrompt = undefined
    setStatus({ installed: true, canInstall: false })
  })
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  const workers = navigator.serviceWorker
  workers.addEventListener('controllerchange', () => {
    if (status.update === 'applying') {
      clearTimeout(applyTimer)
      window.location.reload()
    } else setStatus({ offlineReady: !!workers.controller })
  })
  workers.addEventListener('message', event => {
    if (event.data === 'update-other-windows' && status.update === 'applying') {
      clearTimeout(applyTimer)
      setStatus({ update: 'other-windows' })
    }
  })
  void workers.ready.then(() => setStatus({ offlineReady: true }))
  const check = () => { void checkPwaUpdate() }
  const reconnect = () => { void checkPwaUpdate(true) }
  window.addEventListener('online', reconnect)
  window.addEventListener('focus', check)
  window.addEventListener('pageshow', check)
  document.addEventListener('visibilitychange', check)
  window.setInterval(check, checkInterval)
  // Let the first board and its artwork load before preparing the offline copy.
  if (loaded) check()
  else window.addEventListener('load', () => { loaded = true; check() }, { once: true })
}
