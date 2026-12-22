import { ArrowLeft, Package, Plus, Search, UserPlus, X } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Link as RouterLink, useNavigate } from 'react-router'
import { useLanguage } from '../../hooks/useLanguage'
import { CustomerForm } from '../../pages/Invoices/CustomersPage'
import { inputClass, labelClass } from '../../pages/Transactions/TransactionFormPage'
import { createCustomer, invoiceTotals, lineTotal, type InvoiceInput } from '../../services/invoiceService'
import type { CatalogItem, Customer, InvoiceItem } from '../../types/database'
import type { Currency } from '../../types/finance'
import { toISODate } from '../../utils/date'
import { getErrorMessage } from '../../utils/errorMessage'
import { createId } from '../../utils/id'
import { amountToInput, convertWithRate, formatMoney, parseAmountInput } from '../../utils/money'
import { SectionCard } from '../common/SectionCard'
import { ItemThumb } from './ItemThumb'

// The shared form for invoices and quotations.
// For a quotation, "dueDate" means "valid until".

export type DocumentFormValues = Omit<InvoiceInput, 'customerId'> & { customerId: string | null }

type Run = (action: () => Promise<void>) => Promise<void>

export type DocumentFormProps = {
  kind: 'invoice' | 'quotation'
  initial: DocumentFormValues | null // null = new
  number: string
  statusLabel: string
  locked: boolean // true = read only (paid invoice, converted quotation)
  backTo: string
  backLabel: string
  customers: Customer[]
  defaultCurrency: Currency
  catalog: CatalogItem[]
  rate: number | null
  onSave: (input: InvoiceInput) => Promise<string> // returns the id
  afterSave: (id: string) => string // where to go after saving
  top?: (run: Run) => ReactNode // banners above the form
  actions?: (run: Run) => ReactNode // buttons next to "Save" (existing documents)
}

type ItemRow = {
  id: string
  description: string
  details: string
  quantity: string
  price: string
  catalogId?: string // set when the line was picked from the items library
}

const emptyRow = (): ItemRow => ({ id: createId(), description: '', details: '', quantity: '1', price: '' })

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

// The price of a library item in the document currency (null = cannot convert: no saved rate).
function libraryPrice(item: CatalogItem, currency: Currency, rate: number | null): number | null {
  if (item.currency === currency) return item.priceMinor
  return rate ? convertWithRate(item.priceMinor, item.currency, currency, rate) : null
}

export function DocumentForm(props: DocumentFormProps) {
  const { kind, initial, number, statusLabel, locked, customers, defaultCurrency, catalog, rate } = props
  const { t } = useLanguage()
  const iv = t.invoices
  const qv = t.quotations
  const navigate = useNavigate()
  const [today] = useState(() => toISODate(new Date()))

  const [customerId, setCustomerId] = useState(initial?.customerId ?? '')
  const [addingCustomer, setAddingCustomer] = useState(false)
  const [currency, setCurrency] = useState<Currency>(initial?.currency ?? defaultCurrency)
  const [issueDate, setIssueDate] = useState(initial?.issueDate ?? today)
  const [dueDate, setDueDate] = useState(initial ? (initial.dueDate ?? '') : addDays(today, kind === 'invoice' ? 7 : 14))
  const [rows, setRows] = useState<ItemRow[]>(() =>
    initial
      ? initial.items.map((item) => ({
          id: item.id,
          description: item.description,
          details: item.details ?? '',
          catalogId: item.catalogId,
          quantity: String(item.quantity),
          price: amountToInput(item.unitPriceMinor, initial.currency),
        }))
      : [emptyRow()],
  )
  const [discountText, setDiscountText] = useState(
    initial && initial.discountMinor ? amountToInput(initial.discountMinor, initial.currency) : '',
  )
  const [taxText, setTaxText] = useState(initial && initial.taxPercent ? String(initial.taxPercent) : '')
  const [note, setNote] = useState(initial?.note ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [picking, setPicking] = useState(false)

  const updateRow = (rowId: string, change: Partial<ItemRow>) =>
    setRows((current) => current.map((row) => (row.id === rowId ? { ...row, ...change } : row)))

  // Put a library item in: fills the last row if it is empty, otherwise adds a row.
  // A price in the other currency is converted only with the exchange rate saved in Settings.
  function addFromLibrary(item: CatalogItem) {
    const priceMinor = libraryPrice(item, currency, rate)
    const filled = {
      description: item.name,
      details: item.description ?? '',
      catalogId: item.id,
      price: priceMinor ? amountToInput(priceMinor, currency) : '',
    }
    setRows((current) => {
      const last = current.at(-1)
      if (last && !last.description.trim() && !last.price.trim())
        return current.map((row) => (row.id === last.id ? { ...row, ...filled } : row))
      return [...current, { ...emptyRow(), ...filled }]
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
      items.push({
        id: row.id,
        description: row.description,
        details: row.details,
        ...(row.catalogId ? { catalogId: row.catalogId } : {}),
        quantity,
        unitPriceMinor,
      })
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
      const id = await props.onSave({
        customerId: customerId || null,
        currency,
        issueDate,
        dueDate: dueDate || null,
        items,
        discountMinor: discount,
        taxPercent: tax,
        note,
      })
      navigate(props.afterSave(id))
    } catch (caught) {
      setError(getErrorMessage(caught, t))
    } finally {
      setBusy(false)
    }
  }

  const run: Run = async (action) => {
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
      <RouterLink to={props.backTo} className="inline-flex items-center gap-1.5 text-sm font-medium text-primary">
        <ArrowLeft className="h-4 w-4" />
        {props.backLabel}
      </RouterLink>

      {props.top?.(run)}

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
          <SectionCard title={number} subtitle={statusLabel}>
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
                  {kind === 'invoice' ? iv.issueDate : qv.issueDate}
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
                  {kind === 'invoice' ? iv.dueDate : qv.validUntil}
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
                  <span className="text-slate-500">{kind === 'invoice' ? iv.dueIn : qv.validFor}</span>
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
                    <textarea
                      aria-label={`${iv.detailsPlaceholder} ${index + 1}`}
                      rows={row.details.includes('\n') ? 3 : 1}
                      value={row.details}
                      placeholder={iv.detailsPlaceholder}
                      onChange={(event) => updateRow(row.id, { details: event.target.value })}
                      className={`${inputClass} col-span-3 resize-y py-2 text-xs sm:order-last sm:col-span-4`}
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
                      className="row-start-3 col-start-3 flex h-10 w-10 items-center justify-center self-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30 sm:row-start-auto sm:col-start-auto"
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
                  setRows((current) => [...current, emptyRow()])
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
              placeholder={kind === 'invoice' ? iv.notePlaceholder : qv.notePlaceholder}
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
              <div className="flex flex-wrap gap-2">{props.actions?.(run)}</div>
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
              >
                {kind === 'invoice' ? iv.save : qv.save}
              </button>
            </div>
          )}
        </fieldset>
      </form>
    </div>
  )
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
                    <ItemThumb item={item} size="h-12 w-12" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{item.name}</span>
                      {item.description && (
                        <span className="block truncate text-xs text-slate-500">{item.description}</span>
                      )}
                    </span>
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
