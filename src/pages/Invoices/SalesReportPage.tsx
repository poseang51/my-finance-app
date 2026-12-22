import { useLiveQuery } from 'dexie-react-hooks'
import { AlertTriangle, BarChart3, ChevronRight, Package, Phone, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link as RouterLink } from 'react-router'
import { EmptyState } from '../../components/common/EmptyState'
import { SectionCard } from '../../components/common/SectionCard'
import { ItemThumb } from '../../components/invoice/ItemThumb'
import { SalesTabs } from '../../components/invoice/SalesTabs'
import { db } from '../../database/db'
import { useDefaultCurrency } from '../../hooks/useDefaultCurrency'
import { useLanguage } from '../../hooks/useLanguage'
import { buildSalesReport, periodRange, SALES_PERIODS, type SalesPeriod } from '../../services/salesReport'
import type { Currency } from '../../types/finance'
import { formatShortDate, toISODate } from '../../utils/date'
import { formatMoney } from '../../utils/money'

const TOP_ITEMS = 10

// Sales report: income by customer, best-selling items, and who still owes money.
export function SalesReportPage() {
  const { t, language } = useLanguage()
  const sr = t.salesReport
  const [defaultCurrency] = useDefaultCurrency()
  const [today] = useState(() => toISODate(new Date()))
  const [period, setPeriod] = useState<SalesPeriod>('thisMonth')
  const [chosenCurrency, setCurrency] = useState<Currency | null>(null)
  const [showAllItems, setShowAllItems] = useState(false)
  const data = useLiveQuery(async () => ({
    invoices: await db.invoices.toArray(),
    customers: await db.customers.toArray(),
    catalog: await db.catalog_items.toArray(),
  }))
  const currency = chosenCurrency ?? defaultCurrency ?? 'USD'

  const report = useMemo(
    () => data && buildSalesReport(data.invoices, data.customers, currency, periodRange(period, today), today),
    [data, currency, period, today],
  )
  const photoByName = useMemo(
    () => new Map((data?.catalog ?? []).map((item) => [item.name.trim().toLowerCase(), item])),
    [data],
  )

  if (!data || !report) return null
  const money = (minor: number) => formatMoney(minor, currency)
  const maxIncome = report.byCustomer[0]?.total ?? 0
  const items = showAllItems ? report.topItems : report.topItems.slice(0, TOP_ITEMS)
  const quantityText = (value: number) => String(Math.round(value * 100) / 100)

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <SalesTabs />

      {/* Period and currency */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {SALES_PERIODS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setPeriod(item)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-medium transition ${
                period === item ? 'bg-navy text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {sr.periods[item]}
            </button>
          ))}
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
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label={sr.invoiced} value={money(report.invoiced.total)} note={sr.invoiceCount.replace('{n}', String(report.invoiced.count))} />
        <Stat label={sr.received} value={money(report.received.total)} note={sr.invoiceCount.replace('{n}', String(report.received.count))} tone="green" />
        <Stat
          label={sr.owed}
          value={money(report.owed.total)}
          note={
            report.owed.overdueCount > 0
              ? sr.overdueNote.replace('{amount}', money(report.owed.overdueTotal))
              : sr.invoiceCount.replace('{n}', String(report.owed.count))
          }
          tone={report.owed.overdueCount > 0 ? 'red' : 'blue'}
        />
        <Stat
          label={t.dailyReport.profit}
          value={`${report.profit.total < 0 ? '−' : ''}${money(Math.abs(report.profit.total))}`}
          note={
            report.profit.missingCost > 0
              ? t.dailyReport.missingCost.replace('{n}', String(report.profit.missingCost))
              : sr.profitNote
          }
          tone={report.profit.total < 0 ? 'red' : 'green'}
        />
      </div>
      <p className="-mt-3 text-xs text-slate-500">{sr.note}</p>

      {/* Who owes you */}
      <SectionCard title={sr.debtsTitle} subtitle={sr.debtsSubtitle}>
        {report.debts.length === 0 ? (
          <EmptyState icon={Users} message={sr.noDebts} />
        ) : (
          <ul className="divide-y divide-slate-100">
            {report.debts.map((debt) => (
              <li key={debt.customerId ?? 'none'} className="py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{debt.name || t.invoices.noCustomer}</p>
                    {debt.phone && (
                      <a href={`tel:${debt.phone.replace(/\s/g, '')}`} className="inline-flex items-center gap-1 text-xs text-primary">
                        <Phone className="h-3 w-3" />
                        {debt.phone}
                      </a>
                    )}
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-bold tabular-nums">{money(debt.total)}</p>
                    {debt.overdueTotal > 0 && (
                      <p className="inline-flex items-center gap-1 text-xs font-semibold text-red-600">
                        <AlertTriangle className="h-3 w-3" />
                        {sr.overdueNote.replace('{amount}', money(debt.overdueTotal))}
                      </p>
                    )}
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {debt.invoices.map((invoice) => (
                    <RouterLink
                      key={invoice.id}
                      to={`/invoices/${invoice.id}`}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs ${
                        invoice.overdue ? 'border-red-200 bg-red-50 text-red-700' : 'border-slate-200 text-slate-600'
                      }`}
                    >
                      <span className="font-semibold">{invoice.number}</span>
                      <span className="tabular-nums">{money(invoice.total)}</span>
                      {invoice.dueDate && <span>· {formatShortDate(invoice.dueDate, language, t)}</span>}
                      <ChevronRight className="h-3 w-3" />
                    </RouterLink>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>

      {/* Income by customer */}
      <SectionCard title={sr.byCustomerTitle} subtitle={sr.byCustomerSubtitle}>
        {report.byCustomer.length === 0 ? (
          <EmptyState icon={BarChart3} message={sr.noIncome} />
        ) : (
          <ul className="space-y-3">
            {report.byCustomer.map((row, index) => (
              <li key={row.customerId ?? 'none'}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <p className="min-w-0 truncate">
                    <span className="mr-2 text-slate-400 tabular-nums">{index + 1}.</span>
                    <span className="font-medium">{row.name || t.invoices.noCustomer}</span>
                    <span className="ml-2 text-xs text-slate-500">{sr.invoiceCount.replace('{n}', String(row.count))}</span>
                  </p>
                  <p className="shrink-0 font-semibold tabular-nums">{money(row.total)}</p>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-green-500"
                    style={{ width: `${maxIncome ? Math.max(2, (row.total / maxIncome) * 100) : 0}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>

      {/* Best-selling items */}
      <SectionCard title={sr.topItemsTitle} subtitle={sr.topItemsSubtitle}>
        {report.topItems.length === 0 ? (
          <EmptyState icon={Package} message={sr.noItems} />
        ) : (
          <>
            <div className="grid grid-cols-[1fr_3rem_5.5rem] sm:grid-cols-[1fr_4rem_7rem] gap-2 px-1 pb-2 text-xs font-medium text-slate-500">
              <span>{t.invoices.description}</span>
              <span className="text-right">{sr.sold}</span>
              <span className="text-right">{t.invoices.amount}</span>
            </div>
            <ul className="divide-y divide-slate-100">
              {items.map((item, index) => (
                <li key={item.name.toLowerCase()} className="grid grid-cols-[1fr_3rem_5.5rem] sm:grid-cols-[1fr_4rem_7rem] items-center gap-2 py-2.5 text-sm">
                  <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                    <span className="hidden w-5 shrink-0 text-right text-xs text-slate-400 tabular-nums sm:inline">{index + 1}</span>
                    <ItemThumb item={photoByName.get(item.name.toLowerCase()) ?? { name: item.name, image: '' }} />
                    <span className="min-w-0">
                      <span className="line-clamp-2 block font-medium">{item.name}</span>
                      <span className="block text-xs text-slate-500">{sr.invoiceCount.replace('{n}', String(item.invoices))}</span>
                    </span>
                  </div>
                  <span className="text-right tabular-nums">{quantityText(item.quantity)}</span>
                  <span className="text-right font-semibold tabular-nums">{money(item.amount)}</span>
                </li>
              ))}
            </ul>
            {report.topItems.length > TOP_ITEMS && (
              <button
                type="button"
                onClick={() => setShowAllItems((open) => !open)}
                className="mt-2 text-sm font-medium text-primary"
              >
                {showAllItems ? sr.showLess : sr.showAll.replace('{n}', String(report.topItems.length))}
              </button>
            )}
          </>
        )}
      </SectionCard>
    </div>
  )
}

type StatProps = { label: string; value: string; note: string; tone?: 'blue' | 'green' | 'red' }

function Stat({ label, value, note, tone = 'blue' }: StatProps) {
  const color = { blue: 'text-primary', green: 'text-green-700', red: 'text-red-600' }[tone]
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className={`mt-1 text-xl font-bold tabular-nums ${color}`}>{value}</p>
      <p className="mt-0.5 text-xs text-slate-500">{note}</p>
    </div>
  )
}
