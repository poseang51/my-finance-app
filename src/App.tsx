import {
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Circle,
  Landmark,
  Languages,
  PiggyBank,
  ShieldCheck,
  Wallet,
  WifiOff,
  type LucideIcon,
} from 'lucide-react'
import { useLanguage } from './hooks/useLanguage'
import type { Translations } from './i18n'

// ---------- Types ----------

type SummaryCard = {
  titleKey: keyof Translations['summary'] // which translation to show as the title
  icon: LucideIcon
  iconClass: string
  usdMinor: number // USD in cents
  khrMinor: number // KHR in whole riel
}

type SetupStep = {
  label: string
  done: boolean
}

// ---------- Static data for the first screen ----------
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

const setupSteps: SetupStep[] = [
  { label: 'Node.js, npm, Git, VS Code', done: true },
  { label: 'React + TypeScript + Vite', done: true },
  { label: 'Tailwind CSS + Lucide Icons', done: true },
  { label: 'Dexie.js, Recharts, vite-plugin-pwa (installed)', done: true },
  { label: 'Git repository', done: true },
]

// ---------- Money formatting ----------
// Money is stored as integer minor units: USD = cents, KHR = whole riel.

const usdFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
})

const khrFormatter = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 0,
})

function formatUsd(cents: number): string {
  return usdFormatter.format(cents / 100)
}

function formatKhr(riel: number): string {
  return `៛${khrFormatter.format(riel)}`
}

// ---------- Component ----------

function App() {
  const { t, toggleLanguage } = useLanguage()

  return (
    <div className="min-h-screen">
      {/* Top header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy text-white">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <p className="text-base font-bold tracking-tight">{t.app.name}</p>
              <p className="text-xs text-slate-500">{t.app.tagline}</p>
            </div>
          </div>

          {/* Language switch button */}
          <button
            type="button"
            onClick={toggleLanguage}
            aria-label={t.language.label}
            className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 shadow-sm transition hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Languages className="h-4 w-4" />
            {t.language.switchTo}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {/* Welcome banner */}
        <section className="overflow-hidden rounded-2xl bg-linear-to-br from-navy to-primary p-6 text-white shadow-lg sm:p-8">
          <p className="text-sm font-medium text-blue-200">{t.welcome.eyebrow}</p>
          <h1 className="mt-2 text-2xl font-bold leading-snug sm:text-3xl">{t.welcome.title}</h1>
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
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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

        {/* Setup progress */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-base font-semibold">{t.setup.title}</h2>
          <p className="text-xs text-slate-500">{t.setup.subtitle}</p>
          <ul className="mt-4 space-y-3">
            {setupSteps.map((step) => (
              <li key={step.label} className="flex items-center gap-3 text-sm">
                {step.done ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-success" />
                ) : (
                  <Circle className="h-5 w-5 shrink-0 text-slate-300" />
                )}
                <span className={step.done ? 'text-navy' : 'text-slate-400'}>{step.label}</span>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="pb-8 text-center text-xs text-slate-400">
        {t.app.name} · {t.footer.builtWith}
      </footer>
    </div>
  )
}

export default App