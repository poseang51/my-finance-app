import { useLiveQuery } from 'dexie-react-hooks'
import { Copy } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { CategoryIcon } from '../../components/common/CategoryIcon'
import { SegmentedControl } from '../../components/common/SegmentedControl'
import { db } from '../../database/db'
import { useFinanceData } from '../../hooks/useFinanceData'
import { useLanguage } from '../../hooks/useLanguage'
import { calculateBalances } from '../../services/balanceService'
import {
  createIncomeOrExpense,
  deleteTransaction,
  updateIncomeOrExpense,
} from '../../services/transactionService'
import { createWithRepeat } from '../../services/recurringService'
import type { CategoryType, Transaction } from '../../types/database'
import { toISODate } from '../../utils/date'
import { getErrorMessage } from '../../utils/errorMessage'
import { amountToInput, formatMoney, parseAmountInput } from '../../utils/money'

// Shared look for text inputs and selects.
export const inputClass =
  'w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base shadow-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20'
export const labelClass = 'mb-1.5 block text-sm font-medium text-slate-700'

type TransactionFormPageProps = {
  type: CategoryType // 'income' | 'expense'
  transaction?: Transaction // given = edit mode; missing = add mode
}

// Add Income / Add Expense. With ?copy=<id> in the address, the form starts as a
// copy of that transaction (same amount, account, category and note; today's date).
export function TransactionFormPage(props: TransactionFormPageProps) {
  const [searchParams] = useSearchParams()
  const copyId = props.transaction ? null : searchParams.get('copy')
  // undefined = still loading, null = nothing to copy
  const template = useLiveQuery(
    async () => (copyId ? ((await db.transactions.get(copyId)) ?? null) : null),
    [copyId],
  )
  if (template === undefined) return null
  const usable = template && template.type === props.type ? template : undefined
  return <TransactionForm key={copyId ?? 'new'} {...props} template={usable} />
}

