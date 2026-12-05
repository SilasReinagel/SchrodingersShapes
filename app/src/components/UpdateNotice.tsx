import { useSyncExternalStore } from 'react'
import { applyPwaUpdate, deferPwaUpdate, pwaSnapshot, showPwaUpdate, subscribePwa } from '../pwa'
import './update-notice.css'

export function UpdateNotice() {
  const { update, deferred } = useSyncExternalStore(subscribePwa, pwaSnapshot)
  if (update === 'none') return null
  if (deferred) return <aside className="update-notice update-notice--compact" aria-label="Game update">
    <button onClick={showPwaUpdate}>Update available</button>
  </aside>
  return <aside className="update-notice" aria-label="Game update">
    <div role="status">
      <strong>{update === 'applying' ? 'Updating Shapes…' : 'A game update is available'}</strong>
      <p>{update === 'other-windows' ? 'Close other Shapes tabs or windows, then try again.'
        : update === 'error' ? 'The update could not finish. Check your connection and try again.'
        : update === 'applying' ? 'Downloading the update. The game will restart when it is ready.'
        : 'Update and restart now, or keep playing and update later.'}</p>
    </div>
    <div className="update-notice__actions">
      <button disabled={update === 'applying'} onClick={() => void applyPwaUpdate()}>
        {update === 'applying' ? 'Updating…' : update === 'error' || update === 'other-windows' ? 'Try update again' : 'Update and restart'}
      </button>
      <button disabled={update === 'applying'} onClick={deferPwaUpdate}>Later</button>
    </div>
  </aside>
}
