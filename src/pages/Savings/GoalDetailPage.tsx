import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, Minus, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link as RouterLink, useParams } from 'react-router'
import { SegmentedControl } from '../../components/common/SegmentedControl'
import { GoalCard } from '../../components/savings/GoalCard'
import { db } from '../../database/db'
import { useLanguage } from '../../hooks/useLanguage'
import { addContribution, deleteContribution, savedTotal } from '../../services/savingsService'
import type { SavingsContribution, SavingsGoal } from '../../types/database'
import { formatShortDate, toISODate } from '../../utils/date'
import { getErrorMessage } from '../../utils/errorMessage'
import { formatMoney, parseAmountInput } from '../../utils/money'
import { NotFoundPage } from '../NotFoundPage'
import { inputClass, labelClass } from '../Transactions/TransactionFormPage'

// /savings/:id — one goal, add or take out money, and its history.
export function GoalDetailPage() {
  const { id = '' } = useParams()

  const data = useLiveQuery(async () => {
    const goal = await db.savings_goals.get(id)
    if (!goal) return null
    const contributions = await db.savings_contributions.where('goalId').equals(id).toArray()
    // Newest first
    contributions.sort(
      (a, b) => b.contributionDate.localeCompare(a.contributionDate) || b.createdAt.localeCompare(a.createdAt),
    )
    return { goal, contributions }
  }, [id])

  if (data === undefined) return null
  if (data === null) return <NotFoundPage />

  return <GoalDetail goal={data.goal} contributions={data.contributions} />
}

type Direction = 'in' | 'out'

function GoalDetail({ goal, contributions }: { goal: SavingsGoal; contributions: SavingsContribution[] }) {
  const { t, language } = useLanguage()
  const saved = savedTotal(contributions)

  const [direction, setDirection] = useState<Direction>('in')
  const [amountText, setAmountText] = useState('')
  const [date, setDate] = useState(() => toISODate(new Date()))
  const [note, setNote] = useState('')
  const [error, setError] = useState('')

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
    const amount = parseAmountInput(amountText, goal.currency)
    if (amount === null) {
      setError(t.errors.invalidAmount)
      return
    }
    try {
      await addContribution(goal.id, direction === 'in' ? amount : -amount, date, note)
      setAmountText('')
      setNote('')
    } catch (caught) {
      setError(getErrorMessage(caught, t))
    }
  }

  async function handleDelete(entry: SavingsContribution) {
    if (!window.confirm(t.savings.confirmDeleteEntry)) return
    try {
      await deleteContribution(entry.id)
    } catch (caught) {
      setError(getErrorMessage(caught, t))
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <RouterLink to="/savings" className="flex items-center gap-1 text-sm font-medium text-slate-600 hover:text-primary">
          <ArrowLeft className="h-4 w-4" />
          {t.nav.savings}
        </RouterLink>
        <RouterLink
          to={`/savings/${goal.id}/edit`}
          className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100"
        >
          <Pencil className="h-4 w-4" />
          {t.accounts.edit}
        </RouterLink>
      </div>

      <GoalCard goal={goal} saved={saved} />

      {/* Add or take out money */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <SegmentedControl
          ariaLabel={t.savings.amount}
          value={direction}
          onChange={setDirection}
          options={[
            { value: 'in', label: t.savings.addMoney },
            { value: 'out', label: t.savings.withdraw },
          ]}
        />
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="entry-amount" className={labelClass}>
              {t.savings.amount}
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center font-semibold text-slate-400">
                {goal.currency === 'USD' ? '$' : '៛'}
              </span>
              <input
                id="entry-amount"
                inputMode="decimal"
                autoComplete="off"
                value={amountText}
                onChange={(event) => setAmountText(event.target.value)}
                placeholder={goal.currency === 'USD' ? '0.00' : '0'}
                className={`${inputClass} pl-8 tabular-nums`}
              />
            </div>
          </div>
          <div>
            <label htmlFor="entry-date" className={labelClass}>
              {t.transactionForm.date}
            </label>
            <input
              id="entry-date"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="entry-note" className={labelClass}>
              {t.savings.note}
            </label>
            <input
              id="entry-note"
              value={note}
              maxLength={200}
              onChange={(event) => setNote(event.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        {error && (
          <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            className={`flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition ${
              direction === 'in' ? 'bg-success hover:bg-green-700' : 'bg-red-600 hover:bg-red-700'
            }`}
          >
            {direction === 'in' ? <Plus className="h-4 w-4" /> : <Minus className="h-4 w-4" />}
            {direction === 'in' ? t.savings.addMoney : t.savings.withdraw}
          </button>
        </div>
      </form>

      {/* History */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold">{t.savings.history}</h2>
        {contributions.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">{t.savings.noHistory}</p>
        ) : (
          <ul className="mt-2 divide-y divide-slate-100">
            {contributions.map((entry) => (
              <li key={entry.id} className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{formatShortDate(entry.contributionDate, language, t)}</p>
                  {entry.note && <p className="truncate text-xs text-slate-500">{entry.note}</p>}
                </div>
                <span
                  className={`font-semibold tabular-nums ${entry.amountMinor > 0 ? 'text-success' : 'text-red-600'}`}
                >
                  {entry.amountMinor > 0 ? '+' : '−'}
                  {formatMoney(Math.abs(entry.amountMinor), goal.currency)}
                </span>
                <button
                  type="button"
                  onClick={() => void handleDelete(entry)}
                  className="rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                  aria-label={t.accounts.delete}
                  title={t.accounts.delete}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
