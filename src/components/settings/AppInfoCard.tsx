import { useLiveQuery } from 'dexie-react-hooks'
import { Info } from 'lucide-react'
import { useEffect, useState } from 'react'
import { APP_VERSION } from '../../appInfo'
import { db } from '../../database/db'
import { CURRENT_SCHEMA_VERSION } from '../../database/schema'
import { useLanguage } from '../../hooks/useLanguage'

// Bytes -> "1.2 MB"
function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

// Settings: version, how much is stored on this device, and where the data lives.
export function AppInfoCard() {
  const { t } = useLanguage()
  const counts = useLiveQuery(async () => ({
    transactions: await db.transactions.count(),
    accounts: await db.accounts.count(),
    categories: await db.categories.count(),
    budgets: await db.budgets.count(),
    goals: await db.savings_goals.count(),
    recurring: await db.recurring.count(),
  }))
  // Storage used by this site (data + offline app files). Not every browser can tell.
  const [usage, setUsage] = useState<number | null>(null)
  useEffect(() => {
    navigator.storage
      ?.estimate?.()
      .then((estimate) => setUsage(estimate.usage ?? null))
      .catch(() => setUsage(null))
  }, [counts])

  const rows: [string, string][] = [
    [t.appInfo.version, `${APP_VERSION} (${t.appInfo.database} v${CURRENT_SCHEMA_VERSION})`],
    [t.appInfo.storage, usage === null ? t.appInfo.unknown : formatBytes(usage)],
    [t.nav.transactions, String(counts?.transactions ?? '…')],
    [t.nav.accounts, String(counts?.accounts ?? '…')],
    [t.nav.categories, String(counts?.categories ?? '…')],
    [t.nav.budgets, String(counts?.budgets ?? '…')],
    [t.nav.savings, String(counts?.goals ?? '…')],
    [t.nav.recurring, String(counts?.recurring ?? '…')],
  ]

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Info className="h-5 w-5" />
        </div>
        <h2 className="text-lg font-semibold">{t.appInfo.title}</h2>
      </div>
      <dl className="mt-4 divide-y divide-slate-100 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 py-2">
            <dt className="text-slate-500">{label}</dt>
            <dd className="font-medium tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">{t.appInfo.privacy}</p>
    </section>
  )
}
