import { useSyncExternalStore } from 'react'
import { pwaSnapshot, subscribePwa } from '../pwa'
import './update-notice.css'

export function UpdateNotice() {
  const { update } = useSyncExternalStore(subscribePwa, pwaSnapshot)
  if (update === 'none') return null
  return <aside className="update-notice" aria-label="Game update">
    <div role="status">
      <strong>{update === 'applying' ? 'Updating Shapes…' : 'Waiting to finish the update'}</strong>
      <p>{update === 'error' ? 'The update could not finish. Shapes will retry automatically when connected.'
        : 'Downloading the update. The game will restart automatically when it is ready.'}</p>
    </div>
  </aside>
}
