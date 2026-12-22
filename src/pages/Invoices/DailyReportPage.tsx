import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowDownLeft, ArrowUpRight, ChevronLeft, ChevronRight, Package, ShoppingCart, TrendingDown, TrendingUp } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link as RouterLink } from 'react-router'
import { EmptyState } from '../../components/common/EmptyState'
import { SectionCard } from '../../components/common/SectionCard'
import { SalesTabs } from '../../components/invoice/SalesTabs'
import { db } from '../../database/db'
import { useDefaultCurrency } from '../../hooks/useDefaultCurrency'
import { useLanguage } from '../../hooks/useLanguage'
import { buildDailyReport, nextDay, previousDay } from '../../services/dailyReport'
import type { Currency } from '../../types/finance'
import { formatShortDate, toISODate } from '../../utils/date'
import { formatMoney } from '../../utils/money'

// Daily report ("close the day"): what came in, what went out, how much is in each account
// at the end of the day, which items were sold, and the same numbers for the day before.
export function DailyReportPage() {
  const { t, language } = useLanguage()
  const dr = t.dailyReport
  const [defaultCurrency] = useDefaultCurrency()
  const [today] = useState(() => toISODate(new Date()))
  const [date, setDate] = useState(today)
  const [chosenCurrency, setCurrency] = useState<Currency | null>(null)
  const currency = chosenCurrency ?? defaultCurrency ?? 'USD'

  const data = useLiveQuery(async () => ({
    accounts: await db.accounts.orderBy('sortOrder').toArray(),
    transactions: await db.transactions.toArray(),
    invoices: await db.invoices.toArray(),
    categories: await db.categories.toArray(),
  }))
  const report = useMemo(
    () => data && buildDailyReport(date, currency, data.accounts, data.transactions, data.invoices),
    [data, date, currency],
  )
  if (!data || !report) return null

  const money = (minor: number) => formatMoney(minor, currency)
  const categoryName = (id: string | null) => {
    const category = data.categories.find((item) => item.id === id)
    return category ? (language === 'km' ? category.nameKm : category.nameEn) : ''
  }
  const accountName = (id: string) => data.accounts.find((item) => item.id === id)?.name ?? ''
  const dayLabel =
    date === today ? dr.today : date === previousDay(today) ? dr.yesterday : formatShortDate(date, language, t)

  // "+$40 vs the day before" (or "same as the day before").
  const compare = (now: number, before: number) => {
    const difference = now - before
    if (difference === 0) return dr.same
    return `${difference > 0 ? '+' : '−'}${money(Math.abs(difference))} ${dr.vsBefore}`
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <SalesTabs />

      {/* Day and currency */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label={dr.previous}
            onClick={() => setDate(previousDay(date))}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white hover:border-primary"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <label className="relative">
            <span className="sr-only">{dr.date}</span>
            <input
              type="date"
              value={date}
              max={today}
              onChange={(event) => setDate(event.target.value || today)}
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold"
            />
          </label>
          <button
            type="button"
            aria-label={dr.next}
            disabled={date >= today}
            onClick={() => setDate(nextDay(date))}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white hover:border-primary disabled:opacity-40"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
          <span className="text-base font-bold text-navy">{dayLabel}</span>
        </div>
        <div className="grid w-44 shrink-0 grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-white p-1">
          {(['USD', 'KHR'] as const).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => setCurrency(code)}
              className={`rounded-lg py-1.5 text-sm font-semibold transition ${
                currency === code ? 'bg-primary text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {code === 'USD' ? '$ USD' : '៛ KHR'}
            </button>
          ))}
        </div>
      </div>

      {/* Totals */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label={dr.sales}
          value={money(report.sales)}
          note={`${dr.salesCount.replace('{n}', String(report.salesCount))} · ${compare(report.sales, report.previous.sales)}`}
          tone="blue"
        />
        <Stat label={dr.income} value={money(report.income)} note={compare(report.income, report.previous.income)} tone="green" />
        <Stat label={dr.expense} value={money(report.expense)} note={compare(report.expense, report.previous.expense)} tone="red" />
        <Stat
          label={dr.net}
          value={`${report.net < 0 ? '−' : ''}${money(Math.abs(report.net))}`}
          note={compare(report.net, report.previous.net)}
          tone={report.net < 0 ? 'red' : 'green'}
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <RouterLink
          to="/invoices/quick"
          className="flex items-center gap-1.5 rounded-xl bg-green-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-green-700"
        >
          <ShoppingCart className="h-4 w-4" />
          {t.quickSale.tab}
        </RouterLink>
        <RouterLink
          to="/expense/new"
          className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-600 shadow-sm hover:border-red-300"
        >
          <TrendingDown className="h-4 w-4" />
          {dr.addExpense}
        </RouterLink>
      </div>

      {/* Money in each account */}
      <SectionCard title={dr.accountsTitle} subtitle={dr.accountsSubtitle}>
        {report.accounts.length === 0 ? (
          <p className="text-sm text-slate-500">{t.invoices.noAccountInCurrency.replace('{currency}', currency)}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500">
                  <th className="py-2 font-medium">{dr.account}</th>
                  <th className="py-2 text-right font-medium">{dr.moneyIn}</th>
                  <th className="py-2 text-right font-medium">{dr.moneyOut}</th>
                  <th className="py-2 text-right font-medium">{dr.closing}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.accounts.map((row) => (
                  <tr key={row.account.id}>
                    <td className="py-2.5 font-medium">{row.account.name}</td>
                    <td className="py-2.5 text-right text-green-700 tabular-nums">{row.moneyIn ? `+${money(row.moneyIn)}` : '-'}</td>
                    <td className="py-2.5 text-right text-red-600 tabular-nums">{row.moneyOut ? `−${money(row.moneyOut)}` : '-'}</td>
                    <td className="py-2.5 text-right font-bold tabular-nums">{money(row.closing)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      {/* Items sold */}
      <SectionCard title={dr.itemsTitle} subtitle={dr.itemsSubtitle}>
        {report.items.length === 0 ? (
          <EmptyState icon={Package} message={dr.noItems} />
        ) : (
          <ul className="divide-y divide-slate-100">
            {report.items.map((item) => (
              <li key={item.name} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span className="min-w-0 flex-1 truncate font-medium">{item.name}</span>
                <span className="shrink-0 text-slate-500 tabular-nums">× {Math.round(item.quantity * 100) / 100}</span>
                <span className="w-24 shrink-0 text-right font-semibold tabular-nums">{money(item.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>

      {/* Every income and expense of the day */}
      <SectionCard title={dr.listTitle}>
        {report.transactions.length === 0 ? (
          <EmptyState icon={TrendingUp} message={dr.noTransactions} />
        ) : (
          <ul className="divide-y divide-slate-100">
            {report.transactions.map((item) => (
              <li key={item.id}>
                <RouterLink to={`/transactions/${item.id}/edit`} className="flex items-center gap-3 py-2.5 text-sm hover:bg-slate-50">
                  {item.type === 'income' ? (
                    <ArrowDownLeft className="h-4 w-4 shrink-0 text-green-600" />
                  ) : (
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-red-500" />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{item.note || categoryName(item.categoryId)}</span>
                    <span className="block truncate text-xs text-slate-500">
                      {categoryName(item.categoryId)} · {accountName(item.accountId)}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 font-semibold tabular-nums ${item.type === 'income' ? 'text-green-700' : 'text-red-600'}`}
                  >
                    {item.type === 'income' ? '+' : '−'}
                    {money(item.amountMinor)}
                  </span>
                </RouterLink>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  )
}

type StatProps = { label: string; value: string; note: string; tone: 'blue' | 'green' | 'red' }

function Stat({ label, value, note, tone }: StatProps) {
  const color = { blue: 'text-primary', green: 'text-green-700', red: 'text-red-600' }[tone]
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className={`mt-1 text-xl font-bold tabular-nums ${color}`}>{value}</p>
      <p className="mt-0.5 text-xs text-slate-500">{note}</p>
    </div>
  )
}
