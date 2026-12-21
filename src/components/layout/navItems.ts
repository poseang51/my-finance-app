import {
  ArrowLeftRight,
  DatabaseBackup,
  FolderTree,
  LayoutDashboard,
  PiggyBank,
  ReceiptText,
  Settings,
  Target,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import type { Translations } from '../../i18n'

export type NavItem = {
  path: string // URL path, e.g. "/accounts"
  labelKey: keyof Translations['nav'] // which translation to show
  icon: LucideIcon
  phase: number // the development phase in which this page will be built
}

// One list used by the sidebar, the header title and the router.
export const navItems: NavItem[] = [
  { path: '/', labelKey: 'dashboard', icon: LayoutDashboard, phase: 3 },
  { path: '/transactions', labelKey: 'transactions', icon: ReceiptText, phase: 5 },
  { path: '/transfer', labelKey: 'transfer', icon: ArrowLeftRight, phase: 5 },
  { path: '/accounts', labelKey: 'accounts', icon: Wallet, phase: 5 },
  { path: '/categories', labelKey: 'categories', icon: FolderTree, phase: 5 },
  { path: '/budgets', labelKey: 'budgets', icon: Target, phase: 6 },
  { path: '/savings', labelKey: 'savings', icon: PiggyBank, phase: 6 },
  { path: '/reports', labelKey: 'reports', icon: TrendingUp, phase: 7 },
  { path: '/backup', labelKey: 'backup', icon: DatabaseBackup, phase: 8 },
  { path: '/settings', labelKey: 'settings', icon: Settings, phase: 8 },
]

export function findNavItem(pathname: string): NavItem | undefined {
  return navItems.find((item) => item.path === pathname)
}