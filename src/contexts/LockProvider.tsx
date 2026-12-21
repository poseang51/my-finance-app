import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { LockScreen } from '../components/security/LockScreen'
import { getSetting } from '../services/settingsService'
import { LockContext, type LockContextValue } from './lockContext'

type LockProviderProps = {
  children: ReactNode
}

// Shows <LockScreen /> instead of the app while it is locked.
// While locked, the app pages are not rendered at all, so no data is on the screen.
export function LockProvider({ children }: LockProviderProps) {
  const config = useLiveQuery(async () => ({
    pinEnabled: (await getSetting('pinLock')) !== null,
    autoLockMinutes: await getSetting('autoLockMinutes'),
  }))
  // Every start of the app begins locked (if a PIN is set).
  const [unlocked, setUnlocked] = useState(false)
  const lastActivity = useRef(0)

  const pinEnabled = config?.pinEnabled ?? false
  const autoLockMinutes = config?.autoLockMinutes ?? 0
  const locked = pinEnabled && !unlocked

  const lock = useCallback(() => setUnlocked(false), [])
  const markUnlocked = useCallback(() => {
    lastActivity.current = Date.now()
    setUnlocked(true)
  }, [])

  // Auto lock: remember the last time you touched the app,
  // and lock when it has been quiet for too long.
  useEffect(() => {
    if (!pinEnabled || !unlocked || autoLockMinutes <= 0) return
    const limit = autoLockMinutes * 60_000
    lastActivity.current = Date.now()
    const touch = () => {
      lastActivity.current = Date.now()
    }
    const check = () => {
      if (Date.now() - lastActivity.current >= limit) setUnlocked(false)
    }
    const onVisibility = () => {
      if (document.visibilityState === 'visible') check()
    }
    const events = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'] as const
    events.forEach((name) => window.addEventListener(name, touch, { passive: true }))
    document.addEventListener('visibilitychange', onVisibility)
    const timer = window.setInterval(check, 10_000)
    return () => {
      events.forEach((name) => window.removeEventListener(name, touch))
      document.removeEventListener('visibilitychange', onVisibility)
      window.clearInterval(timer)
    }
  }, [pinEnabled, unlocked, autoLockMinutes])

  const value: LockContextValue = useMemo(
    () => ({ pinEnabled, autoLockMinutes, lock, markUnlocked }),
    [pinEnabled, autoLockMinutes, lock, markUnlocked],
  )

  // Wait until we know whether a PIN is set, so data never flashes on screen.
  if (config === undefined) return null

  return (
    <LockContext.Provider value={value}>
      {locked ? <LockScreen onUnlocked={markUnlocked} /> : children}
    </LockContext.Provider>
  )
}