// The form itself. Also used to edit an existing income or expense.
function TransactionForm({
  type,
  transaction,
  template,
}: TransactionFormPageProps & { template?: Transaction }) {
  const { t, language } = useLanguage()
  const navigate = useNavigate()
  const data = useFinanceData()
  const isEdit = transaction !== undefined

  // What the user has typed or picked. An empty id means "not picked yet".
  // In edit mode, everything starts with the saved values.
  // A copy starts with the template's values, but with today's date.
  const start = transaction ?? template
  const [amountText, setAmountText] = useState(() =>
    start ? amountToInput(start.amountMinor, start.currency) : '',
  )
  const [pickedAccountId, setPickedAccountId] = useState(start?.accountId ?? '')
  const [pickedCategoryId, setPickedCategoryId] = useState(start?.categoryId ?? '')
  const [today] = useState(() => toISODate(new Date()))
  const [date, setDate] = useState(() => transaction?.transactionDate ?? today)
  const [note, setNote] = useState(start?.note ?? '')
  const [repeat, setRepeat] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const activeAccounts = useMemo(
    () => (data?.accounts ?? []).filter((account) => account.status === 'active'),
    [data],
  )
  const categories = useMemo(
    () =>
      (data?.categories ?? []).filter(
        // Archived categories are hidden, except the one an old transaction already uses.
        (category) =>
          category.type === type &&
          (category.status === 'active' || category.id === transaction?.categoryId),
      ),
    [data, type, transaction],
  )
  const balances = useMemo(
    () => calculateBalances(data?.accounts ?? [], data?.transactions ?? []),
    [data],
  )

  // Until the user picks something, use the first account / category.
  const account =
    activeAccounts.find((item) => item.id === pickedAccountId) ?? activeAccounts[0] ?? null
  const category =
    categories.find((item) => item.id === pickedCategoryId) ?? categories[0] ?? null
  const currency = account?.currency ?? 'USD'

  const categoryName = (item: { nameKm: string; nameEn: string }) =>
    language === 'km' ? item.nameKm : item.nameEn

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')

    const amountMinor = parseAmountInput(amountText, currency)
    if (amountMinor === null) {
      setError(t.errors.invalidAmount)
      return
    }
    if (!account || !category) return

    const input = {
      type,
      accountId: account.id,
      categoryId: category.id,
      amountMinor,
      transactionDate: date,
      note,
    }

    setSaving(true)
    try {
      if (transaction) {
        await updateIncomeOrExpense(transaction.id, input)
        navigate('/transactions')
      } else if (repeat) {
        await createWithRepeat(input) // also saves a monthly reminder
        navigate('/')
      } else {
        await createIncomeOrExpense(input)
        navigate('/')
      }
    } catch (caught) {
      setError(getErrorMessage(caught, t))
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!transaction || !window.confirm(t.transactions.confirmDelete)) return
    try {
      await deleteTransaction(transaction.id)
      navigate('/transactions')
    } catch (caught) {
      setError(getErrorMessage(caught, t))
    }
  }

  if (!data) return null // still loading (very fast)

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto max-w-2xl space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
      noValidate
    >
      {/* Income / Expense switch (only when adding; an edit keeps its type) */}
      {!isEdit && (
        <SegmentedControl
          ariaLabel={t.transactionForm.typeLabel}
          value={type}
          onChange={(value) => navigate(value === 'income' ? '/income/new' : '/expense/new')}
          options={[
            { value: 'income', label: t.nav.addIncome },
            { value: 'expense', label: t.nav.addExpense },
          ]}
        />
      )}

      {activeAccounts.length === 0 ? (
        <p className="rounded-xl bg-warning/15 p-4 text-sm text-amber-800">
          {t.transactionForm.noActiveAccounts}
        </p>
      ) : (
        <>
          {/* Amount */}
          <div>
            <label htmlFor="amount" className={labelClass}>
              {t.transactionForm.amount}
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-lg font-semibold text-slate-400">
                {currency === 'USD' ? '$' : '៛'}
              </span>
              <input
                id="amount"
                inputMode={currency === 'USD' ? 'decimal' : 'numeric'}
                autoComplete="off"
                autoFocus
                value={amountText}
                onChange={(event) => setAmountText(event.target.value)}
                placeholder={currency === 'USD' ? '0.00' : '0'}
                className={`${inputClass} pl-8 text-2xl font-bold tabular-nums ${
                  type === 'income' ? 'text-success' : 'text-red-600'
                }`}
              />
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {currency === 'USD' ? t.transactionForm.amountHintUsd : t.transactionForm.amountHintKhr}
            </p>
          </div>

          {/* Account (its currency decides the amount's currency) */}
          <div>
            <label htmlFor="account" className={labelClass}>
              {t.transactionForm.account}
            </label>
            <select
              id="account"
              value={account?.id ?? ''}
              onChange={(event) => setPickedAccountId(event.target.value)}
              className={inputClass}
            >
              {activeAccounts.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} · {formatMoney(balances.get(item.id) ?? 0, item.currency)}
                </option>
              ))}
            </select>
          </div>

          {/* Category */}
          <fieldset>
            <legend className={labelClass}>{t.transactionForm.category}</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {categories.map((item) => {
                const selected = item.id === category?.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setPickedCategoryId(item.id)}
                    className={`flex min-w-0 items-center gap-2 rounded-xl border p-2 text-left text-sm transition ${
                      selected
                        ? 'border-primary bg-primary/5 ring-2 ring-primary/20'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <CategoryIcon icon={item.icon} color={item.color} />
                    <span className="min-w-0 leading-tight">{categoryName(item)}</span>
                  </button>
                )
              })}
            </div>
          </fieldset>

          {/* Date and note */}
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
              {/* A future date is allowed (e.g. planned), but it is often a mistake. */}
              {date > today && (
                <p className="mt-1 rounded-lg bg-warning/15 px-2 py-1 text-xs text-amber-800">
                  {t.transactionForm.futureDate}
                </p>
              )}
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
                placeholder={t.transactionForm.notePlaceholder}
                className={inputClass}
              />
            </div>
          </div>

          {/* Repeat every month (only when adding) */}
          {!isEdit && (
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3">
              <input
                id="repeat"
                type="checkbox"
                checked={repeat}
                onChange={(event) => setRepeat(event.target.checked)}
                className="mt-0.5 h-5 w-5 shrink-0 accent-primary"
              />
              <span className="min-w-0">
                <span className="block text-sm font-medium">{t.transactionForm.repeat}</span>
                <span className="block text-xs text-slate-500">{t.transactionForm.repeatHint}</span>
              </span>
            </label>
          )}

          {error && (
            <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}

          {/* Buttons */}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            {transaction && (
              <button
                type="button"
                onClick={() => navigate(`/${transaction.type}/new?copy=${transaction.id}`)}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                <Copy className="h-4 w-4" />
                {t.transactionForm.duplicate}
              </button>
            )}
            {isEdit && (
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
              className={`rounded-xl px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition disabled:opacity-60 ${
                type === 'income' ? 'bg-success hover:bg-green-700' : 'bg-red-600 hover:bg-red-700'
              }`}
            >
              {saving ? t.transactionForm.saving : t.transactionForm.save}
            </button>
          </div>
        </>
      )}
    </form>
  )
}
