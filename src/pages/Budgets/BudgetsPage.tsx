import { useLiveQuery } from 'dexie-react-hooks'
import { AlertTriangle, Check, ChevronLeft, ChevronRight, Copy, Pencil, PieChart, Trash2, X } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { CategoryIcon } from '../../components/common/CategoryIcon'
import { EmptyState } from '../../components/common/EmptyState'
import { ProgressBar } from '../../components/common/ProgressBar'
import { SegmentedControl } from '../../components/common/SegmentedControl'
import { db } from '../../database/db'
import { useFinanceData } from '../../hooks/useFinanceData'
import { useDefaultCurrency } from '../../hooks/useDefaultCurrency'
import { useLanguage } from '../../hooks/useLanguage'
import { copyBudgets, deleteBudget, monthlySpending, setBudget } from '../../services/budgetService'
import type { Budget, Category } from '../../types/database'
import { CURRENCIES } from '../../types/finance'
import { formatMonth, shiftMonth, toYearMonth } from '../../utils/date'
import { getErrorMessage } from '../../utils/errorMessage'
import { amountToInput, formatMoney, parseAmountInput } from '../../utils/money'
import { inputClass, labelClass } from '../Transactions/TransactionFormPage'

const WHOLE_MONTH = '__all__' // select value for the overall budget
const iconButton = 'rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800'

