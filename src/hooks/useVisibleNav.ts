import { useLiveQuery } from 'dexie-react-hooks'
import type { NavItem } from '../components/layout/navItems'
import { getSetting } from '../services/settingsService'

// Menu items without the ones turned off in Settings (e.g. Sales for people who do not run a business).
export function useVisibleNav(items: NavItem[]): NavItem[] {
  const showSales = useLiveQuery(() => getSetting('showSalesMenu')) ?? true
  return items.filter((item) => item.feature !== 'sales' || showSales)
}