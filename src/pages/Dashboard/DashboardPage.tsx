import {
  ArrowDownRight,
  ArrowUpRight,
  ChartPie,
  ChevronRight,
  Landmark,
  PiggyBank,
  ReceiptText,
  Target,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link as RouterLink } from 'react-router'
import { IncomeExpenseChart, type IncomeExpensePoint } from '../../components/charts/IncomeExpenseChart'
import { EmptyState } from '../../components/common/EmptyState'
import { SectionCard } from '../../components/common/SectionCard'
import { SegmentedControl } from '../../components/common/SegmentedControl'
import { useLanguage } from '../../hooks/useLanguage'
import { CURRENCIES, PERIODS, type Currency, type Period } from '../../types/finance'
import { formatFullDate } from '../../utils/date'
import { formatMoney } from '../../utils/money'

// ---------- Data (real values come from the Dexie database in Phase 4) ----------

type CurrencyTotals = {
  balance: number // minor units
  income: number // minor units, for the selected period
  expense: number // minor units, for the selected period
}

// Every value is 0 until we connect the database. USD and KHR stay separate.
const EMPTY_TOTALS: Record<Currency, CurrencyTotals> = {
  USD: { balance: 0, income: 0, expense: 0 },
  KHR: { balance: 0, income: 0, expense: 0 },
}

// ---------- Styles shared by the small link buttons ----------

const primaryLinkClass =
  'rounded-lg bg-primary px-3 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700'
const secondaryLinkClass =
  'rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:border-primary hover:text-primary'

type SummaryCard = {
  title: string
  subtitle: string
  amount: number
  icon: LucideIcon
  iconClass: string
}

export function DashboardPage() {
  const { t, language } = useLanguage()
  const [period, setPeriod] = useState<Period>('month')
  const [currency, setCurrency] = useState<Currency>('USD')

  // Read the date once when the page opens (a fixed value during re-renders).
  const [today] = useState(() => new Date())
  const year = today.getFullYear()
  const todayLabel = formatFullDate(today, language, t)

  // 12 months of the current year, all 0 for now.
  const chartData = useMemo<IncomeExpensePoint[]>(
    () =>
      t.date.monthsShort.map((label) => ({
        label,
        income: 0,
        expense: 0,
      })),
    [t],
  )

  const totals = EMPTY_TOTALS[currency]
  const periodLabel = t.dashboard.periods[period]

  const summaryCards: SummaryCard[] = [
    {
      title: t.summary.totalBalance,
      subtitle: t.dashboard.allAccounts,
      amount: totals.balance,
      icon: Landmark,
      iconClass: 'bg-primary/10 text-primary',
    },
    {
      title: t.summary.totalIncome,
      subtitle: periodLabel,
      amount: totals.income,
      icon: ArrowUpRight,
      iconClass: 'bg-success/10 text-success',
    },
    {
      title: t.summary.totalExpenses,
      subtitle: periodLabel,
      amount: totals.expense,
      icon: ArrowDownRight,
      iconClass: 'bg-red-500/10 text-red-600',
    },
    {
      title: t.summary.netSavings,
      subtitle: periodLabel,
      amount: totals.income - totals.expense, // Net Savings = Income - Expenses
      icon: PiggyBank,
      iconClass: 'bg-warning/15 text-amber-600',
    },
  ]

  return (
    <div className="space-y-6">
      {/* Title row with period and currency switches */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight sm:text-2xl">{t.dashboard.overview}</h2>
          <p className="mt-1 text-sm text-slate-500">{todayLabel}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <SegmentedControl
            ariaLabel={t.dashboard.periodLabel}
            value={period}
            onChange={setPeriod}
            options={PERIODS.map((value) => ({ value, label: t.dashboard.periods[value] }))}
          />
          <SegmentedControl
            ariaLabel={t.dashboard.currencyLabel}
            value={currency}
            onChange={setCurrency}
            options={CURRENCIES.map((value) => ({ value, label: value }))}
          />
        </div>
      </div>

      {/* Summary cards (selected currency only, never mixed) */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map((card) => {
          const Icon = card.icon
          return (
            <article
              key={card.title}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{card.title}</p>
                  <p className="truncate text-xs text-slate-500">{card.subtitle}</p>
                </div>
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${card.iconClass}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
              </div>
              <p className="mt-4 truncate text-2xl font-bold tabular-nums">
                {formatMoney(card.amount, currency)}
              </p>
            </article>
          )
        })}
      </section>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-3">
        <SectionCard
          className="lg:col-span-2"
          title={t.dashboard.incomeVsExpense}
          subtitle={`${year} · ${currency}`}
        >
          <IncomeExpenseChart
            data={chartData}
            currency={currency}
            incomeLabel={t.dashboard.income}
            expenseLabel={t.dashboard.expenses}
          />
        </SectionCard>

        <SectionCard title={t.dashboard.expenseByCategory} subtitle={`${periodLabel} · ${currency}`}>
          <EmptyState icon={ChartPie} message={t.dashboard.noExpenses} />
        </SectionCard>
      </div>

      {/* Recent transactions and accounts */}
      <div className="grid gap-6 lg:grid-cols-3">
        <SectionCard
          className="lg:col-span-2"
          title={t.dashboard.recentTransactions}
          action={
            <RouterLink
              to="/transactions"
              className="flex shrink-0 items-center gap-1 text-sm font-medium text-primary hover:underline"
            >
              {t.dashboard.viewAll}
              <ChevronRight className="h-4 w-4" />
            </RouterLink>
          }
        >
          <EmptyState icon={ReceiptText} message={t.dashboard.noTransactions}>
            <RouterLink to="/income/new" className={primaryLinkClass}>
              {t.nav.addIncome}
            </RouterLink>
            <RouterLink to="/expense/new" className={secondaryLinkClass}>
              {t.nav.addExpense}
            </RouterLink>
          </EmptyState>
        </SectionCard>

        <SectionCard title={t.dashboard.accountBalances}>
          <EmptyState icon={Wallet} message={t.dashboard.noAccounts}>
            <RouterLink to="/accounts" className={secondaryLinkClass}>
              {t.dashboard.manageAccounts}
            </RouterLink>
          </EmptyState>
        </SectionCard>
      </div>

      {/* Budgets and savings */}
      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard title={t.dashboard.budgetOverview} subtitle={t.dashboard.periods.month}>
          <EmptyState icon={Target} message={t.dashboard.noBudgets}>
            <RouterLink to="/budgets" className={secondaryLinkClass}>
              {t.dashboard.setBudget}
            </RouterLink>
          </EmptyState>
        </SectionCard>

        <SectionCard title={t.dashboard.savingsProgress}>
          <EmptyState icon={PiggyBank} message={t.dashboard.noSavings}>
            <RouterLink to="/savings" className={secondaryLinkClass}>
              {t.dashboard.createGoal}
            </RouterLink>
          </EmptyState>
        </SectionCard>
      </div>
    </div>
  )
}