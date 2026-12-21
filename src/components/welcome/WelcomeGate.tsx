import { useLiveQuery } from 'dexie-react-hooks'
import type { ReactNode } from 'react'
import { db } from '../../database/db'
import { WelcomeScreen } from './WelcomeScreen'

// The first time the app opens on a device, ask: new user, or sign in
// (bring your data from your other devices with Sync)?
// Not shown again once you chose, once Sync is on, or when this device already has data.
export function WelcomeGate({ children }: { children: ReactNode }) {
  const needsWelcome = useLiveQuery(async () => {
    if (await db.sync_state.get('welcomeDone')) return false
    if (await db.sync_state.get('connection')) return false
    return (await db.transactions.count()) === 0
  })

  if (needsWelcome === undefined) return null
  return needsWelcome ? <WelcomeScreen /> : children
}
