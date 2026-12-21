import {
  ArrowDownRight,
  ArrowUpRight,
  ChartPie,
  Download,
  Percent,
  Printer,
  Scale,
  type LucideIcon,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { CategoryDonut } from '../../components/charts/CategoryDonut'
import { IncomeExpenseChart } from '../../components/charts/IncomeExpenseChart'
import { CategoryIcon } from '../../components/common/CategoryIcon'
import { EmptyState } from '../../components/common/EmptyState'
import { SectionCard } from '../../components/common/SectionCard'
import { SegmentedControl } from '../../components/common/SegmentedControl'
import { useFinanceData } from '../../hooks/useFinanceData'
import { useDefaultCurrency } from '../../hooks/useDefaultCurrency'
import { useLanguage } from '../../hooks/useLanguage'
import { sumIncomeExpense } from '../../services/balanceService'
import { daysInRange, monthlyTotalsInRange, totalsByAccount, totalsByCategory } from '../../services/reportService'
import { sortNewestFirst } from '../../services/transactionService'
import type { CategoryType } from '../../types/database'
import { CURRENCIES } from '../../types/finance'
import { buildTransactionsCsv, downloadTextFile } from '../../utils/csv'
import {
  formatShortDate,
  isInRange,
  monthRange,
  shiftMonth,
  toISODate,
  toYearMonth,
  type DateRange,
} from '../../utils/date'
import { formatMoney } from '../../utils/money'
import { inputClass, labelClass } from '../Transactions/TransactionFormPage'

const PRESETS = ['thisMonth', 'lastMonth', 'last3Months', 'thisYear', 'lastYear', 'custom'] as const
type Preset = (typeof PRESETS)[number]

const toolButtonClass =
  'flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:border-primary hover:text-primary'

type SummaryCard = {
  title: string
  value: string
  note?: string
  icon: LucideIcon
  iconClass: string
  valueClass?: string
}

export function ReportsPage() {
  const { t, language } = useLanguage()
  const data = useFinanceData()

  const [today] = useState(() => new Date())
  const thisMonth = toYearMonth(today)
  const [preset, setPreset] = useState<Preset>('thisMonth')
  const [currency, setCurrency] = useDefaultCurrency()
  const [customFrom, setCustomFrom] = useState(() => monthRange(thisMonth).start)
  const [customTo, setCustomTo] = useState(() => toISODate(today))
  const [categoryType, setCategoryType] = useState<CategoryType>('expense')

  // The dates covered by the chosen period.
  const range: DateRange = useMemo(() => {
    const year = today.getFullYear()
    switch (preset) {
      case 'thisMonth':
        return monthRange(thisMonth)
      case 'lastMonth':
        return monthRange(shiftMonth(thisMonth, -1))
      case 'last3Months':
        return { start: monthRange(shiftMonth(thisMonth, -2)).start, end: monthRange(thisMonth).end }
      case 'thisYear':
        return { start: `${year}-01-01`, end: `${year}-12-31` }
      case 'lastYear':
        return { start: `${year - 1}-01-01`, end: `${year - 1}-12-31` }
      default: {
        const from = customFrom || customTo
        const to = customTo || customFrom
        return from <= to ? { start: from, end: to } : { start: to, end: from }
      }
    }
  }, [preset, thisMonth, today, customFrom, customTo])

  const transactions = useMemo(() => data?.transactions ?? [], [data])
  const totals = useMemo(() => sumIncomeExpense(transactions, currency, range), [transactions, currency, range])
  const months = useMemo(() => monthlyTotalsInRange(transactions, currency, range), [transactions, currency, range])
  const categoryRows = useMemo(
    () => totalsByCategory(transactions, categoryType, currency, range),
    [transactions, categoryType, currency, range],
  )
  const accountRows = useMemo(() => totalsByAccount(transactions, currency, range), [transactions, currency, range])

  if (!data) return null

  const categoryById = new Map(data.categories.map((category) => [category.id, category]))
  const categoryName = (id: string) => {
    const category = categoryById.get(id)
    if (!category) return '—'
    return language === 'km' ? category.nameKm : category.nameEn
  }

  const net = totals.income - totals.expense
  const savingsRate = totals.income > 0 ? Math.round((net / totals.income) * 100) : null
  const multiYear = range.start.slice(0, 4) !== range.end.slice(0, 4)
  const chartData = months.map((row) => {
    const [year, month] = row.month.split('-').map(Number)
    const name = t.date.monthsShort[month - 1]
    return { label: multiYear ? `${name} ${String(year).slice(2)}` : name, income: row.income, expense: row.expense }
  })

  // All transactions of the chosen period and currency (transfers included), newest first.
  function exportCsv() {
    const rows = sortNewestFirst(
      transactions.filter(
        (item) =>
          isInRange(item.transactionDate, range) &&
          (item.currency === currency || item.destinationCurrency === currency),
      ),
    )
    const accountById = new Map(data?.accounts.map((account) => [account.id, account]))
    const csv = buildTransactionsCsv(rows, categoryById, accountById, language, t)
    downloadTextFile(`my-finance-report-${currency}-${range.start}-to-${range.end}.csv`, csv)
  }

  const categoryTotal = categoryRows.reduce((sum, row) => sum + row.amount, 0)
  const accounts = data.accounts.filter((account) => account.currency === currency && accountRows.has(account.id))

  const cards: SummaryCard[] = [
    {
      title: t.reports.income,
      value: formatMoney(totals.income, currency),
      icon: ArrowUpRight,
      iconClass: 'bg-success/10 text-success',
    },
    {
      title: t.reports.expenses,
      value: formatMoney(totals.expense, currency),
      note: `${t.reports.avgDaily}: ${formatMoney(Math.round(totals.expense / daysInRange(range)), currency)}`,
      icon: ArrowDownRight,
      iconClass: 'bg-red-50 text-red-600',
    },
    {
      title: t.reports.net,
      value: formatMoney(net, currency),
      icon: Scale,
      iconClass: 'bg-primary/10 text-primary',
      valueClass: net < 0 ? 'text-red-600' : '',
    },
    {
      title: t.reports.savingsRate,
      value: savingsRate === null ? '—' : `${savingsRate}%`,
      icon: Percent,
      iconClass: 'bg-warning/15 text-amber-600',
      valueClass: savingsRate !== null && savingsRate < 0 ? 'text-red-600' : '',
    },
  ]

  return (
    <div className="space-y-6">
      {/* Period and currency */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:flex-row lg:items-end lg:justify-between">
        <div className="grid flex-1 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="report-period" className={labelClass}>
              {t.reports.period}
            </label>
            <select
              id="report-period"
              value={preset}
              onChange={(event) => setPreset(event.target.value as Preset)}
              className={inputClass}
            >
              {PRESETS.map((value) => (
                <option key={value} value={value}>
                  {t.reports.presets[value]}
                </option>
              ))}
            </select>
          </div>
          {preset === 'custom' ? (
            <>
              <div>
                <label htmlFor="report-from" className={labelClass}>
                  {t.reports.from}
                </label>
                <input id="report-from" type="date" value={customFrom} onChange={(event) => setCustomFrom(event.target.value)} className={inputClass} />
              </div>
              <div>
                <label htmlFor="report-to" className={labelClass}>
                  {t.reports.to}
                </label>
                <input id="report-to" type="date" value={customTo} onChange={(event) => setCustomTo(event.target.value)} className={inputClass} />
              </div>
            </>
          ) : (
            <p className="self-center text-sm text-slate-500 sm:col-span-2 sm:pt-6">
              {formatShortDate(range.start, language, t)} – {formatShortDate(range.end, language, t)}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl
            ariaLabel={t.dashboard.currencyLabel}
            value={currency}
            onChange={setCurrency}
            options={CURRENCIES.map((value) => ({ value, label: value }))}
          />
          <button
            type="button"
            onClick={exportCsv}
            title={t.csv.exportHint}
            className={`${toolButtonClass} print:hidden`}
          >
            <Download className="h-4 w-4" />
            {t.csv.exportCsv}
          </button>
          <button type="button" onClick={() => window.print()} className={`${toolButtonClass} print:hidden`}>
            <Printer className="h-4 w-4" />
            {t.csv.print}
          </button>
        </div>
      </div>
      <p className="-mt-3 text-xs text-slate-500">{t.reports.currencyNote.replace('{currency}', currency)}</p>

      {/* Summary */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <div key={card.title} className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm font-medium text-slate-600">{card.title}</p>
              <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${card.iconClass}`}>
                <card.icon className="h-5 w-5" />
              </div>
            </div>
            <p className={`mt-2 truncate text-2xl font-bold tabular-nums ${card.valueClass ?? ''}`}>{card.value}</p>
            {card.note && <p className="mt-1 text-xs text-slate-500 tabular-nums">{card.note}</p>}
          </div>
        ))}
      </div>

      {/* Month by month */}
      <SectionCard title={t.reports.byMonth} subtitle={currency}>
        <IncomeExpenseChart
          data={chartData}
          currency={currency}
          incomeLabel={t.reports.income}
          expenseLabel={t.reports.expenses}
        />
      </SectionCard>

      <div className="space-y-6">
        {/* By category */}
        <SectionCard
          title={t.reports.byCategory}
          subtitle={currency}
          action={
            <SegmentedControl
              ariaLabel={t.reports.byCategory}
              value={categoryType}
              onChange={setCategoryType}
              options={[
                { value: 'expense', label: t.reports.expenses },
                { value: 'income', label: t.reports.income },
              ]}
            />
          }
        >
          {categoryRows.length === 0 ? (
            <EmptyState icon={ChartPie} message={t.reports.noData} />
          ) : (
            <div className="grid items-center gap-6 lg:grid-cols-2">
              <CategoryDonut
                currency={currency}
                centerLabel={t.reports.total}
                centerValue={formatMoney(categoryTotal, currency)}
                data={categoryRows.map((row) => ({
                  name: categoryName(row.categoryId),
                  value: row.amount,
                  color: categoryById.get(row.categoryId)?.color ?? '#64748b',
                }))}
              />
              <ul className="divide-y divide-slate-100">
                {categoryRows.map((row) => {
                  const category = categoryById.get(row.categoryId)
                  return (
                    <li key={row.categoryId} className="flex items-center gap-3 py-2.5">
                      {category && <CategoryIcon icon={category.icon} color={category.color} />}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{categoryName(row.categoryId)}</p>
                        <p className="text-xs text-slate-500">
                          {t.reports.count}: {row.count}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-semibold tabular-nums">{formatMoney(row.amount, currency)}</p>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {Math.round((row.amount / categoryTotal) * 100)}%
                        </p>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
        </SectionCard>

        {/* By account */}
        <SectionCard title={t.reports.byAccount} subtitle={currency}>
          {accounts.length === 0 ? (
            <EmptyState icon={ChartPie} message={t.reports.noData} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-md text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                    <th className="py-2 pr-3 font-medium">{t.reports.account}</th>
                    <th className="py-2 pr-3 text-right font-medium">{t.reports.income}</th>
                    <th className="py-2 pr-3 text-right font-medium">{t.reports.expenses}</th>
                    <th className="py-2 pr-3 text-right font-medium">{t.reports.transfersIn}</th>
                    <th className="py-2 text-right font-medium">{t.reports.transfersOut}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {accounts.map((account) => {
                    const row = accountRows.get(account.id)
                    if (!row) return null
                    return (
                      <tr key={account.id}>
                        <td className="py-2.5 pr-3 font-medium">{account.name}</td>
                        <td className="py-2.5 pr-3 text-right text-success">{formatMoney(row.income, currency)}</td>
                        <td className="py-2.5 pr-3 text-right text-red-600">{formatMoney(row.expense, currency)}</td>
                        <td className="py-2.5 pr-3 text-right text-slate-600">{formatMoney(row.transferIn, currency)}</td>
                        <td className="py-2.5 text-right text-slate-600">{formatMoney(row.transferOut, currency)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  )
}
