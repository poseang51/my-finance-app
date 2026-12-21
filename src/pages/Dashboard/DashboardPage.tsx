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
import { CategoryIcon } from '../../components/common/CategoryIcon'
import { EmptyState } from '../../components/common/EmptyState'
import { SectionCard } from '../../components/common/SectionCard'
import { SegmentedControl } from '../../components/common/SegmentedControl'
import { useFinanceData } from '../../hooks/useFinanceData'
import { useLanguage } from '../../hooks/useLanguage'
import {
  calculateBalances,
  expensesByCategory,
  monthlyIncomeExpense,
  sumIncomeExpense,
  totalBalance,
} from '../../services/balanceService'
import { sortNewestFirst } from '../../services/transactionService'
import type { Category } from '../../types/database'
import { CURRENCIES, PERIODS, type Currency, type Period } from '../../types/finance'
import { formatFullDate, formatShortDate, getPeriodRange } from '../../utils/date'
import { formatMoney } from '../../utils/money'

// ---------- Styles shared by the small link buttons ----------

const primaryLinkClass =
  'rounded-lg bg-primary px-3 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700'
const secondaryLinkClass =
  'rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:border-primary hover:text-primary'

const RECENT_COUNT = 5
const TOP_CATEGORY_COUNT = 5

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

  // Live data from the database (undefined while loading).
  const data = useFinanceData()
  const accounts = useMemo(() => data?.accounts ?? [], [data])
  const categories = useMemo(() => data?.categories ?? [], [data])
  const transactions = useMemo(() => data?.transactions ?? [], [data])

  // ---------- Calculations (USD and KHR are always kept separate) ----------

  const balances = useMemo(() => calculateBalances(accounts, transactions), [accounts, transactions])
  const range = useMemo(() => getPeriodRange(period, today), [period, today])
  const totals = useMemo(
    () => sumIncomeExpense(transactions, currency, range),
    [transactions, currency, range],
  )
  const balance = totalBalance(accounts, balances, currency)

  const chartData = useMemo<IncomeExpensePoint[]>(() => {
    const months = monthlyIncomeExpense(transactions, currency, year)
    return months.map((month, index) => ({ label: t.date.monthsShort[index], ...month }))
  }, [transactions, currency, year, t])

  const categoryById = useMemo(
    () => new Map<string, Category>(categories.map((category) => [category.id, category])),
    [categories],
  )
  const accountById = useMemo(() => new Map(accounts.map((account) => [account.id, account])), [accounts])
  const categoryName = (category: Category) => (language === 'km' ? category.nameKm : category.nameEn)

  const topCategories = useMemo(
    () => expensesByCategory(transactions, currency, range).slice(0, TOP_CATEGORY_COUNT),
    [transactions, currency, range],
  )
  const topCategoryMax = topCategories[0]?.amount ?? 0

  const recent = useMemo(() => sortNewestFirst(transactions).slice(0, RECENT_COUNT), [transactions])
  const activeAccounts = accounts.filter((account) => account.status === 'active')

  const periodLabel = t.dashboard.periods[period]

  const summaryCards: SummaryCard[] = [
    {
      title: t.summary.totalBalance,
      subtitle: t.dashboard.allAccounts,
      amount: balance,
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
          {topCategories.length === 0 ? (
            <EmptyState icon={ChartPie} message={t.dashboard.noExpenses} />
          ) : (
            <ul className="space-y-4">
              {topCategories.map((item) => {
                const category = categoryById.get(item.categoryId)
                if (!category) return null
                const percent = topCategoryMax > 0 ? (item.amount / topCategoryMax) * 100 : 0
                return (
                  <li key={item.categoryId} className="flex items-center gap-3">
                    <CategoryIcon icon={category.icon} color={category.color} />
                    <div className="min-w-0 flex-1">
                      <div className="flex justify-between gap-2 text-sm">
                        <span className="truncate">{categoryName(category)}</span>
                        <span className="shrink-0 font-medium tabular-nums">
                          {formatMoney(item.amount, currency)}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 rounded-full bg-slate-100">
                        <div
                          className="h-1.5 rounded-full"
                          style={{ width: `${percent}%`, backgroundColor: category.color }}
                        />
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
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
          {recent.length === 0 ? (
            <EmptyState icon={ReceiptText} message={t.dashboard.noTransactions}>
              <RouterLink to="/income/new" className={primaryLinkClass}>
                {t.nav.addIncome}
              </RouterLink>
              <RouterLink to="/expense/new" className={secondaryLinkClass}>
                {t.nav.addExpense}
              </RouterLink>
            </EmptyState>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recent.map((item) => {
                const category = item.categoryId ? categoryById.get(item.categoryId) : undefined
                const account = accountById.get(item.accountId)
                const destination = item.destinationAccountId
                  ? accountById.get(item.destinationAccountId)
                  : undefined

                const title =
                  item.type === 'transfer'
                    ? t.nav.transfer
                    : category
                      ? categoryName(category)
                      : '—'
                const accountText =
                  item.type === 'transfer'
                    ? `${account?.name ?? '—'} → ${destination?.name ?? '—'}`
                    : (account?.name ?? '—')
                const sign = item.type === 'income' ? '+' : item.type === 'expense' ? '−' : ''
                const amountClass =
                  item.type === 'income'
                    ? 'text-success'
                    : item.type === 'expense'
                      ? 'text-red-600'
                      : 'text-slate-700'

                return (
                  <li key={item.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <CategoryIcon
                      icon={item.type === 'transfer' ? 'ArrowLeftRight' : (category?.icon ?? '')}
                      color={item.type === 'transfer' ? '#2563eb' : (category?.color ?? '#64748b')}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{title}</p>
                      <p className="truncate text-xs text-slate-500">
                        {accountText} · {formatShortDate(item.transactionDate, language, t)}
                        {item.note && ` · ${item.note}`}
                      </p>
                    </div>
                    <p className={`shrink-0 text-sm font-semibold tabular-nums ${amountClass}`}>
                      {sign}
                      {formatMoney(item.amountMinor, item.currency)}
                    </p>
                  </li>
                )
              })}
            </ul>
          )}
        </SectionCard>

        <SectionCard title={t.dashboard.accountBalances}>
          {activeAccounts.length === 0 ? (
            <EmptyState icon={Wallet} message={t.dashboard.noAccounts}>
              <RouterLink to="/accounts" className={secondaryLinkClass}>
                {t.dashboard.manageAccounts}
              </RouterLink>
            </EmptyState>
          ) : (
            <ul className="divide-y divide-slate-100">
              {activeAccounts.map((account) => (
                <li key={account.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{account.name}</p>
                    <p className="text-xs text-slate-500">
                      {t.accountTypes[account.type]} · {account.currency}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-semibold tabular-nums">
                    {formatMoney(balances.get(account.id) ?? 0, account.currency)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      {/* Budgets and savings (Phase 6) */}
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
