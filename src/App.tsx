import {
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Circle,
  Landmark,
  PiggyBank,
  ShieldCheck,
  Wallet,
  WifiOff,
  type LucideIcon,
} from 'lucide-react'

// ---------- Types ----------

type SummaryCard = {
  titleKm: string
  titleEn: string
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
    titleKm: 'សមតុល្យសរុប',
    titleEn: 'Total Balance',
    icon: Landmark,
    iconClass: 'bg-primary/10 text-primary',
    usdMinor: 0,
    khrMinor: 0,
  },
  {
    titleKm: 'ចំណូលសរុប',
    titleEn: 'Total Income',
    icon: ArrowUpRight,
    iconClass: 'bg-success/10 text-success',
    usdMinor: 0,
    khrMinor: 0,
  },
  {
    titleKm: 'ចំណាយសរុប',
    titleEn: 'Total Expenses',
    icon: ArrowDownRight,
    iconClass: 'bg-red-500/10 text-red-600',
    usdMinor: 0,
    khrMinor: 0,
  },
  {
    titleKm: 'សន្សំសុទ្ធ',
    titleEn: 'Net Savings',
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
  { label: 'Git repository', done: false },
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
  return (
    <div className="min-h-screen">
      {/* Top header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy text-white">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <p className="text-base font-bold tracking-tight">MY FINANCE APP</p>
              <p className="text-xs text-slate-500">កម្មវិធីគ្រប់គ្រងហិរញ្ញវត្ថុផ្ទាល់ខ្លួន</p>
            </div>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
            v0.1.0
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {/* Welcome banner */}
        <section className="overflow-hidden rounded-2xl bg-linear-to-br from-navy to-primary p-6 text-white shadow-lg sm:p-8">
          <p className="text-sm font-medium text-blue-200">Personal Finance Management</p>
          <h1 className="mt-2 text-2xl font-bold leading-snug sm:text-3xl">
            សូមស្វាគមន៍មកកាន់ MY FINANCE APP
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-blue-100 sm:text-base">
            កត់ត្រាចំណូល ចំណាយ និងតាមដានសមតុល្យប្រចាំថ្ងៃ ជាប្រាក់ដុល្លារ (USD) និងប្រាក់រៀល (KHR)។
            ទិន្នន័យទាំងអស់រក្សាទុកនៅលើឧបករណ៍របស់អ្នកតែប៉ុណ្ណោះ។
          </p>
          <div className="mt-5 flex flex-wrap gap-2 text-xs font-medium">
            <span className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5">
              <WifiOff className="h-3.5 w-3.5" /> Offline-first
            </span>
            <span className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5">
              <ShieldCheck className="h-3.5 w-3.5" /> Data stays on this device
            </span>
            <span className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5">
              <Landmark className="h-3.5 w-3.5" /> USD + KHR
            </span>
          </div>
        </section>

        {/* Summary cards: USD and KHR are always shown separately */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {summaryCards.map((card) => {
            const Icon = card.icon
            return (
              <article
                key={card.titleEn}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm font-semibold">{card.titleKm}</p>
                    <p className="text-xs text-slate-500">{card.titleEn}</p>
                  </div>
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
          <h2 className="text-base font-semibold">ការរៀបចំ Development Environment</h2>
          <p className="text-xs text-slate-500">Phase 2 – Development Environment</p>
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
        MY FINANCE APP · Built with React, TypeScript, Vite &amp; Tailwind CSS
      </footer>
    </div>
  )
}

export default App