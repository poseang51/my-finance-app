import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, CircleCheck, Package, Plus, RotateCcw, Search, Send, Trash2, UserPlus, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link as RouterLink, useNavigate, useParams } from 'react-router'
import { SectionCard } from '../../components/common/SectionCard'
import { db } from '../../database/db'
import { useDefaultCurrency } from '../../hooks/useDefaultCurrency'
import { useLanguage } from '../../hooks/useLanguage'
import {
  createCustomer,
  createInvoice,
  deleteInvoice,
  invoiceTotals,
  lineTotal,
  markInvoicePaid,
  markInvoiceUnpaid,
  nextInvoiceNumber,
  setInvoiceSent,
  updateInvoice,
} from '../../services/invoiceService'
import { getSetting } from '../../services/settingsService'
import type { Account, CatalogItem, Category, Customer, Invoice, InvoiceItem } from '../../types/database'
import type { Currency } from '../../types/finance'
import { formatShortDate, toISODate } from '../../utils/date'
import { getErrorMessage } from '../../utils/errorMessage'
import { createId } from '../../utils/id'
import { amountToInput, convertWithRate, formatMoney, parseAmountInput } from '../../utils/money'
import { inputClass, labelClass } from '../Transactions/TransactionFormPage'
import { CustomerForm } from './CustomersPage'

// Create or edit an invoice: /invoices/new and /invoices/:id/edit
export function InvoiceFormPage() {
  const { id } = useParams()
  const [defaultCurrency] = useDefaultCurrency()
  const data = useLiveQuery(async () => {
    const invoice = id ? ((await db.invoices.get(id)) ?? null) : null
    const paidTransaction = invoice?.paidTransactionId ? await db.transactions.get(invoice.paidTransactionId) : undefined
    const paidAccount = paidTransaction ? await db.accounts.get(paidTransaction.accountId) : undefined
    return {
      invoice,
      paidAccountName: paidAccount?.name ?? '',
      customers: await db.customers.orderBy('name').toArray(),
      nextNumber: await nextInvoiceNumber(),
      catalog: await db.catalog_items.orderBy('name').toArray(),
      rate: await getSetting('exchangeRateKhrPerUsd'),
      accounts: (await db.accounts.orderBy('sortOrder').toArray()).filter((account) => account.status === 'active'),
      incomeCategories: (await db.categories.orderBy('sortOrder').toArray()).filter(
        (category) => category.type === 'income' && category.status === 'active',
      ),
    }
  }, [id])

  if (!data || !defaultCurrency) return null
  if (id && !data.invoice) return <p className="text-sm text-slate-500">…</p>
  return (
    <InvoiceForm
      key={id ?? 'new'}
      invoice={data.invoice}
      paidAccountName={data.paidAccountName}
      customers={data.customers}
      nextNumber={data.nextNumber}
      defaultCurrency={defaultCurrency}
      catalog={data.catalog}
      rate={data.rate}
      accounts={data.accounts}
      incomeCategories={data.incomeCategories}
    />
  )
}

type ItemRow = { id: string; description: string; quantity: string; price: string }

const addDays = (iso: string, days: number) => {
  const date = new Date(`${iso}T00:00:00`)
  date.setDate(date.getDate() + days)
  return toISODate(date)
}

// "" -> 0, otherwise a valid amount (0 allowed), null if not valid.
function parsePrice(text: string, currency: Currency): number | null {
  const clean = text.replace(/[\s,]/g, '')
  if (clean === '' || /^0+(\.0{0,2})?$/.test(clean)) return 0
  return parseAmountInput(clean, currency)
}

function parseQuantity(text: string): number | null {
  const clean = text.replace(/\s/g, '')
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null
  const value = Number(clean)
  return value > 0 ? value : null
}

type InvoiceFormProps = {
  invoice: Invoice | null
  paidAccountName: string
  customers: Customer[]
  nextNumber: string
  defaultCurrency: Currency
  catalog: CatalogItem[]
  rate: number | null
  accounts: Account[]
  incomeCategories: Category[]
}

