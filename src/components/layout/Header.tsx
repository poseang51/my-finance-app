import { Cloud, CloudAlert, Languages, Lock, RefreshCw, Wallet } from 'lucide-react'
import { Link as RouterLink, useLocation } from 'react-router'
import { useLanguage } from '../../hooks/useLanguage'
import { useLock } from '../../hooks/useLock'
import { useSyncStatus } from '../../hooks/useSyncStatus'
import { findNavItem } from './navItems'

// Top header: shows the current page title and the language button.
export function Header() {
  const { t, toggleLanguage } = useLanguage()
  const { pinEnabled, lock } = useLock()
  const { pathname } = useLocation()
  const sync = useSyncStatus()
  const SyncIcon = sync.syncing ? RefreshCw : sync.error ? CloudAlert : Cloud
  const syncLabel = sync.syncing ? t.sync.syncing : sync.error ? t.sync.errors[sync.error] : t.sync.connected
  const current = findNavItem(pathname)
  // Pages whose URL contains an id (or is not in the menu) get their title here.
  const otherTitles: [RegExp, string][] = [
    [/^\/transactions\/[^/]+\/edit$/, t.transactions.editTitle],
    [/^\/transfer\/[^/]+\/edit$/, t.transfer.editTitle],
    [/^\/accounts\/new$/, t.accounts.newTitle],
    [/^\/categories\/new$/, t.categories.newTitle],
    [/^\/savings\/new$/, t.savings.newTitle],
    [/^\/savings\/[^/]+\/edit$/, t.savings.editTitle],
    [/^\/savings\/[^/]+$/, t.savings.detailTitle],
    [/^\/categories\/[^/]+\/edit$/, t.categories.editTitle],
    [/^\/accounts\/[^/]+\/edit$/, t.accounts.editTitle],
    [/^\/invoices$/, t.invoices.title],
    [/^\/quotations$/, t.quotations.title],
    [/^\/invoices\/new$/, t.invoices.newTitle],
    [/^\/invoices\/customers$/, t.customers.title],
    [/^\/invoices\/business$/, t.business.title],
    [/^\/invoices\/items$/, t.items.title],
    [/^\/invoices\/report$/, t.salesReport.title],
    [/^\/invoices\/quick$/, t.quickSale.title],
    [/^\/invoices\/today$/, t.dailyReport.title],
    [/^\/invoices\/[^/]+\/edit$/, t.invoices.editTitle],
    [/^\/invoices\/[^/]+$/, t.invoices.previewTitle],
    [/^\/quotations\/new$/, t.quotations.newTitle],
    [/^\/quotations\/[^/]+\/edit$/, t.quotations.editTitle],
    [/^\/quotations\/[^/]+$/, t.quotations.previewTitle],
  ]
  const title = current
    ? t.nav[current.labelKey]
    : (otherTitles.find(([pattern]) => pattern.test(pathname))?.[1] ?? t.app.name)

  return (
    <header className="sticky top-0 z-20 border-b pt-[env(safe-area-inset-top)] border-slate-200 bg-white/90 backdrop-blur print:static print:border-0">
      <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          {/* Small logo, only on screens without the sidebar */}
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-white lg:hidden">
            <Wallet className="h-5 w-5" />
          </div>
          <h1 className="truncate text-lg font-semibold">{title}</h1>
        </div>

        <div className="flex shrink-0 items-center gap-2 print:hidden">
          {/* Sync status (only when sync is on): blue = OK, spinning = syncing, amber = problem */}
          {sync.connected && (
            <RouterLink
              to="/settings?tab=sync"
              aria-label={syncLabel}
              title={syncLabel}
              className={`flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white shadow-sm transition hover:border-primary ${
                sync.error && !sync.syncing ? 'text-amber-600' : 'text-primary'
              }`}
            >
              <SyncIcon className={`h-4 w-4 ${sync.syncing ? 'animate-spin' : ''}`} />
            </RouterLink>
          )}
          {pinEnabled && (
            <button
              type="button"
              onClick={lock}
              aria-label={t.security.lockNow}
              title={t.security.lockNow}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:border-primary hover:text-primary"
            >
              <Lock className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={toggleLanguage}
            aria-label={t.language.label}
            className="flex shrink-0 items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 shadow-sm transition hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary print:hidden"
          >
            <Languages className="h-4 w-4" />
            {t.language.switchTo}
          </button>
        </div>
      </div>
    </header>
  )
}
