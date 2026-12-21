import { useLiveQuery } from 'dexie-react-hooks'
import { Target } from 'lucide-react'
import { Link as RouterLink } from 'react-router'
import { db } from '../../database/db'
import { useLanguage } from '../../hooks/useLanguage'
import { monthlySpending } from '../../services/budgetService'
import type { Category, Transaction, YearMonth } from '../../types/database'
import type { Currency } from '../../types/finance'
import { formatMoney } from '../../utils/money'
import { EmptyState } from '../common/EmptyState'
import { ProgressBar } from '../common/ProgressBar'

const SHOW_COUNT = 5

type BudgetOverviewProps = {
  month: YearMonth
  currency: Currency
  transactions: Transaction[]
  categoryById: Map<string, Category>
  linkClass: string
}

// This month's budgets for the chosen currency, fullest first.
export function BudgetOverview({ month, currency, transactions, categoryById, linkClass }: BudgetOverviewProps) {
  const { t, language } = useLanguage()
  const budgets = useLiveQuery(
    () => db.budgets.where('[month+currency]').equals([month, currency]).toArray(),
    [month, currency],
  )

  if (!budgets) return null

  if (budgets.length === 0) {
    return (
      <EmptyState icon={Target} message={t.dashboard.noBudgets}>
        <RouterLink to="/budgets" className={linkClass}>
          {t.dashboard.setBudget}
        </RouterLink>
      </EmptyState>
    )
  }

  const spending = monthlySpending(transactions, month, currency)
  const rows = budgets
    .map((budget) => {
      const category = budget.categoryId ? categoryById.get(budget.categoryId) : undefined
      const spent = spending.get(budget.categoryId) ?? 0
      return {
        id: budget.id,
        isTotal: budget.categoryId === null,
        name: category ? (language === 'km' ? category.nameKm : category.nameEn) : t.budgets.wholeMonth,
        spent,
        limit: budget.amountMinor,
        ratio: spent / budget.amountMinor,
      }
    })
    // The total budget first, then the fullest budgets.
    .sort((a, b) => Number(b.isTotal) - Number(a.isTotal) || b.ratio - a.ratio)
    .slice(0, SHOW_COUNT)

  return (
    <ul className="space-y-4">
      {rows.map((row) => (
        <li key={row.id}>
          <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
            <span className={`truncate ${row.isTotal ? 'font-semibold' : 'font-medium'}`}>{row.name}</span>
            <span
              className={`shrink-0 tabular-nums ${row.ratio > 1 ? 'font-semibold text-red-600' : 'text-slate-500'}`}
            >
              {formatMoney(row.spent, currency)} / {formatMoney(row.limit, currency)}
            </span>
          </div>
          <ProgressBar value={row.spent} max={row.limit} label={row.name} />
        </li>
      ))}
    </ul>
  )
}
