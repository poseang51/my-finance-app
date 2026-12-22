import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight, ClipboardList, Package, Plus, Search, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link as RouterLink } from 'react-router'
import { EmptyState } from '../../components/common/EmptyState'
import { SectionCard } from '../../components/common/SectionCard'
import { db } from '../../database/db'
import { useLanguage } from '../../hooks/useLanguage'
import { invoiceTotals, quotationDisplayStatus, type QuotationDisplayStatus } from '../../services/invoiceService'
import { formatShortDate, toISODate } from '../../utils/date'
import { formatMoney } from '../../utils/money'

type Filter = 'all' | QuotationDisplayStatus
const FILTERS: Filter[] = ['all', 'draft', 'sent', 'accepted', 'declined', 'expired']

const STATUS_STYLE: Record<QuotationDisplayStatus, string> = {
  draft: 'bg-slate-100 text-slate-700',
  sent: 'bg-blue-100 text-blue-800',
  accepted: 'bg-green-100 text-green-800',
  declined: 'bg-red-100 text-red-700',
  expired: 'bg-amber-100 text-amber-800',
}

const linkButton =
  'flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:border-primary hover:text-primary'

// All quotations (price offers), newest first.
export function QuotationsPage() {
  const { t, language } = useLanguage()
  const qv = t.quotations
  const [today] = useState(() => toISODate(new Date()))
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const data = useLiveQuery(async () => ({
    quotations: await db.quotations.toArray(),
    customers: await db.customers.toArray(),
    invoices: await db.invoices.toArray(),
  }))

  const rows = useMemo(() => {
    const customerById = new Map((data?.customers ?? []).map((customer) => [customer.id, customer]))
    const invoiceNumber = new Map((data?.invoices ?? []).map((invoice) => [invoice.id, invoice.number]))
    return (data?.quotations ?? [])
      .map((quotation) => ({
        quotation,
        status: quotationDisplayStatus(quotation, today),
        total: invoiceTotals(quotation).total,
        customer: quotation.customerId ? (customerById.get(quotation.customerId)?.name ?? '') : '',
        phone: quotation.customerId ? (customerById.get(quotation.customerId)?.phone ?? '') : '',
        invoiceNumber: quotation.invoiceId ? (invoiceNumber.get(quotation.invoiceId) ?? '') : '',
      }))
      .sort(
        (a, b) =>
          b.quotation.issueDate.localeCompare(a.quotation.issueDate) ||
          b.quotation.number.localeCompare(a.quotation.number),
      )
  }, [data, today])

  if (!data) return null

  const needle = query.trim().toLowerCase()
  const digits = needle.replace(/\s/g, '')
  const shown = rows.filter(
    (row) =>
      (filter === 'all' || row.status === filter) &&
      (!needle ||
        row.quotation.number.toLowerCase().includes(needle) ||
        row.customer.toLowerCase().includes(needle) ||
        (digits !== '' && row.phone.replace(/\s/g, '').includes(digits))),
  )

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <RouterLink to="/invoices/customers" className={linkButton}>
            <Users className="h-4 w-4" />
            {t.invoices.customers}
          </RouterLink>
          <RouterLink to="/invoices/items" className={linkButton}>
            <Package className="h-4 w-4" />
            {t.items.title}
          </RouterLink>
        </div>
        <RouterLink
          to="/quotations/new"
          className="flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          {qv.newQuotation}
        </RouterLink>
      </div>

      <SectionCard title={qv.title} subtitle={qv.subtitle}>
        {rows.length === 0 ? (
          <EmptyState icon={ClipboardList} message={qv.empty}>
            <p className="text-sm text-slate-500">{qv.emptyHint}</p>
          </EmptyState>
        ) : (
          <>
            <div className="relative mb-3">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                aria-label={t.invoices.search}
                placeholder={t.invoices.search}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-3 pl-9 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </div>
            <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1">
              {FILTERS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setFilter(item)}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-medium transition ${
                    filter === item ? 'bg-navy text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {qv.filters[item]}
                </button>
              ))}
            </div>
            {shown.length === 0 && <p className="py-6 text-center text-sm text-slate-500">{qv.noResults}</p>}
            <ul className="divide-y divide-slate-100">
              {shown.map(({ quotation, status, total, customer, invoiceNumber }) => (
                <li key={quotation.id}>
                  <RouterLink
                    to={`/quotations/${quotation.id}`}
                    className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-3 transition hover:bg-slate-50"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <ClipboardList className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 text-sm font-semibold">
                        <span className="truncate">{quotation.number}</span>
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS_STYLE[status]}`}>
                          {qv.status[status]}
                        </span>
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {customer || t.invoices.noCustomer} · {formatShortDate(quotation.issueDate, language, t)}
                        {invoiceNumber && ` · → ${invoiceNumber}`}
                      </p>
                    </div>
                    <p className="shrink-0 text-sm font-semibold tabular-nums">{formatMoney(total, quotation.currency)}</p>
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
