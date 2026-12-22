import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, Lock, Plus, Send, Trash2, UserPlus, X } from 'lucide-react'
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
  nextInvoiceNumber,
  setInvoiceSent,
  updateInvoice,
} from '../../services/invoiceService'
import type { Customer, Invoice, InvoiceItem } from '../../types/database'
import type { Currency } from '../../types/finance'
import { toISODate } from '../../utils/date'
import { getErrorMessage } from '../../utils/errorMessage'
import { createId } from '../../utils/id'
import { amountToInput, formatMoney, parseAmountInput } from '../../utils/money'
import { inputClass, labelClass } from '../Transactions/TransactionFormPage'
import { CustomerForm } from './CustomersPage'

// Create or edit an invoice: /invoices/new and /invoices/:id/edit
export function InvoiceFormPage() {
  const { id } = useParams()
  const [defaultCurrency] = useDefaultCurrency()
  const data = useLiveQuery(async () => ({
    invoice: id ? ((await db.invoices.get(id)) ?? null) : null,
    customers: await db.customers.orderBy('name').toArray(),
    nextNumber: await nextInvoiceNumber(),
  }), [id])

  if (!data || !defaultCurrency) return null
  if (id && !data.invoice) return <p className="text-sm text-slate-500">…</p>
  return (
    <InvoiceForm
      key={id ?? 'new'}
      invoice={data.invoice}
      customers={data.customers}
      nextNumber={data.nextNumber}
      defaultCurrency={defaultCurrency}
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
  customers: Customer[]
  nextNumber: string
  defaultCurrency: Currency
}

function InvoiceForm({ invoice, customers, nextNumber, defaultCurrency }: InvoiceFormProps) {
  const { t } = useLanguage()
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

  const updateRow = (rowId: string, change: Partial<ItemRow>) =>
    setRows((current) => current.map((row) => (row.id === rowId ? { ...row, ...change } : row)))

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
      if (invoice) await updateInvoice(invoice.id, input)
      else await createInvoice(input)
      navigate('/invoices')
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
      <RouterLink to="/invoices" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary">
        <ArrowLeft className="h-4 w-4" />
        {iv.title}
      </RouterLink>

      {locked && (
        <p className="flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800">
          <Lock className="h-4 w-4" />
          {iv.paidLocked}
        </p>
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
            <button
              type="button"
              onClick={() =>
                setRows((current) => [...current, { id: createId(), description: '', quantity: '1', price: '' }])
              }
              className="mt-3 flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-primary hover:bg-primary/10"
            >
              <Plus className="h-4 w-4" />
              {iv.addItem}
            </button>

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
              <div className="flex gap-2">
                {invoice && (
                  <>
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
