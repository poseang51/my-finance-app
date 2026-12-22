import { useLiveQuery } from 'dexie-react-hooks'
import { SalesTabs } from '../../components/invoice/SalesTabs'
import { Building2, ChevronRight, FileText, Plus, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link as RouterLink } from 'react-router'
import { EmptyState } from '../../components/common/EmptyState'
import { SectionCard } from '../../components/common/SectionCard'
import { db } from '../../database/db'
import { useLanguage } from '../../hooks/useLanguage'
import { displayStatus, invoiceTotals, type InvoiceDisplayStatus } from '../../services/invoiceService'
import { getSetting } from '../../services/settingsService'
import { formatShortDate, toISODate } from '../../utils/date'
import { formatMoney } from '../../utils/money'

type Filter = 'all' | InvoiceDisplayStatus
const FILTERS: Filter[] = ['all', 'draft', 'sent', 'overdue', 'paid']

const STATUS_STYLE: Record<InvoiceDisplayStatus, string> = {
  draft: 'bg-slate-100 text-slate-700',
  sent: 'bg-blue-100 text-blue-800',
  overdue: 'bg-red-100 text-red-700',
  paid: 'bg-green-100 text-green-800',
}

// All invoices, newest first, with what is still waiting for payment.
export function InvoicesPage() {
  const { t, language } = useLanguage()
  const iv = t.invoices
  const [today] = useState(() => toISODate(new Date()))
  const [filter, setFilter] = useState<Filter>('all')
  const [receipts, setReceipts] = useState(false) // false = invoices, true = quick-sale receipts
  const [query, setQuery] = useState('')
  const data = useLiveQuery(async () => ({
    invoices: await db.invoices.orderBy('issueDate').reverse().toArray(),
    customers: await db.customers.toArray(),
    hasBusiness: (await getSetting('businessProfile')) !== null,
  }))

  const rows = useMemo(() => {
    const customerById = new Map((data?.customers ?? []).map((customer) => [customer.id, customer]))
    return (data?.invoices ?? [])
      .map((invoice) => ({
        invoice,
        status: displayStatus(invoice, today),
        total: invoiceTotals(invoice).total,
        customer: invoice.customerId ? (customerById.get(invoice.customerId)?.name ?? '') : '',
        phone: invoice.customerId ? (customerById.get(invoice.customerId)?.phone ?? '') : '',
      }))
      .sort((a, b) => b.invoice.issueDate.localeCompare(a.invoice.issueDate) || b.invoice.number.localeCompare(a.invoice.number))
  }, [data, today])

  if (!data) return null

  // Waiting for payment, per currency (USD and KHR are never added together).
  const unpaid = { USD: 0, KHR: 0 }
  let overdue = 0
  for (const row of rows) {
    if (row.status === 'sent' || row.status === 'overdue') unpaid[row.invoice.currency] += row.total
    if (row.status === 'overdue') overdue++
  }
  // Search by invoice number, customer name or phone (spaces in phone numbers are ignored).
  const needle = query.trim().toLowerCase()
  const digits = needle.replace(/\s/g, '')
  const shown = rows.filter(
    (row) =>
      Boolean(row.invoice.quick) === receipts &&
      (filter === 'all' || row.status === filter) &&
      (!needle ||
        row.invoice.number.toLowerCase().includes(needle) ||
        row.customer.toLowerCase().includes(needle) ||
        (digits !== '' && row.phone.replace(/\s/g, '').includes(digits))),
  )

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <SalesTabs />
      <div className="flex justify-end">
        <RouterLink
          to="/invoices/new"
          className="flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          {iv.newInvoice}
        </RouterLink>
      </div>

      {!data.hasBusiness && (
        <div className="flex flex-col gap-3 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex gap-3">
            <Building2 className="h-5 w-5 shrink-0" />
            {iv.setupBusiness}
          </p>
          <RouterLink
            to="/invoices/business"
            className="shrink-0 rounded-xl bg-primary px-4 py-2 text-center font-semibold text-white hover:bg-blue-700"
          >
            {iv.setupBusinessAction}
          </RouterLink>
        </div>
      )}

      {(unpaid.USD > 0 || unpaid.KHR > 0) && (
        <div className="rounded-2xl bg-linear-to-br from-primary to-[#1e3a8a] p-5 text-[#ffffff] shadow-sm">
          <p className="text-sm text-blue-100">{iv.unpaid}</p>
          <p className="mt-1 flex flex-wrap gap-x-4 text-2xl font-bold tabular-nums">
            {unpaid.USD > 0 && <span>{formatMoney(unpaid.USD, 'USD')}</span>}
            {unpaid.KHR > 0 && <span>{formatMoney(unpaid.KHR, 'KHR')}</span>}
          </p>
          {overdue > 0 && (
            <p className="mt-2 inline-block rounded-full bg-[#ffffff]/20 px-2.5 py-0.5 text-xs font-semibold">
              {iv.overdueCount.replace('{n}', String(overdue))}
            </p>
          )}
        </div>
      )}

      <SectionCard title={iv.title}>
        {rows.length === 0 ? (
          <EmptyState icon={FileText} message={iv.empty}>
            <p className="text-sm text-slate-500">{iv.emptyHint}</p>
          </EmptyState>
        ) : (
          <>
            <div className="relative mb-3">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                aria-label={iv.search}
                placeholder={iv.search}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-3 pl-9 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </div>
            <div className="mb-3 grid max-w-sm grid-cols-2 gap-1 rounded-xl border border-slate-200 p-1">
              {[false, true].map((value) => (
                <button
                  key={String(value)}
                  type="button"
                  onClick={() => {
                    setReceipts(value)
                    setFilter('all')
                  }}
                  className={`rounded-lg py-1.5 text-sm font-semibold transition ${
                    receipts === value ? 'bg-primary text-white' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {(value ? iv.receiptsTab : iv.invoicesTab).replace(
                    '{n}',
                    String(rows.filter((row) => Boolean(row.invoice.quick) === value).length),
                  )}
                </button>
              ))}
            </div>
            <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1">
              {(receipts ? (['all'] as Filter[]) : FILTERS).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setFilter(item)}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-medium transition ${
                    filter === item ? 'bg-navy text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {iv.filters[item]}
                </button>
              ))}
            </div>
            {shown.length === 0 && <p className="py-6 text-center text-sm text-slate-500">{iv.noResults}</p>}
            <ul className="divide-y divide-slate-100">
              {shown.map(({ invoice, status, total, customer }) => (
                <li key={invoice.id}>
                  <RouterLink
                    to={`/invoices/${invoice.id}`}
                    className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-3 transition hover:bg-slate-50"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 text-sm font-semibold">
                        <span className="truncate">{invoice.number}</span>
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS_STYLE[status]}`}>
                          {iv.status[status]}
                        </span>
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {customer || iv.noCustomer} · {formatShortDate(invoice.issueDate, language, t)}
                        {invoice.dueDate &&
                          status !== 'paid' &&
                          ` · ${iv.dueOn.replace('{date}', formatShortDate(invoice.dueDate, language, t))}`}
                      </p>
                    </div>
                    <p className="shrink-0 text-sm font-semibold tabular-nums">{formatMoney(total, invoice.currency)}</p>
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                  </RouterLink>
                </li>
              ))}
            </ul>
          </>
        )}
      </SectionCard>
    </div>
  )
}