function InvoiceForm({
  invoice,
  paidAccountName,
  customers,
  nextNumber,
  defaultCurrency,
  catalog,
  rate,
  accounts,
  incomeCategories,
}: InvoiceFormProps) {
  const { t, language } = useLanguage()
  const iv = t.invoices
  const navigate = useNavigate()
  const [today] = useState(() => toISODate(new Date()))
  const locked = invoice?.status === 'paid'

  const [customerId, setCustomerId] = useState(invoice?.customerId ?? '')
  const [addingCustomer, setAddingCustomer] = useState(false)
  const [currency, setCurrency] = useState<Currency>(invoice?.currency ?? defaultCurrency)
  const [issueDate, setIssueDate] = useState(invoice?.issueDate ?? today)
  const [dueDate, setDueDate] = useState(invoice?.dueDate ?? addDays(today, 7))
  const [rows, setRows] = useState<ItemRow[]>(() =>
    invoice
      ? invoice.items.map((item) => ({
          id: item.id,
          description: item.description,
          quantity: String(item.quantity),
          price: amountToInput(item.unitPriceMinor, invoice.currency),
        }))
      : [{ id: createId(), description: '', quantity: '1', price: '' }],
  )
  const [discountText, setDiscountText] = useState(
    invoice && invoice.discountMinor ? amountToInput(invoice.discountMinor, invoice.currency) : '',
  )
  const [taxText, setTaxText] = useState(invoice && invoice.taxPercent ? String(invoice.taxPercent) : '')
  const [note, setNote] = useState(invoice?.note ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [picking, setPicking] = useState(false)
  const [paying, setPaying] = useState(false)

  const updateRow = (rowId: string, change: Partial<ItemRow>) =>
    setRows((current) => current.map((row) => (row.id === rowId ? { ...row, ...change } : row)))

  // Put a library item into the invoice: fills the last row if it is empty, otherwise adds a row.
  // A price in the other currency is converted only with the exchange rate saved in Settings.
  function addFromLibrary(item: CatalogItem) {
    const priceMinor = libraryPrice(item, currency, rate)
    const filled = { description: item.name, price: priceMinor ? amountToInput(priceMinor, currency) : '' }
    setRows((current) => {
      const last = current.at(-1)
      if (last && !last.description.trim() && !last.price.trim())
        return current.map((row) => (row.id === last.id ? { ...row, ...filled } : row))
      return [...current, { id: createId(), quantity: '1', ...filled }]
    })
    setPicking(false)
  }

  // Live totals (rows that cannot be read yet count as 0).
  const liveItems = rows.map((row) => ({
    quantity: parseQuantity(row.quantity) ?? 0,
    unitPriceMinor: parsePrice(row.price, currency) ?? 0,
  }))
  const discountMinor = parsePrice(discountText, currency) ?? 0
  const taxPercent = Number(taxText.replace(',', '.')) || 0
  const totals = invoiceTotals({ items: liveItems, discountMinor, taxPercent })

  function readItems(): InvoiceItem[] | null {
    const items: InvoiceItem[] = []
    for (const row of rows) {
      if (!row.description.trim() && !row.price.trim()) continue // empty row
      const quantity = parseQuantity(row.quantity)
      const unitPriceMinor = parsePrice(row.price, currency)
      if (quantity === null || unitPriceMinor === null) return null
      items.push({ id: row.id, description: row.description, quantity, unitPriceMinor })
    }
    return items
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
    const items = readItems()
    const discount = parsePrice(discountText, currency)
    const tax = taxText.trim() === '' ? 0 : Number(taxText.replace(',', '.'))
    if (items === null || discount === null || Number.isNaN(tax)) {
      setError(t.errors.invalidAmount)
      return
    }
    setBusy(true)
    try {
      const input = {
        customerId: customerId || null,
        currency,
        issueDate,
        dueDate: dueDate || null,
        items,
        discountMinor: discount,
        taxPercent: tax,
        note,
      }
      let savedId = invoice?.id
      if (invoice) await updateInvoice(invoice.id, input)
      else savedId = await createInvoice(input)
      navigate(`/invoices/${savedId}`)
    } catch (caught) {
      setError(getErrorMessage(caught, t))
    } finally {
      setBusy(false)
    }
  }

  async function run(action: () => Promise<void>) {
    setError('')
    try {
      await action()
    } catch (caught) {
      setError(getErrorMessage(caught, t))
    }
  }

  const dueDays = issueDate && dueDate ? Math.round((Date.parse(dueDate) - Date.parse(issueDate)) / 86_400_000) : null

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <RouterLink
        to={invoice ? `/invoices/${invoice.id}` : '/invoices'}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-primary"
      >
        <ArrowLeft className="h-4 w-4" />
        {invoice ? iv.preview : iv.title}
      </RouterLink>

      {invoice && locked && (
        <div className="flex flex-col gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex gap-2">
            <CircleCheck className="h-5 w-5 shrink-0" />
            <span>
              <span className="font-semibold">
                {iv.paidInfo
                  .replace('{date}', invoice.paidAt ? formatShortDate(invoice.paidAt, language, t) : '')
                  .replace('{account}', paidAccountName || '-')}
              </span>
              <br />
              <span className="text-xs">{iv.paidLocked}</span>
            </span>
          </p>
          <button
            type="button"
            onClick={() => {
              if (window.confirm(iv.confirmUnpaid)) void run(() => markInvoiceUnpaid(invoice.id))
            }}
            className="flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-green-300 bg-white px-4 py-2 font-medium text-green-800 hover:bg-green-100"
          >
            <RotateCcw className="h-4 w-4" />
            {iv.markUnpaid}
          </button>
        </div>
      )}

      {invoice && !locked && paying && (
        <PaidForm
          invoice={invoice}
          accounts={accounts.filter((account) => account.currency === invoice.currency)}
          categories={incomeCategories}
          onClose={() => setPaying(false)}
        />
      )}

      {addingCustomer && (
        <CustomerForm
          title={iv.newCustomer}
          initial={{ name: '', phone: '', email: '', address: '' }}
          onSave={async (input) => {
            setCustomerId(await createCustomer(input))
            setAddingCustomer(false)
          }}
          onCancel={() => setAddingCustomer(false)}
        />
      )}

      <form onSubmit={handleSubmit} noValidate>
        <fieldset disabled={locked} className="space-y-4">
          <SectionCard
            title={invoice?.number ?? nextNumber}
            subtitle={invoice ? iv.status[invoice.status] : iv.status.draft}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="invoice-customer" className={labelClass}>
                  {iv.customer}
                </label>
                <div className="flex gap-2">
                  <select
                    id="invoice-customer"
                    value={customerId}
                    onChange={(event) => setCustomerId(event.target.value)}
                    className={inputClass}
                  >
                    <option value="">{iv.noCustomer}</option>
                    {customers.map((customer) => (
                      <option key={customer.id} value={customer.id}>
                        {customer.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setAddingCustomer(true)}
                    aria-label={iv.newCustomer}
                    title={iv.newCustomer}
                    className="shrink-0 rounded-xl border border-slate-300 px-3 text-slate-600 hover:border-primary hover:text-primary"
                  >
                    <UserPlus className="h-5 w-5" />
                  </button>
                </div>
              </div>
              <div>
                <span className={labelClass}>{iv.currency}</span>
                <div className="grid grid-cols-2 gap-2">
                  {(['USD', 'KHR'] as const).map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setCurrency(code)}
                      className={`rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
                        currency === code
                          ? 'border-primary bg-primary text-white'
                          : 'border-slate-300 text-slate-700 hover:border-primary'
                      }`}
                    >
                      {code === 'USD' ? '$ USD' : '៛ KHR'}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label htmlFor="invoice-issue" className={labelClass}>
                  {iv.issueDate}
                </label>
                <input
                  id="invoice-issue"
                  type="date"
                  value={issueDate}
                  onChange={(event) => setIssueDate(event.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="invoice-due" className={labelClass}>
                  {iv.dueDate}
                </label>
                <input
                  id="invoice-due"
                  type="date"
                  value={dueDate}
                  min={issueDate}
                  onChange={(event) => setDueDate(event.target.value)}
                  className={inputClass}
                />
                <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="text-slate-500">{iv.dueIn}</span>
                  {[7, 14, 30].map((days) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => setDueDate(addDays(issueDate || today, days))}
                      className={`rounded-full border px-2.5 py-1 font-medium ${
                        dueDays === days ? 'border-primary bg-primary/10 text-primary' : 'border-slate-200 text-slate-600'
                      }`}
                    >
                      {iv.days.replace('{n}', String(days))}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setDueDate('')}
                    className={`rounded-full border px-2.5 py-1 font-medium ${
                      !dueDate ? 'border-primary bg-primary/10 text-primary' : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    {iv.noDue}
                  </button>
                </div>
              </div>
            </div>
          </SectionCard>

          <SectionCard title={iv.items}>
            {/* Column titles (wide screens only) */}
            <div className="hidden grid-cols-[1fr_5rem_8rem_8rem_2.5rem] gap-2 px-1 pb-2 text-xs font-medium text-slate-500 sm:grid">
              <span>{iv.description}</span>
              <span className="text-right">{iv.quantity}</span>
              <span className="text-right">{iv.price}</span>
              <span className="text-right">{iv.amount}</span>
              <span />
            </div>
            <ul className="space-y-3 sm:space-y-2">
              {rows.map((row, index) => {
                const quantity = parseQuantity(row.quantity) ?? 0
                const price = parsePrice(row.price, currency) ?? 0
                return (
                  <li
                    key={row.id}
                    className="grid grid-cols-[1fr_1fr_2.5rem] gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-[1fr_5rem_8rem_8rem_2.5rem] sm:items-center sm:border-0 sm:p-0"
                  >
                    <input
                      aria-label={`${iv.description} ${index + 1}`}
                      value={row.description}
                      placeholder={iv.descriptionPlaceholder}
                      onChange={(event) => updateRow(row.id, { description: event.target.value })}
                      className={`${inputClass} col-span-3 sm:col-span-1`}
                    />
                    <input
                      aria-label={`${iv.quantity} ${index + 1}`}
                      inputMode="decimal"
                      value={row.quantity}
                      onChange={(event) => updateRow(row.id, { quantity: event.target.value })}
                      className={`${inputClass} text-right`}
                    />
                    <input
                      aria-label={`${iv.price} ${index + 1}`}
                      inputMode="decimal"
                      value={row.price}
                      placeholder={currency === 'USD' ? '0.00' : '0'}
                      onChange={(event) => updateRow(row.id, { price: event.target.value })}
                      className={`${inputClass} text-right`}
                    />
                    <p className="col-span-2 self-center text-right text-sm font-semibold tabular-nums sm:col-span-1 sm:order-none">
                      {formatMoney(lineTotal({ quantity, unitPriceMinor: price }), currency)}
                    </p>
                    <button
                      type="button"
                      aria-label={iv.removeItem}
                      disabled={rows.length === 1}
                      onClick={() => setRows((current) => current.filter((item) => item.id !== row.id))}
                      className="row-start-2 col-start-3 flex h-10 w-10 items-center justify-center self-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30 sm:row-start-auto sm:col-start-auto"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </li>
                )
              })}
            </ul>
            <div className="mt-3 flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() =>
                  setRows((current) => [...current, { id: createId(), description: '', quantity: '1', price: '' }])
                }
                className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-primary hover:bg-primary/10"
              >
                <Plus className="h-4 w-4" />
                {iv.addItem}
              </button>
              <button
                type="button"
                onClick={() => setPicking((open) => !open)}
                className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-primary hover:bg-primary/10"
              >
                <Package className="h-4 w-4" />
                {iv.fromLibrary}
              </button>
            </div>
            {picking && <LibraryPicker catalog={catalog} currency={currency} rate={rate} onPick={addFromLibrary} />}

            {/* Totals */}
            <div className="mt-5 flex flex-col gap-4 border-t border-slate-100 pt-4 sm:flex-row sm:justify-between">
              <div className="grid flex-1 grid-cols-2 gap-3 sm:max-w-xs">
                <div>
                  <label htmlFor="invoice-discount" className={labelClass}>
                    {iv.discount}
                  </label>
                  <input
                    id="invoice-discount"
                    inputMode="decimal"
                    value={discountText}
                    placeholder="0"
                    onChange={(event) => setDiscountText(event.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="invoice-tax" className={labelClass}>
                    {iv.vat}
                  </label>
                  <input
                    id="invoice-tax"
                    inputMode="decimal"
                    value={taxText}
                    placeholder="0"
                    onChange={(event) => setTaxText(event.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>
              <dl className="w-full space-y-1.5 text-sm sm:w-64">
                <div className="flex justify-between">
                  <dt className="text-slate-500">{iv.subtotal}</dt>
                  <dd className="tabular-nums">{formatMoney(totals.subtotal, currency)}</dd>
                </div>
                {totals.discount > 0 && (
                  <div className="flex justify-between">
                    <dt className="text-slate-500">{iv.discount}</dt>
                    <dd className="tabular-nums">−{formatMoney(totals.discount, currency)}</dd>
                  </div>
                )}
                {taxPercent > 0 && (
                  <div className="flex justify-between">
                    <dt className="text-slate-500">{iv.vatLine.replace('{p}', String(taxPercent))}</dt>
                    <dd className="tabular-nums">{formatMoney(totals.tax, currency)}</dd>
                  </div>
                )}
                <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold">
                  <dt>{iv.total}</dt>
                  <dd className="tabular-nums text-primary">{formatMoney(totals.total, currency)}</dd>
                </div>
              </dl>
            </div>
          </SectionCard>

          <SectionCard title={iv.note}>
            <textarea
              id="invoice-note"
              rows={2}
              value={note}
              placeholder={iv.notePlaceholder}
              onChange={(event) => setNote(event.target.value)}
              className={inputClass}
            />
          </SectionCard>

          {error && (
            <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}

          {!locked && (
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-2">
                {invoice && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setPaying(true)
                        window.scrollTo({ top: 0, behavior: 'smooth' })
                      }}
                      className="flex items-center gap-1.5 rounded-xl bg-green-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-green-700"
                    >
                      <CircleCheck className="h-4 w-4" />
                      {iv.markPaid}
                    </button>
                    <button
                      type="button"
                      onClick={() => void run(() => setInvoiceSent(invoice.id, invoice.status !== 'sent'))}
                      className="flex items-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:border-primary hover:text-primary"
                    >
                      <Send className="h-4 w-4" />
                      {invoice.status === 'sent' ? iv.markDraft : iv.markSent}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(iv.confirmDelete))
                          void run(async () => {
                            await deleteInvoice(invoice.id)
                            navigate('/invoices')
                          })
                      }}
                      className="flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" />
                      {iv.delete}
                    </button>
                  </>
                )}
              </div>
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
              >
                {iv.save}
              </button>
            </div>
          )}
        </fieldset>
      </form>
    </div>
  )
}

// The price of a library item in the invoice currency (null = cannot convert: no saved rate).
function libraryPrice(item: CatalogItem, currency: Currency, rate: number | null): number | null {
  if (item.currency === currency) return item.priceMinor
  return rate ? convertWithRate(item.priceMinor, item.currency, currency, rate) : null
}

type LibraryPickerProps = {
  catalog: CatalogItem[]
  currency: Currency
  rate: number | null
  onPick: (item: CatalogItem) => void
}

function LibraryPicker({ catalog, currency, rate, onPick }: LibraryPickerProps) {
  const { t } = useLanguage()
  const iv = t.invoices
  const [query, setQuery] = useState('')
  const needle = query.trim().toLowerCase()
  const shown = needle ? catalog.filter((item) => item.name.toLowerCase().includes(needle)) : catalog

  return (
    <div className="mt-2 rounded-xl border border-slate-200 p-3">
      {catalog.length === 0 ? (
        <p className="text-sm text-slate-500">
          {iv.libraryEmpty}{' '}
          <RouterLink to="/invoices/items" className="font-medium text-primary">
            {t.items.title}
          </RouterLink>
        </p>
      ) : (
        <>
          <div className="relative mb-2">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              aria-label={t.items.search}
              placeholder={t.items.search}
              value={query}
              autoFocus
              onChange={(event) => setQuery(event.target.value)}
              className={`${inputClass} pl-9`}
            />
          </div>
          <ul className="max-h-64 divide-y divide-slate-100 overflow-y-auto">
            {shown.map((item) => {
              const price = libraryPrice(item, currency, rate)
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onPick(item)}
                    className="flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left text-sm hover:bg-slate-50"
                  >
                    <Package className="h-4 w-4 shrink-0 text-primary" />
                    <span className="min-w-0 flex-1 truncate">{item.name}</span>
                    <span className="shrink-0 font-semibold tabular-nums">
                      {price === null
                        ? formatMoney(item.priceMinor, item.currency)
                        : `${item.currency === currency ? '' : '≈ '}${formatMoney(price, currency)}`}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </div>
  )
}

type PaidFormProps = {
  invoice: Invoice
  accounts: Account[] // active accounts in the invoice currency
  categories: Category[] // active income categories
  onClose: () => void
}

// "Mark as paid": choose where the money arrived. This adds one income transaction.
function PaidForm({ invoice, accounts, categories, onClose }: PaidFormProps) {
  const { t, language } = useLanguage()
  const iv = t.invoices
  const [today] = useState(() => toISODate(new Date()))
  const defaultCategory =
    categories.find((category) => category.nameEn === 'Business Income') ?? categories[0]
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? '')
  const [categoryId, setCategoryId] = useState(defaultCategory?.id ?? '')
  const [paidDate, setPaidDate] = useState(today)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const total = invoiceTotals(invoice).total

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      await markInvoicePaid(invoice.id, { accountId, categoryId, paidDate })
      onClose()
    } catch (caught) {
      setError(getErrorMessage(caught, t))
    } finally {
      setBusy(false)
    }
  }

  return (
    <SectionCard title={iv.markPaid} subtitle={iv.paidHint.replace('{amount}', formatMoney(total, invoice.currency))}>
      {accounts.length === 0 ? (
        <div className="space-y-3 text-sm">
          <p className="rounded-xl bg-amber-50 p-3 text-amber-800">
            {iv.noAccountInCurrency.replace('{currency}', invoice.currency)}
          </p>
          <div className="flex gap-2">
            <RouterLink to="/accounts/new" className="rounded-xl bg-primary px-4 py-2 font-semibold text-white">
              {iv.addAccount}
            </RouterLink>
            <button type="button" onClick={onClose} className="rounded-xl border border-slate-300 px-4 py-2">
              {t.customers.cancel}
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="paid-account" className={labelClass}>
                {iv.paidTo}
              </label>
              <select
                id="paid-account"
                value={accountId}
                onChange={(event) => setAccountId(event.target.value)}
                className={inputClass}
              >
                {accounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="paid-category" className={labelClass}>
                {iv.paidCategory}
              </label>
              <select
                id="paid-category"
                value={categoryId}
                onChange={(event) => setCategoryId(event.target.value)}
                className={inputClass}
              >
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {language === 'km' ? category.nameKm : category.nameEn}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="paid-date" className={labelClass}>
                {iv.paidDate}
              </label>
              <input
                id="paid-date"
                type="date"
                value={paidDate}
                onChange={(event) => setPaidDate(event.target.value)}
                className={inputClass}
              />
            </div>
          </div>
          {error && (
            <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy}
              className="flex items-center gap-1.5 rounded-xl bg-green-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-60"
            >
              <CircleCheck className="h-4 w-4" />
              {iv.confirmPaid}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {t.customers.cancel}
            </button>
          </div>
        </form>
      )}
    </SectionCard>
  )
}
