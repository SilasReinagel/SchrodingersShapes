interface InstallPrompt extends Event {
  prompt(): Promise<unknown>
}

type PwaStatus = {
  canInstall: boolean
  installed: boolean
  offlineReady: boolean
  update: 'none' | 'ready' | 'applying' | 'other-windows'
}

let status: PwaStatus = { canInstall: false, installed: false, offlineReady: false, update: 'none' }
let installPrompt: InstallPrompt | undefined
let registration: ServiceWorkerRegistration | undefined
let registered = false
const listeners = new Set<() => void>()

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

export function applyPwaUpdate() {
  if (!registration?.waiting) return
  setStatus({ update: 'applying' })
  registration.waiting.postMessage('apply-update')
}

export function registerPwa() {
  if (registered || typeof window === 'undefined') return
  registered = true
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
    if (status.update === 'applying') window.location.reload()
    else setStatus({ offlineReady: !!workers.controller })
  })
  workers.addEventListener('message', event => {
    if (event.data === 'update-other-windows') setStatus({ update: 'other-windows' })
  })
  const prepareOffline = () => void workers.register('/sw.js', { updateViaCache: 'none' }).then(reg => {
    registration = reg
    const checkWaiting = () => {
      if (reg.waiting && workers.controller) setStatus({ update: 'ready' })
    }
    const watchInstalling = () => reg.installing?.addEventListener('statechange', checkWaiting)
    checkWaiting()
    watchInstalling()
    reg.addEventListener('updatefound', watchInstalling)
    void workers.ready.then(() => setStatus({ offlineReady: true }))
  }).catch(() => { /* Online and private-browsing play remain available. */ })
  // Let the first board and its artwork load before downloading the rest of the release.
  if (document.readyState === 'complete') prepareOffline()
  else window.addEventListener('load', prepareOffline, { once: true })
}
