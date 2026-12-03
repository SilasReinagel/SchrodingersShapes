import { useState, useSyncExternalStore } from 'react'
import { applyPwaUpdate, promptInstall, pwaSnapshot, subscribePwa } from '../pwa'
import './install-guide.css'

function isAppleMobile() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

const dismissalKey = 'shapes.install-hint.dismissed'

export function InstallGuide({ force = false }: { force?: boolean }) {
  const { installed, canInstall, offlineReady, update } = useSyncExternalStore(subscribePwa, pwaSnapshot)
  const [dismissed, setDismissed] = useState(() => {
    try { return localStorage.getItem(dismissalKey) === 'yes' } catch { return false }
  })
  const apple = isAppleMobile()
  const showGuide = !installed && (force || (!dismissed && (apple || canInstall)))
  const showOfflineStatus = force && installed && 'serviceWorker' in navigator && import.meta.env.PROD
  if (!showGuide && !showOfflineStatus && update === 'none') return null

  function dismiss() {
    try { localStorage.setItem(dismissalKey, 'yes') } catch { /* Dismiss for this session. */ }
    setDismissed(true)
  }

  return <div className="install-guide">
    {showOfflineStatus && <p role="status">{offlineReady ? 'Ready for offline play on this device.' : 'Connect once to prepare offline play.'}</p>}
    {showGuide && <details>
      <summary>{force ? 'Install guide' : 'Keep Shapes on your Home Screen'}</summary>
      <div className="install-guide__body">
        {canInstall
          ? <button type="button" onClick={() => void promptInstall()}>Install Shapes</button>
          : apple
            ? <p>In Safari, open <strong>Share</strong> and choose <strong>Add to Home Screen</strong>. Enable <strong>Open as Web App</strong> if shown, then tap <strong>Add</strong>.</p>
            : <p>Open your browser menu and choose its install or add-to-home-screen option if available.</p>}
        {offlineReady && <p>Ready for offline play on this device.</p>}
        {apple && <p>Open the Home Screen app once while online to prepare its offline copy.</p>}
        {!force && <button type="button" onClick={dismiss}>Dismiss tip</button>}
      </div>
    </details>}
    {update !== 'none' && <div className="install-guide__update" role="status">
      {update === 'other-windows' && <p>Close other Shapes tabs, then try again.</p>}
      <button type="button" disabled={update === 'applying'} onClick={applyPwaUpdate}>
        {update === 'applying' ? 'Updating…' : 'Restart with game update'}
      </button>
    </div>}
  </div>
}
