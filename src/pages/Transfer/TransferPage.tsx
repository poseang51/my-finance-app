import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowDownUp, Info } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router'
import { db } from '../../database/db'
import { useFinanceData } from '../../hooks/useFinanceData'
import { useLanguage } from '../../hooks/useLanguage'
import { calculateBalances } from '../../services/balanceService'
import { getSetting, setSetting } from '../../services/settingsService'
import { createTransfer, deleteTransaction, updateTransfer } from '../../services/transactionService'
import type { Transaction } from '../../types/database'
import { toISODate } from '../../utils/date'
import { getErrorMessage } from '../../utils/errorMessage'
import {
  amountToInput,
  convertWithRate,
  formatMoney,
  parseAmountInput,
  parseRateInput,
} from '../../utils/money'
import { NotFoundPage } from '../NotFoundPage'
import { inputClass, labelClass } from '../Transactions/TransactionFormPage'

// /transfer (new) and /transfer/:id/edit
export function TransferPage() {
  const { id } = useParams()

  const loaded = useLiveQuery(async () => {
    const savedRate = await getSetting('exchangeRateKhrPerUsd')
    if (!id) return { transfer: undefined, savedRate }
    const transfer = await db.transactions.get(id)
    if (!transfer || transfer.type !== 'transfer') return null
    return { transfer, savedRate }
  }, [id])

  if (loaded === undefined) return null
  if (loaded === null) return <NotFoundPage />

  return <TransferForm key={id ?? 'new'} transfer={loaded.transfer} savedRate={loaded.savedRate} />
}

type TransferFormProps = {
  transfer?: Transaction
  savedRate: number | null // the last rate you typed (stored in settings)
}

