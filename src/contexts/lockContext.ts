import { createContext } from 'react'

export type LockContextValue = {
  pinEnabled: boolean
  autoLockMinutes: number
  lock: () => void
  // Call before turning the PIN on, so the app does not lock itself right away.
  markUnlocked: () => void
}

export const LockContext = createContext<LockContextValue | null>(null)
