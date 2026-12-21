import {
  ArrowDownRight,
  ArrowUpRight,
  Landmark,
  PiggyBank,
  ShieldCheck,
  WifiOff,
  type LucideIcon,
} from 'lucide-react'
import { useLanguage } from '../../hooks/useLanguage'
import type { Translations } from '../../i18n'
import { formatKhr, formatUsd } from '../../utils/money'

type SummaryCard = {
  titleKey: keyof Translations['summary']
  icon: LucideIcon
  iconClass: string
  usdMinor: number // USD in cents
  khrMinor: number // KHR in whole riel
}

// Real numbers will come from the Dexie database in Phase 4.
const summaryCards: SummaryCard[] = [
  {
    titleKey: 'totalBalance',
    icon: Landmark,
    iconClass: 'bg-primary/10 text-primary',
    usdMinor: 0,
    khrMinor: 0,
  },
  {
    titleKey: 'totalIncome',
    icon: ArrowUpRight,
    iconClass: 'bg-success/10 text-success',
    usdMinor: 0,
    khrMinor: 0,
  },
  {
    titleKey: 'totalExpenses',
    icon: ArrowDownRight,
    iconClass: 'bg-red-500/10 text-red-600',
    usdMinor: 0,
    khrMinor: 0,
  },
  {
    titleKey: 'netSavings',
    icon: PiggyBank,
    iconClass: 'bg-warning/15 text-amber-600',
    usdMinor: 0,
    khrMinor: 0,
  },
]

export function DashboardPage() {
  const { t } = useLanguage()

  return (
    <div className="space-y-6">
      {/* Welcome banner */}
      <section className="overflow-hidden rounded-2xl bg-linear-to-br from-navy to-primary p-6 text-white shadow-lg sm:p-8">
        <p className="text-sm font-medium text-blue-200">{t.welcome.eyebrow}</p>
        <h2 className="mt-2 text-2xl font-bold leading-snug sm:text-3xl">{t.welcome.title}</h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-blue-100 sm:text-base">
          {t.welcome.description}
        </p>
        <div className="mt-5 flex flex-wrap gap-2 text-xs font-medium">
          <span className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5">
            <WifiOff className="h-3.5 w-3.5" /> {t.welcome.offlineFirst}
          </span>
          <span className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5">
            <ShieldCheck className="h-3.5 w-3.5" /> {t.welcome.dataOnDevice}
          </span>
          <span className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5">
            <Landmark className="h-3.5 w-3.5" /> {t.welcome.currencies}
          </span>
        </div>
      </section>

      {/* Summary cards: USD and KHR are always shown separately */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map((card) => {
          const Icon = card.icon
          return (
            <article
              key={card.titleKey}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-start justify-between">
                <p className="text-sm font-semibold">{t.summary[card.titleKey]}</p>
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-lg ${card.iconClass}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-4 space-y-1">
                <p className="text-2xl font-bold tabular-nums">{formatUsd(card.usdMinor)}</p>
                <p className="text-sm font-medium text-slate-500 tabular-nums">
                  {formatKhr(card.khrMinor)}
                </p>
              </div>
            </article>
          )
        })}
      </section>
    </div>
  )
}