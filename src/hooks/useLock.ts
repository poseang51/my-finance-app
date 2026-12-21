import { useContext } from 'react'
import { LockContext, type LockContextValue } from '../contexts/lockContext'

export function useLock(): LockContextValue {
  const context = useContext(LockContext)
  if (context === null) throw new Error('useLock() must be used inside <LockProvider>.')
  return context
}