function TransferForm({ transfer, savedRate }: TransferFormProps) {
  const { t } = useLanguage()
  const navigate = useNavigate()
  const data = useFinanceData()

  const [fromId, setFromId] = useState(transfer?.accountId ?? '')
  const [toId, setToId] = useState(transfer?.destinationAccountId ?? '')
  const [amountText, setAmountText] = useState(() =>
    transfer ? amountToInput(transfer.amountMinor, transfer.currency) : '',
  )
  const [rateText, setRateText] = useState(() => {
    const rate = transfer?.exchangeRate ?? savedRate
    return rate ? String(rate) : ''
  })
  const [date, setDate] = useState(() => transfer?.transactionDate ?? toISODate(new Date()))
  const [note, setNote] = useState(transfer?.note ?? '')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const activeAccounts = useMemo(
    () => (data?.accounts ?? []).filter((account) => account.status === 'active'),
    [data],
  )
  const balances = useMemo(
    () => calculateBalances(data?.accounts ?? [], data?.transactions ?? []),
    [data],
  )

  // Defaults: first account, and the first OTHER account as the destination.
  const from = activeAccounts.find((a) => a.id === fromId) ?? activeAccounts[0] ?? null
  const to =
    activeAccounts.find((a) => a.id === toId && a.id !== from?.id) ??
    activeAccounts.find((a) => a.id !== from?.id) ??
    null

  const needsRate = from !== null && to !== null && from.currency !== to.currency
  const amountMinor = from ? parseAmountInput(amountText, from.currency) : null
  const rate = parseRateInput(rateText)

  // Live preview of what arrives in the destination account.
  const receivedMinor =
    from && to && amountMinor !== null
      ? needsRate
        ? rate !== null
          ? convertWithRate(amountMinor, from.currency, to.currency, rate)
          : null
        : amountMinor
      : null

  function swap() {
    if (!from || !to) return
    setFromId(to.id)
    setToId(from.id)
    setAmountText('')
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
    if (!from || !to) return
    if (amountMinor === null) {
      setError(t.errors.invalidAmount)
      return
    }
    if (needsRate && rate === null) {
      setError(t.transfer.invalidRate)
      return
    }

    const input = {
      fromAccountId: from.id,
      toAccountId: to.id,
      amountMinor,
      exchangeRate: needsRate ? rate : null,
      transactionDate: date,
      note,
    }

    setSaving(true)
    try {
      if (transfer) await updateTransfer(transfer.id, input)
      else await createTransfer(input)
      // Remember the rate you typed, so it is filled in next time.
      if (needsRate && rate !== null) await setSetting('exchangeRateKhrPerUsd', rate)
      navigate('/transactions')
    } catch (caught) {
      setError(getErrorMessage(caught, t))
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!transfer || !window.confirm(t.transactions.confirmDelete)) return
    try {
      await deleteTransaction(transfer.id)
      navigate('/transactions')
    } catch (caught) {
      setError(getErrorMessage(caught, t))
    }
  }

  if (!data) return null

  if (activeAccounts.length < 2) {
    return (
      <p className="mx-auto max-w-2xl rounded-2xl bg-warning/15 p-5 text-sm text-amber-800">
        {t.transfer.needTwoAccounts}
      </p>
    )
  }

  const accountOptions = activeAccounts.map((account) => (
    <option key={account.id} value={account.id}>
      {account.name} · {formatMoney(balances.get(account.id) ?? 0, account.currency)}
    </option>
  ))

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      {/* From / swap / To */}
      <div>
        <label htmlFor="from" className={labelClass}>
          {t.transfer.from}
        </label>
        <select
          id="from"
          value={from?.id ?? ''}
          onChange={(event) => setFromId(event.target.value)}
          className={inputClass}
        >
          {accountOptions}
        </select>
      </div>

      <div className="flex justify-center">
        <button
          type="button"
          onClick={swap}
          aria-label={t.transfer.swap}
          title={t.transfer.swap}
          className="rounded-full border border-slate-200 p-2 text-slate-500 transition hover:border-primary hover:text-primary"
        >
          <ArrowDownUp className="h-5 w-5" />
        </button>
      </div>

      <div>
        <label htmlFor="to" className={labelClass}>
          {t.transfer.to}
        </label>
        <select
          id="to"
          value={to?.id ?? ''}
          onChange={(event) => setToId(event.target.value)}
          className={inputClass}
        >
          {activeAccounts
            .filter((account) => account.id !== from?.id)
            .map((account) => (
              <option key={account.id} value={account.id}>
                {account.name} · {formatMoney(balances.get(account.id) ?? 0, account.currency)}
              </option>
            ))}
        </select>
      </div>

      {/* Amount (in the source account's currency) */}
      <div>
        <label htmlFor="amount" className={labelClass}>
          {t.transfer.amount}
        </label>
        <div className="relative">
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-lg font-semibold text-slate-400">
            {from?.currency === 'KHR' ? '៛' : '$'}
          </span>
          <input
            id="amount"
            inputMode={from?.currency === 'KHR' ? 'numeric' : 'decimal'}
            autoComplete="off"
            value={amountText}
            onChange={(event) => setAmountText(event.target.value)}
            placeholder={from?.currency === 'KHR' ? '0' : '0.00'}
            className={`${inputClass} pl-8 text-2xl font-bold tabular-nums`}
          />
        </div>
      </div>

      {/* Exchange rate: only for USD <-> KHR */}
      {needsRate && (
        <div>
          <label htmlFor="rate" className={labelClass}>
            {t.transfer.rate}
          </label>
          <input
            id="rate"
            inputMode="decimal"
            autoComplete="off"
            value={rateText}
            onChange={(event) => setRateText(event.target.value)}
            placeholder="4100"
            className={`${inputClass} tabular-nums`}
          />
          <p className="mt-1 text-xs text-slate-500">{t.transfer.rateHint}</p>
        </div>
      )}

      {/* Preview of the amount received */}
      {to && (
        <div className="rounded-xl bg-slate-50 p-4">
          <p className="text-xs text-slate-500">{t.transfer.received}</p>
          <p className="text-xl font-bold tabular-nums">
            {receivedMinor !== null ? formatMoney(receivedMinor, to.currency) : '—'}
          </p>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="date" className={labelClass}>
            {t.transactionForm.date}
          </label>
          <input
            id="date"
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="note" className={labelClass}>
            {t.transactionForm.note}
          </label>
          <input
            id="note"
            value={note}
            maxLength={200}
            onChange={(event) => setNote(event.target.value)}
            className={inputClass}
          />
        </div>
      </div>

      <p className="flex items-center gap-2 text-xs text-slate-500">
        <Info className="h-4 w-4 shrink-0" />
        {t.transfer.notCounted}
      </p>

      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {transfer && (
          <button
            type="button"
            onClick={handleDelete}
            className="rounded-xl px-4 py-2.5 text-sm font-medium text-red-600 transition hover:bg-red-50 sm:mr-auto"
          >
            {t.transactions.delete}
          </button>
        )}
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
        >
          {t.transactionForm.cancel}
        </button>
        <button
          type="submit"
          disabled={saving}
          className="rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
        >
          {saving ? t.transactionForm.saving : t.transactionForm.save}
        </button>
      </div>
    </form>
  )
}
