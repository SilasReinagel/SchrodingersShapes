interface InstallPrompt extends Event {
  prompt(): Promise<unknown>
}

type Release = { version: string; worker: string }
type PwaStatus = {
  canInstall: boolean
  installed: boolean
  offlineReady: boolean
  update: 'none' | 'applying' | 'error'
}

let status: PwaStatus = { canInstall: false, installed: false, offlineReady: false, update: 'none' }
let installPrompt: InstallPrompt | undefined
let registered = false
let loaded = false
let checking: Promise<void> | undefined
let preparing: Promise<void> | undefined
let lastCheck = -Infinity
let applyTimer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()
let retryTimer: ReturnType<typeof setTimeout> | undefined
const checkInterval = 5 * 60_000
const checkCooldown = 30_000

function setStatus(changes: Partial<PwaStatus>) {
  status = { ...status, ...changes }
  listeners.forEach(listener => listener())
}

export const pwaSnapshot = () => status
export function subscribePwa(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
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

/** Detect and install new releases automatically. The worker restarts every open window. */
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
      if (status.update === 'applying') return
      // A new browser prepares its first offline copy without a restart.
      if (!navigator.serviceWorker.controller) {
        if (!preparing) {
          preparing = navigator.serviceWorker.register(next.worker, { scope: '/', updateViaCache: 'none' })
            .then(() => undefined)
            .finally(() => { preparing = undefined })
        }
        await preparing
        return
      }
      if (currentWorkerPath() === next.worker) {
        setStatus({ update: 'none' })
        return
      }
      await applyPwaUpdate(next)
    } catch {
      // A failed check never interrupts play. Reconnect/focus/interval will retry.
      lastCheck = -Infinity
    }
  })().finally(() => { checking = undefined })
  return checking
}

function retryUpdate() {
  clearTimeout(applyTimer)
  clearTimeout(retryTimer)
  setStatus({ update: 'error' })
  retryTimer = setTimeout(() => { void checkPwaUpdate(true) }, 30_000)
}

async function applyPwaUpdate(release: Release) {
  if (status.update === 'applying') return
  setStatus({ update: 'applying' })
  clearTimeout(retryTimer)
  clearTimeout(applyTimer)
  applyTimer = setTimeout(retryUpdate, 60_000)
  try {
    const reg = await navigator.serviceWorker.register(release.worker, { scope: '/', updateViaCache: 'none' })
    const watch = () => {
      const worker = reg.installing
      if (!worker) return
      worker.addEventListener('statechange', () => {
        if (worker.state === 'redundant' && status.update === 'applying') retryUpdate()
      })
    }
    watch()
    reg.addEventListener('updatefound', watch, { once: true })
    // Another window may already have activated this release before register
    // resolved. Reload this still-old page if it missed the worker's restart.
    if (reg.active?.scriptURL && new URL(reg.active.scriptURL).pathname === release.worker) {
      clearTimeout(applyTimer)
      window.location.reload()
    }
  } catch {
    retryUpdate()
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
    clearTimeout(applyTimer)
    clearTimeout(retryTimer)
    setStatus({ offlineReady: !!workers.controller, update: 'none' })
    // The activating worker navigates all windows together, including clients
    // that did not discover the update themselves. Do not reload twice here.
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
