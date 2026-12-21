import {
  ArrowDownRight,
  ArrowUpRight,
  ChartPie,
  ChevronRight,
  Coins,
  Landmark,
  PiggyBank,
  ReceiptText,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { Link as RouterLink } from 'react-router'
import { IncomeExpenseChart, type IncomeExpensePoint } from '../../components/charts/IncomeExpenseChart'
import { CategoryIcon } from '../../components/common/CategoryIcon'
import { BudgetOverview } from '../../components/dashboard/BudgetOverview'
import { SavingsOverview } from '../../components/dashboard/SavingsOverview'
import { DueRecurringCard } from '../../components/recurring/DueRecurringCard'
import { EmptyState } from '../../components/common/EmptyState'
import { SectionCard } from '../../components/common/SectionCard'
import { SegmentedControl } from '../../components/common/SegmentedControl'
import { TransactionRow } from '../../components/transactions/TransactionRow'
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
import { formatFullDate, formatMonth, getPeriodRange, toYearMonth } from '../../utils/date'
import { getSetting } from '../../services/settingsService'
import { convertWithRate, formatMoney } from '../../utils/money'
import { editTransactionPath } from '../../utils/routes'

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
  // Optional comparison with the period before. goodWhenUp: income up = good, expense up = bad.
  compare?: { previous: number; goodWhenUp: boolean }
}

// "+12% vs last month" line under a summary card.
function CompareLine({
  amount,
  compare,
  currency,
  label,
}: {
  amount: number
  compare: { previous: number; goodWhenUp: boolean }
  currency: Currency
  label: string
}) {
  const { previous, goodWhenUp } = compare
  const diff = amount - previous
  const percent = previous !== 0 ? Math.round((diff / Math.abs(previous)) * 100) : null
  const good = diff === 0 ? null : diff > 0 === goodWhenUp
  const color = good === null ? 'text-slate-500' : good ? 'text-success' : 'text-red-600'
  const arrow = diff > 0 ? '▲' : diff < 0 ? '▼' : '='
  return (
    <p className="mt-1 truncate text-xs text-slate-500">
      <span className={`font-semibold ${color}`}>
        {arrow} {percent !== null ? `${Math.abs(percent)}%` : formatMoney(Math.abs(diff), currency)}
      </span>{' '}
      {label.replace('{amount}', formatMoney(previous, currency))}
    </p>
  )
}

export function DashboardPage() {
  const { t, language } = useLanguage()
  const [period, setPeriod] = useState<Period>('month')

  // Currency: the one you tap, otherwise the default currency from Settings.
  const settings = useLiveQuery(async () => ({
    currency: await getSetting('defaultCurrency'),
    rate: await getSetting('exchangeRateKhrPerUsd'),
  }))
  const [chosenCurrency, setCurrency] = useState<Currency | null>(null)
  const currency: Currency = chosenCurrency ?? settings?.currency ?? 'USD'
  const rate = settings?.rate ?? null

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

  // The same totals for the period before (yesterday, last month or last year), to compare.
  const previousTotals = useMemo(() => {
    const y = today.getFullYear()
    const m = today.getMonth()
    const before =
      period === 'day' ? new Date(y, m, today.getDate() - 1) : period === 'month' ? new Date(y, m - 1, 1) : new Date(y - 1, 0, 1)
    return sumIncomeExpense(transactions, currency, getPeriodRange(period, before))
  }, [transactions, currency, period, today])

  // Combined total of ALL accounts in the selected currency.
  // Only possible with an exchange rate that YOU saved in Settings (never guessed).
  const otherCurrency: Currency = currency === 'USD' ? 'KHR' : 'USD'
  const otherBalance = totalBalance(accounts, balances, otherCurrency)
  const combined = rate === null ? null : balance + convertWithRate(otherBalance, otherCurrency, currency, rate)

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
      compare: { previous: previousTotals.income, goodWhenUp: true },
    },
    {
      title: t.summary.totalExpenses,
      subtitle: periodLabel,
      amount: totals.expense,
      icon: ArrowDownRight,
      iconClass: 'bg-red-500/10 text-red-600',
      compare: { previous: previousTotals.expense, goodWhenUp: false },
    },
    {
      title: t.summary.netSavings,
      subtitle: periodLabel,
      amount: totals.income - totals.expense, // Net Savings = Income - Expenses
      icon: PiggyBank,
      iconClass: 'bg-warning/15 text-amber-600',
      compare: { previous: previousTotals.income - previousTotals.expense, goodWhenUp: true },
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

      {/* Combined total: USD + KHR together, converted with your saved rate */}
      <section className="flex flex-col gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Coins className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold">{t.dashboard.combinedTitle}</p>
            <p className="text-xs text-slate-500">
              {formatMoney(balance, currency)} + {formatMoney(otherBalance, otherCurrency)}
              {rate !== null && ` · ${t.dashboard.combinedRate.replace('{rate}', formatMoney(rate, 'KHR'))}`}
            </p>
          </div>
        </div>
        {combined !== null ? (
          <p className="shrink-0 text-2xl font-bold tabular-nums">≈ {formatMoney(combined, currency)}</p>
        ) : (
          <RouterLink to="/settings" className={secondaryLinkClass}>
            {t.dashboard.setRate}
          </RouterLink>
        )}
      </section>

      {/* Repeating transactions whose date has come (hidden when none) */}
      <DueRecurringCard categoryById={categoryById} />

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
              {card.compare && (
                <CompareLine
                  amount={card.amount}
                  compare={card.compare}
                  currency={currency}
                  label={t.dashboard.compareTo[period]}
                />
              )}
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
              {recent.map((item) => (
                <li key={item.id}>
                  <TransactionRow
                    transaction={item}
                    categoryById={categoryById}
                    accountById={accountById}
                    to={editTransactionPath(item)}
                  />
                </li>
              ))}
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
        <SectionCard
          title={t.dashboard.budgetOverview}
          subtitle={`${formatMonth(toYearMonth(today), language, t)} · ${currency}`}
          action={
            <RouterLink
              to="/budgets"
              className="flex shrink-0 items-center gap-1 text-sm font-medium text-primary hover:underline"
            >
              {t.dashboard.viewAll}
              <ChevronRight className="h-4 w-4" />
            </RouterLink>
          }
        >
          <BudgetOverview
            month={toYearMonth(today)}
            currency={currency}
            transactions={transactions}
            categoryById={categoryById}
            linkClass={secondaryLinkClass}
          />
        </SectionCard>

        <SectionCard
          title={t.dashboard.savingsProgress}
          action={
            <RouterLink
              to="/savings"
              className="flex shrink-0 items-center gap-1 text-sm font-medium text-primary hover:underline"
            >
              {t.dashboard.viewAll}
              <ChevronRight className="h-4 w-4" />
            </RouterLink>
          }
        >
          <SavingsOverview linkClass={secondaryLinkClass} />
        </SectionCard>
      </div>
    </div>
  )
}
