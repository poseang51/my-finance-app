import { useLiveQuery } from 'dexie-react-hooks'
import {
  ArrowDownUp,
  ArrowRight,
  Banknote,
  ChevronDown,
  Info,
  Landmark,
  Send,
  Smartphone,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { db } from '../../database/db'
import { useFinanceData } from '../../hooks/useFinanceData'
import { useLanguage } from '../../hooks/useLanguage'
import { calculateBalances } from '../../services/balanceService'
import { getSetting, setSetting } from '../../services/settingsService'
import { createTransfer, deleteTransaction, updateTransfer } from '../../services/transactionService'
import type { Account, AccountType, Transaction } from '../../types/database'
import type { Currency } from '../../types/finance'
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

  // ?from=<id> (from the Accounts page "Transfer" link) starts with that account.
  const [searchParams] = useSearchParams()
  const [fromId, setFromId] = useState(transfer?.accountId ?? searchParams.get('from') ?? '')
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


  const fromBalance = from ? (balances.get(from.id) ?? 0) : 0
  const toBalance = to ? (balances.get(to.id) ?? 0) : 0
  const overBalance = from !== null && amountMinor !== null && amountMinor > fromBalance
  const symbol = from?.currency === 'KHR' ? '៛' : '$'
  const quickAmounts = from ? QUICK_AMOUNTS[from.currency] : []
  const card = 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6'

  return (
    <form onSubmit={handleSubmit} noValidate className="mx-auto max-w-2xl space-y-4">
      {/* 1. From -> To */}
      <section className={card}>
        <AccountPicker
          id="from"
          label={t.transfer.from}
          account={from}
          balance={fromBalance}
          accounts={activeAccounts}
          balances={balances}
          onChange={setFromId}
        />
        <div className="relative z-10 -my-2 flex justify-center">
          <button
            type="button"
            onClick={swap}
            aria-label={t.transfer.swap}
            title={t.transfer.swap}
            className="rounded-full border-4 border-white bg-primary p-2 text-white shadow-md transition hover:rotate-180 hover:bg-blue-700"
          >
            <ArrowDownUp className="h-5 w-5" />
          </button>
        </div>
        <AccountPicker
          id="to"
          label={t.transfer.to}
          account={to}
          balance={toBalance}
          accounts={activeAccounts.filter((account) => account.id !== from?.id)}
          balances={balances}
          onChange={setToId}
        />
      </section>

      {/* 2. Amount, quick amounts, exchange rate, amount received */}
      <section className={`${card} text-center`}>
        <label htmlFor="amount" className="text-sm font-medium text-slate-500">
          {t.transfer.amount}
        </label>
        <div className="mt-2 flex items-center justify-center gap-1">
          <span className="text-3xl font-bold text-slate-400">{symbol}</span>
          <input
            id="amount"
            inputMode={from?.currency === 'KHR' ? 'numeric' : 'decimal'}
            autoComplete="off"
            value={amountText}
            onChange={(event) => setAmountText(event.target.value)}
            placeholder={from?.currency === 'KHR' ? '0' : '0.00'}
            // The box grows with the number, so the $ / ៛ sign stays right next to it.
            style={{ width: `${(amountText || (from?.currency === 'KHR' ? '0' : '0.00')).length + 0.5}ch` }}
            className="max-w-full min-w-0 bg-transparent text-center text-4xl font-bold tabular-nums outline-none placeholder:text-slate-300"
          />
        </div>

        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {quickAmounts.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => from && setAmountText(amountToInput(value, from.currency))}
              className="rounded-full border border-slate-200 px-3 py-1 text-sm font-medium text-slate-600 transition hover:border-primary hover:text-primary"
            >
              {from ? formatMoney(value, from.currency) : value}
            </button>
          ))}
          {from && fromBalance > 0 && (
            <button
              type="button"
              onClick={() => setAmountText(amountToInput(fromBalance, from.currency))}
              className="rounded-full border border-primary/30 bg-primary/5 px-3 py-1 text-sm font-semibold text-primary transition hover:bg-primary/10"
            >
              {t.transfer.all}
            </button>
          )}
        </div>

        {overBalance && from && (
          <p className="mt-3 rounded-lg bg-warning/15 px-3 py-2 text-xs text-amber-800">
            {t.transfer.overBalance
              .replace('{amount}', formatMoney(fromBalance, from.currency))
              .replace('{account}', from.name)}
          </p>
        )}

        {/* Exchange rate: only for USD <-> KHR */}
        {needsRate && (
          <div className="mt-5 rounded-xl bg-slate-50 p-3">
            <label htmlFor="rate" className="flex items-center justify-center gap-2 text-sm font-medium text-slate-600">
              <span>$1 =</span>
              <span>៛</span>
              <input
                id="rate"
                inputMode="decimal"
                autoComplete="off"
                value={rateText}
                onChange={(event) => setRateText(event.target.value)}
                placeholder="4100"
                aria-label={t.transfer.rate}
                className="w-28 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-center text-base font-semibold tabular-nums outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </label>
            <p className="mt-2 text-xs text-slate-500">{t.transfer.rateHint}</p>
          </div>
        )}

        {to && (
          <div className="mt-5 border-t border-dashed border-slate-200 pt-4">
            <p className="text-sm text-slate-500">{t.transfer.receives.replace('{account}', to.name)}</p>
            <p className="mt-1 text-3xl font-bold tabular-nums text-success">
              {receivedMinor !== null ? `+${formatMoney(receivedMinor, to.currency)}` : '—'}
            </p>
          </div>
        )}
      </section>

      {/* 3. Balances after the transfer */}
      {from && to && amountMinor !== null && receivedMinor !== null && (
        <section className={card}>
          <h2 className="text-sm font-semibold text-slate-700">{t.transfer.after}</h2>
          <dl className="mt-3 space-y-2 text-sm">
            {[
              { account: from, before: fromBalance, after: fromBalance - amountMinor },
              { account: to, before: toBalance, after: toBalance + receivedMinor },
            ].map(({ account, before, after }) => (
              <div key={account.id} className="flex items-center justify-between gap-3">
                <dt className="truncate text-slate-600">{account.name}</dt>
                <dd className="flex items-center gap-2 tabular-nums">
                  <span className="text-slate-400">{formatMoney(before, account.currency)}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                  <span className={`font-semibold ${after < 0 ? 'text-red-600' : ''}`}>
                    {formatMoney(after, account.currency)}
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {/* 4. Date and note */}
      <section className={`${card} grid gap-4 sm:grid-cols-2`}>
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
      </section>

      <p className="flex items-center justify-center gap-2 text-xs text-slate-500">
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
          className="flex items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
        >
          <Send className="h-4 w-4" />
          {saving ? t.transactionForm.saving : t.transfer.submit}
        </button>
      </div>
    </form>
  )
}

// Quick amounts (minor units): $10 $20 $50 $100, ៛10,000 ៛20,000 ៛50,000 ៛100,000
const QUICK_AMOUNTS: Record<Currency, number[]> = {
  USD: [1000, 2000, 5000, 10000],
  KHR: [10000, 20000, 50000, 100000],
}

const TYPE_ICONS: Record<AccountType, LucideIcon> = {
  cash: Banknote,
  bank: Landmark,
  ewallet: Smartphone,
  other: Wallet,
}

type AccountPickerProps = {
  id: string
  label: string
  account: Account | null
  balance: number
  accounts: Account[]
  balances: Map<string, number>
  onChange: (id: string) => void
}

// A big account card. The real <select> lies invisibly on top of it, so tapping
// the card opens the phone's normal account list.
function AccountPicker({ id, label, account, balance, accounts, balances, onChange }: AccountPickerProps) {
  const Icon = account ? TYPE_ICONS[account.type] : Wallet
  return (
    <div className="relative flex items-center gap-3 rounded-xl border border-slate-200 p-4 transition hover:border-primary has-[select:focus-visible]:border-primary has-[select:focus-visible]:ring-2 has-[select:focus-visible]:ring-primary/20">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">{label}</p>
        <p className="truncate font-semibold">{account?.name ?? '—'}</p>
      </div>
      {account && (
        <div className="text-right">
          <p className={`font-semibold tabular-nums ${balance < 0 ? 'text-red-600' : ''}`}>
            {formatMoney(balance, account.currency)}
          </p>
          <p className="text-xs text-slate-500">{account.currency}</p>
        </div>
      )}
      <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
      <select
        id={id}
        aria-label={label}
        value={account?.id ?? ''}
        onChange={(event) => onChange(event.target.value)}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      >
        {accounts.map((option) => (
          <option key={option.id} value={option.id}>
            {option.name} · {formatMoney(balances.get(option.id) ?? 0, option.currency)}
          </option>
        ))}
      </select>
    </div>
  )
}