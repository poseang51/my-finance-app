import { useLiveQuery } from 'dexie-react-hooks'
import { CircleCheck, RotateCcw, Send, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link as RouterLink, useNavigate, useParams } from 'react-router'
import { SectionCard } from '../../components/common/SectionCard'
import { DocumentForm } from '../../components/invoice/DocumentForm'
import { db } from '../../database/db'
import { useDefaultCurrency } from '../../hooks/useDefaultCurrency'
import { useLanguage } from '../../hooks/useLanguage'
import {
  createInvoice,
  deleteInvoice,
  invoiceTotals,
  markInvoicePaid,
  markInvoiceUnpaid,
  nextInvoiceNumber,
  setInvoiceSent,
  updateInvoice,
} from '../../services/invoiceService'
import { getSetting } from '../../services/settingsService'
import type { Account, Category, Invoice } from '../../types/database'
import { formatShortDate, toISODate } from '../../utils/date'
import { getErrorMessage } from '../../utils/errorMessage'
import { formatMoney } from '../../utils/money'
import { inputClass, labelClass } from '../Transactions/TransactionFormPage'

// Create or edit an invoice: /invoices/new and /invoices/:id/edit
export function InvoiceFormPage() {
  const { id } = useParams()
  const { t, language } = useLanguage()
  const iv = t.invoices
  const navigate = useNavigate()
  const [defaultCurrency] = useDefaultCurrency()
  const [paying, setPaying] = useState(false)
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
  const { invoice } = data
  const locked = invoice?.status === 'paid'

  return (
    <DocumentForm
      key={id ?? 'new'}
      kind="invoice"
      initial={invoice}
      number={invoice?.number ?? data.nextNumber}
      statusLabel={iv.status[invoice?.status ?? 'draft']}
      locked={locked}
      backTo={invoice ? `/invoices/${invoice.id}` : '/invoices'}
      backLabel={invoice ? iv.preview : iv.title}
      customers={data.customers}
      defaultCurrency={defaultCurrency}
      catalog={data.catalog}
      rate={data.rate}
      onSave={async (input) => {
        if (!invoice) return createInvoice(input)
        await updateInvoice(invoice.id, input)
        return invoice.id
      }}
      afterSave={(savedId) => `/invoices/${savedId}`}
      top={(run) => (
        <>
          {invoice && locked && (
            <div className="flex flex-col gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex gap-2">
                <CircleCheck className="h-5 w-5 shrink-0" />
                <span>
                  <span className="font-semibold">
                    {iv.paidInfo
                      .replace('{date}', invoice.paidAt ? formatShortDate(invoice.paidAt, language, t) : '')
                      .replace('{account}', data.paidAccountName || '-')}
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
              accounts={data.accounts.filter((account) => account.currency === invoice.currency)}
              categories={data.incomeCategories}
              onClose={() => setPaying(false)}
            />
          )}
        </>
      )}
      actions={(run) =>
        invoice && (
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
        )
      }
    />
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
  const defaultCategory = categories.find((category) => category.nameEn === 'Business Income') ?? categories[0]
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