export function BudgetsPage() {
  const { t, language } = useLanguage()
  const data = useFinanceData()
  const [month, setMonth] = useState(() => toYearMonth(new Date()))
  const [currency, setCurrency] = useDefaultCurrency()

  // Budgets of the chosen month and currency, and whether last month had any.
  const budgetData = useLiveQuery(async () => {
    const [budgets, previousCount] = await Promise.all([
      db.budgets.where('[month+currency]').equals([month, currency]).toArray(),
      db.budgets.where('[month+currency]').equals([shiftMonth(month, -1), currency]).count(),
    ])
    return { budgets, previousCount }
  }, [month, currency])

  const spending = useMemo(
    () => monthlySpending(data?.transactions ?? [], month, currency),
    [data, month, currency],
  )

  const [pickedCategory, setPickedCategory] = useState('')
  const [amountText, setAmountText] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editText, setEditText] = useState('')
  const [error, setError] = useState('')

  if (!data || !budgetData) return null

  const categoryById = new Map(data.categories.map((category) => [category.id, category]))
  const overall = budgetData.budgets.find((budget) => budget.categoryId === null)
  const categoryBudgets = budgetData.budgets
    .filter((budget) => budget.categoryId !== null)
    .sort(
      (a, b) =>
        (categoryById.get(a.categoryId ?? '')?.sortOrder ?? 0) -
        (categoryById.get(b.categoryId ?? '')?.sortOrder ?? 0),
    )

  // Expense categories that can still get a budget this month.
  const usedIds = new Set(budgetData.budgets.map((budget) => budget.categoryId))
  const choices = data.categories.filter(
    (category) => category.type === 'expense' && category.status === 'active' && !usedIds.has(category.id),
  )
  const selectValue =
    pickedCategory && (pickedCategory === WHOLE_MONTH ? !overall : choices.some((c) => c.id === pickedCategory))
      ? pickedCategory
      : !overall
        ? WHOLE_MONTH
        : (choices[0]?.id ?? '')

  const categoryName = (category: Category) => (language === 'km' ? category.nameKm : category.nameEn)

  async function run(action: () => Promise<unknown>) {
    setError('')
    try {
      await action()
      return true
    } catch (caught) {
      setError(getErrorMessage(caught, t))
      return false
    }
  }

  async function handleAdd(event: FormEvent) {
    event.preventDefault()
    const amountMinor = parseAmountInput(amountText, currency)
    if (amountMinor === null) {
      setError(t.errors.invalidAmount)
      return
    }
    const ok = await run(() =>
      setBudget({
        month,
        currency,
        amountMinor,
        categoryId: selectValue === WHOLE_MONTH ? null : selectValue,
      }),
    )
    if (ok) {
      setAmountText('')
      setPickedCategory('')
    }
  }

  async function saveEdit(budget: Budget) {
    const amountMinor = parseAmountInput(editText, currency)
    if (amountMinor === null) {
      setError(t.errors.invalidAmount)
      return
    }
    if (await run(() => setBudget({ ...budget, amountMinor }))) setEditingId(null)
  }

  function renderBudget(budget: Budget) {
    const category = budget.categoryId ? categoryById.get(budget.categoryId) : undefined
    const spent = spending.get(budget.categoryId) ?? 0
    const remaining = budget.amountMinor - spent
    const percent = (spent / budget.amountMinor) * 100
    const isEditing = editingId === budget.id
    const name = category ? categoryName(category) : t.budgets.wholeMonth

    return (
      <li key={budget.id} className="py-4">
        <div className="flex items-center gap-3">
          {category ? (
            <CategoryIcon icon={category.icon} color={category.color} />
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-navy text-white">
              <PieChart className="h-5 w-5" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{name}</p>
            <p className="text-xs text-slate-500 tabular-nums">
              {t.budgets.spent} {formatMoney(spent, currency)} / {formatMoney(budget.amountMinor, currency)}
            </p>
          </div>

          {isEditing ? (
            <div className="flex items-center gap-1">
              <input
                aria-label={t.budgets.limit}
                autoFocus
                inputMode="decimal"
                value={editText}
                onChange={(event) => setEditText(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') void saveEdit(budget)
                  if (event.key === 'Escape') setEditingId(null)
                }}
                className="w-28 rounded-lg border border-slate-200 px-2 py-1.5 text-right text-sm tabular-nums outline-none focus:border-primary"
              />
              <button type="button" onClick={() => void saveEdit(budget)} className={iconButton} aria-label={t.transactionForm.save}>
                <Check className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => setEditingId(null)} className={iconButton} aria-label={t.transactionForm.cancel}>
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center">
              <button
                type="button"
                onClick={() => {
                  setEditingId(budget.id)
                  setEditText(amountToInput(budget.amountMinor, currency))
                }}
                className={iconButton}
                aria-label={t.accounts.edit}
                title={t.accounts.edit}
              >
                <Pencil className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(t.budgets.confirmDelete)) void run(() => deleteBudget(budget.id))
                }}
                className={`${iconButton} hover:bg-red-50 hover:text-red-600`}
                aria-label={t.accounts.delete}
                title={t.accounts.delete}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        <div className="mt-3">
          <ProgressBar value={spent} max={budget.amountMinor} label={name} />
        </div>
        <div className="mt-1.5 flex items-center justify-between text-xs tabular-nums">
          <span
            className={`flex items-center gap-1 font-medium ${
              percent > 100 ? 'text-red-600' : percent >= 80 ? 'text-amber-600' : 'text-slate-500'
            }`}
          >
            {percent >= 80 && <AlertTriangle className="h-3.5 w-3.5" />}
            {Math.round(percent)}%
            {percent > 100 ? ` · ${t.budgets.overLimit}` : percent >= 80 ? ` · ${t.budgets.nearLimit}` : ''}
          </span>
          <span className={remaining < 0 ? 'font-medium text-red-600' : 'text-slate-600'}>
            {remaining < 0
              ? `${t.budgets.over} ${formatMoney(-remaining, currency)}`
              : `${t.budgets.left} ${formatMoney(remaining, currency)}`}
          </span>
        </div>
      </li>
    )
  }

  const canAdd = !overall || choices.length > 0

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Month and currency */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => setMonth(shiftMonth(month, -1))} className={iconButton} aria-label={t.budgets.previousMonth} title={t.budgets.previousMonth}>
            <ChevronLeft className="h-5 w-5" />
          </button>
          <h2 className="min-w-36 text-center text-lg font-semibold">{formatMonth(month, language, t)}</h2>
          <button type="button" onClick={() => setMonth(shiftMonth(month, 1))} className={iconButton} aria-label={t.budgets.nextMonth} title={t.budgets.nextMonth}>
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
        <SegmentedControl
          ariaLabel={t.dashboard.currencyLabel}
          value={currency}
          onChange={(value) => {
            setCurrency(value)
            setEditingId(null)
          }}
          options={CURRENCIES.map((value) => ({ value, label: value }))}
        />
      </div>

      {/* Add a budget */}
      {canAdd ? (
        <form
          onSubmit={handleAdd}
          noValidate
          className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-[1fr_10rem_auto] sm:items-end"
        >
          <div>
            <label htmlFor="budget-category" className={labelClass}>
              {t.budgets.category}
            </label>
            <select
              id="budget-category"
              value={selectValue}
              onChange={(event) => setPickedCategory(event.target.value)}
              className={inputClass}
            >
              {!overall && <option value={WHOLE_MONTH}>{t.budgets.wholeMonth}</option>}
              {choices.map((category) => (
                <option key={category.id} value={category.id}>
                  {categoryName(category)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="budget-amount" className={labelClass}>
              {t.budgets.limit}
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center font-semibold text-slate-400">
                {currency === 'USD' ? '$' : '៛'}
              </span>
              <input
                id="budget-amount"
                inputMode="decimal"
                autoComplete="off"
                value={amountText}
                onChange={(event) => setAmountText(event.target.value)}
                placeholder={currency === 'USD' ? '0.00' : '0'}
                className={`${inputClass} pl-8 tabular-nums`}
              />
            </div>
          </div>
          <button
            type="submit"
            className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
          >
            {t.budgets.add}
          </button>
          <p className="text-xs text-slate-500 sm:col-span-3">{t.budgets.currencyHint}</p>
        </form>
      ) : (
        <p className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-500">{t.budgets.allSet}</p>
      )}

      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {/* The budgets */}
      {budgetData.budgets.length === 0 ? (
        <EmptyState icon={PieChart} message={t.budgets.noBudgets}>
          {budgetData.previousCount > 0 && (
            <button
              type="button"
              onClick={() => void run(() => copyBudgets(shiftMonth(month, -1), month, currency))}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50"
            >
              <Copy className="h-4 w-4" />
              {t.budgets.copyPrevious}
            </button>
          )}
        </EmptyState>
      ) : (
        <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white px-5 shadow-sm">
          {overall && renderBudget(overall)}
          {categoryBudgets.map(renderBudget)}
        </ul>
      )}
    </div>
  )
}
