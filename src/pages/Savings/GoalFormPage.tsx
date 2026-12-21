import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router'
import { CategoryIcon } from '../../components/common/CategoryIcon'
import { CATEGORY_COLORS, CATEGORY_ICONS, PICKABLE_ICONS } from '../../components/common/categoryIcons'
import { SegmentedControl } from '../../components/common/SegmentedControl'
import { db } from '../../database/db'
import { useLanguage } from '../../hooks/useLanguage'
import { createGoal, goalHasContributions, updateGoal } from '../../services/savingsService'
import type { SavingsGoal } from '../../types/database'
import { CURRENCIES, type Currency } from '../../types/finance'
import { getErrorMessage } from '../../utils/errorMessage'
import { amountToInput, parseAmountInput } from '../../utils/money'
import { NotFoundPage } from '../NotFoundPage'
import { inputClass, labelClass } from '../Transactions/TransactionFormPage'

// /savings/new and /savings/:id/edit
export function GoalFormPage() {
  const { id } = useParams()

  const loaded = useLiveQuery(async () => {
    if (!id) return { goal: undefined, locked: false }
    const goal = await db.savings_goals.get(id)
    if (!goal) return null
    return { goal, locked: await goalHasContributions(id) }
  }, [id])

  if (loaded === undefined) return null
  if (loaded === null) return <NotFoundPage />

  return <GoalForm key={id ?? 'new'} goal={loaded.goal} currencyLocked={loaded.locked} />
}

type GoalFormProps = {
  goal?: SavingsGoal
  currencyLocked: boolean
}

function GoalForm({ goal, currencyLocked }: GoalFormProps) {
  const { t } = useLanguage()
  const navigate = useNavigate()

  const [name, setName] = useState(goal?.name ?? '')
  const [currency, setCurrency] = useState<Currency>(goal?.currency ?? 'USD')
  const [targetText, setTargetText] = useState(() =>
    goal ? amountToInput(goal.targetAmountMinor, goal.currency) : '',
  )
  const [targetDate, setTargetDate] = useState(goal?.targetDate ?? '')
  const [icon, setIcon] = useState(goal?.icon ?? 'PiggyBank')
  const [color, setColor] = useState(goal?.color ?? CATEGORY_COLORS[0])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
    const targetAmountMinor = parseAmountInput(targetText, currency)
    if (targetAmountMinor === null) {
      setError(t.errors.invalidAmount)
      return
    }
    const input = { name, currency, targetAmountMinor, targetDate: targetDate || null, icon, color }
    setSaving(true)
    try {
      if (goal) {
        await updateGoal(goal.id, input)
        navigate(`/savings/${goal.id}`)
      } else {
        const id = await createGoal(input)
        navigate(`/savings/${id}`)
      }
    } catch (caught) {
      setError(getErrorMessage(caught, t))
      setSaving(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <div>
        <label htmlFor="goal-name" className={labelClass}>
          {t.savings.name}
        </label>
        <input
          id="goal-name"
          value={name}
          maxLength={60}
          onChange={(event) => setName(event.target.value)}
          placeholder={t.savings.namePlaceholder}
          className={inputClass}
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <span className={labelClass}>{t.accounts.currency}</span>
          {currencyLocked ? (
            <>
              <p className="py-2 font-semibold">{currency}</p>
              <p className="text-xs text-slate-500">{t.errors.goalHasContributions}</p>
            </>
          ) : (
            <SegmentedControl
              ariaLabel={t.accounts.currency}
              value={currency}
              onChange={setCurrency}
              options={CURRENCIES.map((value) => ({ value, label: value }))}
            />
          )}
        </div>
        <div>
          <label htmlFor="goal-target" className={labelClass}>
            {t.savings.target}
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center font-semibold text-slate-400">
              {currency === 'USD' ? '$' : '៛'}
            </span>
            <input
              id="goal-target"
              inputMode="decimal"
              autoComplete="off"
              value={targetText}
              onChange={(event) => setTargetText(event.target.value)}
              placeholder={currency === 'USD' ? '0.00' : '0'}
              className={`${inputClass} pl-8 tabular-nums`}
            />
          </div>
        </div>
      </div>

      <div>
        <label htmlFor="goal-date" className={labelClass}>
          {t.savings.targetDate}
        </label>
        <input
          id="goal-date"
          type="date"
          value={targetDate}
          onChange={(event) => setTargetDate(event.target.value)}
          className={inputClass}
        />
      </div>

      <div>
        <span className={labelClass}>{t.categories.icon}</span>
        <div className="grid grid-cols-6 gap-2 sm:grid-cols-10">
          {PICKABLE_ICONS.map((value) => {
            const Icon = CATEGORY_ICONS[value]
            const selected = value === icon
            return (
              <button
                key={value}
                type="button"
                onClick={() => setIcon(value)}
                aria-label={value}
                aria-pressed={selected}
                className={`flex aspect-square items-center justify-center rounded-lg border transition ${
                  selected
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-slate-200 text-slate-500 hover:border-slate-300'
                }`}
              >
                <Icon className="h-5 w-5" />
              </button>
            )
          })}
        </div>
      </div>

      <div>
        <span className={labelClass}>{t.categories.color}</span>
        <div className="flex flex-wrap gap-2">
          {CATEGORY_COLORS.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setColor(value)}
              aria-label={value}
              aria-pressed={value === color}
              className={`h-8 w-8 rounded-full transition ${
                value === color ? 'ring-2 ring-slate-900 ring-offset-2' : ''
              }`}
              style={{ backgroundColor: value }}
            />
          ))}
        </div>
      </div>

      <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-4">
        <CategoryIcon icon={icon} color={color} />
        <p className="font-medium">{name.trim() || '—'}</p>
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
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
