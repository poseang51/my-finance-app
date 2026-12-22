import {
  ArrowLeftRight,
  ClipboardList,
  BanknoteArrowDown,
  BanknoteArrowUp,
  DatabaseBackup,
  FileText,
  FolderTree,
  LayoutDashboard,
  PiggyBank,
  ReceiptText,
  Repeat,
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

// Main pages: shown in the desktop sidebar.
export const navItems: NavItem[] = [
  { path: '/', labelKey: 'dashboard', icon: LayoutDashboard, phase: 3 },
  { path: '/transactions', labelKey: 'transactions', icon: ReceiptText, phase: 5 },
  { path: '/transfer', labelKey: 'transfer', icon: ArrowLeftRight, phase: 5 },
  { path: '/accounts', labelKey: 'accounts', icon: Wallet, phase: 5 },
  { path: '/categories', labelKey: 'categories', icon: FolderTree, phase: 5 },
  { path: '/budgets', labelKey: 'budgets', icon: Target, phase: 6 },
  { path: '/recurring', labelKey: 'recurring', icon: Repeat, phase: 11 },
  { path: '/quotations', labelKey: 'quotations', icon: ClipboardList, phase: 12 },
  { path: '/invoices', labelKey: 'invoices', icon: FileText, phase: 12 },
  { path: '/savings', labelKey: 'savings', icon: PiggyBank, phase: 6 },
  { path: '/reports', labelKey: 'reports', icon: TrendingUp, phase: 7 },
  { path: '/backup', labelKey: 'backup', icon: DatabaseBackup, phase: 8 },
  { path: '/settings', labelKey: 'settings', icon: Settings, phase: 8 },
]

// Quick actions: shown behind the "+" button on mobile.
export const actionItems: NavItem[] = [
  { path: '/income/new', labelKey: 'addIncome', icon: BanknoteArrowUp, phase: 5 },
  { path: '/expense/new', labelKey: 'addExpense', icon: BanknoteArrowDown, phase: 5 },
  { path: '/transfer', labelKey: 'transfer', icon: ArrowLeftRight, phase: 5 },
]

// Mobile bottom bar shows these paths directly; everything else goes under "More".
export const mobileTabPaths = ['/', '/transactions', '/accounts']

export const mobileMoreItems: NavItem[] = navItems.filter(
  (item) => !mobileTabPaths.includes(item.path),
)

// Every page that has a URL (used by the router and the header title).
export const allPages: NavItem[] = [
  ...navItems,
  ...actionItems.filter((action) => !navItems.some((item) => item.path === action.path)),
]

export function findNavItem(pathname: string): NavItem | undefined {
  return allPages.find((item) => item.path === pathname)
}