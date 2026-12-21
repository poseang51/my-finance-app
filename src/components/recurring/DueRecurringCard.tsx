import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { Link as RouterLink } from 'react-router'
import { db } from '../../database/db'
import { useLanguage } from '../../hooks/useLanguage'
import { addDue, findDue, skipDue } from '../../services/recurringService'
import type { Category } from '../../types/database'
import { formatShortDate } from '../../utils/date'
import { getErrorMessage } from '../../utils/errorMessage'
import { formatMoney } from '../../utils/money'
import { CategoryIcon } from '../common/CategoryIcon'
import { SectionCard } from '../common/SectionCard'

// Dashboard card: repeating transactions whose date has come.
// Hidden when nothing is due.
export function DueRecurringCard({ categoryById }: { categoryById: Map<string, Category> }) {
  const { t, language } = useLanguage()
  const [today] = useState(() => new Date())
  const rules = useLiveQuery(() => db.recurring.toArray())
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')

  const due = findDue(rules ?? [], today)
  if (due.length === 0) return null

  async function run(id: string, action: (id: string) => Promise<void>) {
    setBusyId(id)
    setError('')
    try {
      await action(id)
    } catch (caught) {
      setError(getErrorMessage(caught, t))
    }
    setBusyId('')
  }

  return (
    <SectionCard
      title={`${t.recurring.dueTitle} (${due.length})`}
      subtitle={t.recurring.dueSubtitle}
      className="border-primary/30!"
      action={
        <RouterLink
          to="/recurring"
          className="flex shrink-0 items-center gap-1 text-sm font-medium text-primary hover:underline"
        >
          {t.recurring.manage}
          <ChevronRight className="h-4 w-4" />
        </RouterLink>
      }
    >
      <ul className="divide-y divide-slate-100">
        {due.map(({ rule, date }) => {
          const category = categoryById.get(rule.categoryId)
          const name = category ? (language === 'km' ? category.nameKm : category.nameEn) : ''
          return (
            <li key={rule.id} className="flex flex-wrap items-center gap-3 py-3">
              {category && <CategoryIcon icon={category.icon} color={category.color} />}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{rule.note || name}</p>
                <p className="text-xs text-slate-500">{formatShortDate(date, language, t)}</p>
              </div>
              <p
                className={`shrink-0 text-sm font-semibold tabular-nums ${
                  rule.type === 'income' ? 'text-success' : 'text-red-600'
                }`}
              >
                {rule.type === 'income' ? '+' : '−'}
                {formatMoney(rule.amountMinor, rule.currency)}
              </p>
              <div className="flex shrink-0 gap-2">
                <button
                  type="button"
                  disabled={busyId !== ''}
                  onClick={() => void run(rule.id, skipDue)}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  {t.recurring.skip}
                </button>
                <button
                  type="button"
                  disabled={busyId !== ''}
                  onClick={() => void run(rule.id, addDue)}
                  className="rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
                >
                  {t.recurring.add}
                </button>
              </div>
            </li>
          )
        })}
      </ul>
      {error && (
        <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
    </SectionCard>
  )
}
