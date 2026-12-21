import { useLiveQuery } from 'dexie-react-hooks'
import type { ReactNode } from 'react'
import { db } from '../../database/db'
import { SIGNED_OUT_KEY } from '../../services/sync/syncService'
import { WelcomeScreen } from './WelcomeScreen'

// The first time the app opens on a device (or after "Sign out"), ask:
// new user, or sign in (bring your data from your other devices with Sync)?
// Not shown again once you chose, once Sync is on, or when this device already has data.
export function WelcomeGate({ children }: { children: ReactNode }) {
  const needsWelcome = useLiveQuery(async () => {
    if (await db.sync_state.get('connection')) return false
    if (localStorage.getItem(SIGNED_OUT_KEY)) return true
    if (await db.sync_state.get('welcomeDone')) return false
    return (await db.transactions.count()) === 0
  })

  if (needsWelcome === undefined) return null
  return needsWelcome ? <WelcomeScreen /> : children
}
