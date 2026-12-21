import { CheckCircle2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { CategoryIcon } from '../common/CategoryIcon'
import { ProgressBar } from '../common/ProgressBar'
import { useLanguage } from '../../hooks/useLanguage'
import { monthlyNeeded } from '../../services/savingsService'
import type { SavingsGoal } from '../../types/database'
import { formatShortDate, toISODate } from '../../utils/date'
import { formatMoney } from '../../utils/money'

type GoalCardProps = {
  goal: SavingsGoal
  saved: number
  children?: ReactNode // buttons at the bottom
}

// One savings goal with its progress. Used on the Savings page and the goal page.
export function GoalCard({ goal, saved, children }: GoalCardProps) {
  const { t, language } = useLanguage()
  const [today] = useState(() => toISODate(new Date())) // read the clock once
  const remaining = goal.targetAmountMinor - saved
  const percent = Math.round((saved / goal.targetAmountMinor) * 100)
  const plan = monthlyNeeded(goal, saved, today)
  const isOverdue = goal.targetDate !== null && goal.targetDate < today && remaining > 0

  return (
    <article
      className={`flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm ${
        goal.status === 'archived' ? 'opacity-70' : ''
      }`}
    >
      <div className="flex items-start gap-3">
        <CategoryIcon icon={goal.icon} color={goal.color} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-semibold">{goal.name}</h3>
          {goal.targetDate && (
            <p className={`text-xs ${isOverdue ? 'text-red-600' : 'text-slate-500'}`}>
              {t.savings.due}: {formatShortDate(goal.targetDate, language, t)}
            </p>
          )}
        </div>
        <span className="text-sm font-semibold tabular-nums text-slate-600">{percent}%</span>
      </div>

      <p className="mt-4 text-xs text-slate-500">{t.savings.saved}</p>
      <p className="truncate text-xl font-bold tabular-nums">
        {formatMoney(saved, goal.currency)}{' '}
        <span className="text-sm font-medium text-slate-400">
          {t.savings.of} {formatMoney(goal.targetAmountMinor, goal.currency)}
        </span>
      </p>
      <div className="mt-3">
        <ProgressBar value={saved} max={goal.targetAmountMinor} mode="goal" label={goal.name} />
      </div>

      <div className="mt-2 text-xs">
        {remaining <= 0 ? (
          <p className="flex items-center gap-1 font-medium text-success">
            <CheckCircle2 className="h-4 w-4" />
            {t.savings.reached}
          </p>
        ) : (
          <>
            <p className="tabular-nums text-slate-600">
              {t.savings.remaining}: {formatMoney(remaining, goal.currency)}
            </p>
            {plan && (
              <p className="mt-1 text-slate-500">
                {t.savings.perMonth
                  .replace('{amount}', formatMoney(plan.perMonth, goal.currency))
                  .replace('{months}', String(plan.months))}
              </p>
            )}
            {isOverdue && <p className="mt-1 text-red-600">{t.savings.overdue}</p>}
          </>
        )}
      </div>

      {children && <div className="mt-4 flex flex-wrap gap-1 border-t border-slate-100 pt-3">{children}</div>}
    </article>
  )
}
