import { useLiveQuery } from 'dexie-react-hooks'
import { Pause, Pencil, Play, Repeat, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link as RouterLink } from 'react-router'
import { CategoryIcon } from '../../components/common/CategoryIcon'
import { EmptyState } from '../../components/common/EmptyState'
import { SectionCard } from '../../components/common/SectionCard'
import { db } from '../../database/db'
import { useFinanceData } from '../../hooks/useFinanceData'
import { useLanguage } from '../../hooks/useLanguage'
import { deleteRule, dueDate, setRuleActive, setRuleAmount } from '../../services/recurringService'
import type { RecurringRule } from '../../types/database'
import { formatShortDate } from '../../utils/date'
import { getErrorMessage } from '../../utils/errorMessage'
import { amountToInput, formatMoney, parseAmountInput } from '../../utils/money'
import { inputClass } from '../Transactions/TransactionFormPage'

const smallButton =
  'flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100'

// List of repeating (monthly) income and expenses: pause, change amount, delete.
export function RecurringPage() {
  const { t, language } = useLanguage()
  const data = useFinanceData()
  const rules = useLiveQuery(() => db.recurring.toArray())
  const [today] = useState(() => new Date())
  const [editingId, setEditingId] = useState('')
  const [amountText, setAmountText] = useState('')
  const [error, setError] = useState('')

  const categoryById = useMemo(() => new Map((data?.categories ?? []).map((c) => [c.id, c])), [data])
  const accountById = useMemo(() => new Map((data?.accounts ?? []).map((a) => [a.id, a])), [data])

  // Income first, then by day of the month.
  const sorted = useMemo(
    () =>
      [...(rules ?? [])].sort(
        (a, b) => a.type.localeCompare(b.type) * -1 || a.dayOfMonth - b.dayOfMonth,
      ),
    [rules],
  )

  async function run(action: () => Promise<void>) {
    setError('')
    try {
      await action()
    } catch (caught) {
      setError(getErrorMessage(caught, t))
    }
  }

  function startEdit(rule: RecurringRule) {
    setEditingId(rule.id)
    setAmountText(amountToInput(rule.amountMinor, rule.currency))
    setError('')
  }

  async function saveAmount(rule: RecurringRule) {
    const amountMinor = parseAmountInput(amountText, rule.currency)
    if (amountMinor === null) {
      setError(t.errors.invalidAmount)
      return
    }
    await run(() => setRuleAmount(rule.id, amountMinor))
    setEditingId('')
  }

  if (!rules || !data) return null

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <SectionCard title={t.recurring.title} subtitle={t.recurring.subtitle}>
        {sorted.length === 0 ? (
          <EmptyState icon={Repeat} message={t.recurring.empty}>
            <RouterLink
              to="/income/new"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm hover:border-primary hover:text-primary"
            >
              {t.recurring.addIncome}
            </RouterLink>
            <RouterLink
              to="/expense/new"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm hover:border-primary hover:text-primary"
            >
              {t.recurring.addExpense}
            </RouterLink>
          </EmptyState>
        ) : (
          <ul className="divide-y divide-slate-100">
            {sorted.map((rule) => {
              const category = categoryById.get(rule.categoryId)
              const account = accountById.get(rule.accountId)
              const name = category ? (language === 'km' ? category.nameKm : category.nameEn) : ''
              const editing = editingId === rule.id
              return (
                <li key={rule.id} className={`py-4 ${rule.active ? '' : 'opacity-60'}`}>
                  <div className="flex items-center gap-3">
                    {category && <CategoryIcon icon={category.icon} color={category.color} />}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{rule.note || name}</p>
                      <p className="truncate text-xs text-slate-500">
                        {t.recurring.everyMonth.replace('{n}', String(rule.dayOfMonth))}
                        {account && ` · ${account.name}`}
                      </p>
                      <p className="text-xs text-slate-500">
                        {rule.active
                          ? t.recurring.next.replace(
                              '{date}',
                              formatShortDate(dueDate(rule, rule.nextMonth), language, t),
                            )
                          : t.recurring.paused}
                      </p>
                    </div>
                    <p
                      className={`shrink-0 text-sm font-semibold tabular-nums ${
                        rule.type === 'income' ? 'text-success' : 'text-red-600'
                      }`}
                    >
                      {rule.type === 'income' ? '+' : '−'}
                      {formatMoney(rule.amountMinor, rule.currency)}
                    </p>
                  </div>

                  {editing ? (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <input
                        aria-label={t.recurring.changeAmount}
                        inputMode={rule.currency === 'USD' ? 'decimal' : 'numeric'}
                        value={amountText}
                        onChange={(event) => setAmountText(event.target.value)}
                        className={`${inputClass} max-w-40`}
                      />
                      <button
                        type="button"
                        onClick={() => void saveAmount(rule)}
                        className="rounded-xl bg-primary px-4 text-sm font-semibold text-white hover:bg-blue-700"
                      >
                        {t.recurring.save}
                      </button>
                      <button type="button" onClick={() => setEditingId('')} className={smallButton}>
                        {t.recurring.cancel}
                      </button>
                    </div>
                  ) : (
                    <div className="mt-2 flex flex-wrap gap-1">
                      <button type="button" onClick={() => startEdit(rule)} className={smallButton}>
                        <Pencil className="h-4 w-4" />
                        {t.recurring.changeAmount}
                      </button>
                      <button
                        type="button"
                        onClick={() => void run(() => setRuleActive(rule.id, !rule.active, today))}
                        className={smallButton}
                      >
                        {rule.active ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                        {rule.active ? t.recurring.pause : t.recurring.resume}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(t.recurring.confirmDelete)) void run(() => deleteRule(rule.id))
                        }}
                        className={`${smallButton} text-red-600 hover:bg-red-50`}
                      >
                        <Trash2 className="h-4 w-4" />
                        {t.recurring.delete}
                      </button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
        {error && (
          <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}
        <p className="mt-4 text-xs text-slate-500">{t.recurring.howTo}</p>
      </SectionCard>
    </div>
  )
}
