import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { getSetting } from '../services/settingsService'
import type { Currency } from '../types/finance'

// The currency a page shows: the one you tapped on the page,
// otherwise the default currency from Settings (USD while loading).
export function useDefaultCurrency(): [Currency, (currency: Currency) => void] {
  const saved = useLiveQuery(() => getSetting('defaultCurrency'))
  const [chosen, setChosen] = useState<Currency | null>(null)
  return [chosen ?? saved ?? 'USD', setChosen]
}
