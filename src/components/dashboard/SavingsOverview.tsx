import { useLiveQuery } from 'dexie-react-hooks'
import { PiggyBank } from 'lucide-react'
import { Link as RouterLink } from 'react-router'
import { db } from '../../database/db'
import { useLanguage } from '../../hooks/useLanguage'
import { savedByGoal } from '../../services/savingsService'
import { formatMoney } from '../../utils/money'
import { CategoryIcon } from '../common/CategoryIcon'
import { EmptyState } from '../common/EmptyState'
import { ProgressBar } from '../common/ProgressBar'

const SHOW_COUNT = 4

// Active savings goals, each in its own currency (never mixed).
export function SavingsOverview({ linkClass }: { linkClass: string }) {
  const { t } = useLanguage()
  const data = useLiveQuery(async () => {
    const [goals, contributions] = await Promise.all([
      db.savings_goals.where('status').equals('active').toArray(),
      db.savings_contributions.toArray(),
    ])
    return { goals, saved: savedByGoal(contributions) }
  })

  if (!data) return null

  if (data.goals.length === 0) {
    return (
      <EmptyState icon={PiggyBank} message={t.dashboard.noSavings}>
        <RouterLink to="/savings/new" className={linkClass}>
          {t.dashboard.createGoal}
        </RouterLink>
      </EmptyState>
    )
  }

  const goals = data.goals
    .map((goal) => ({ goal, saved: data.saved.get(goal.id) ?? 0 }))
    .sort((a, b) => b.saved / b.goal.targetAmountMinor - a.saved / a.goal.targetAmountMinor)
    .slice(0, SHOW_COUNT)

  return (
    <ul className="space-y-4">
      {goals.map(({ goal, saved }) => (
        <li key={goal.id}>
          <RouterLink to={`/savings/${goal.id}`} className="flex items-center gap-3 rounded-xl transition hover:bg-slate-50">
            <CategoryIcon icon={goal.icon} color={goal.color} />
            <div className="min-w-0 flex-1">
              <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate font-medium">{goal.name}</span>
                <span className="shrink-0 tabular-nums text-slate-500">
                  {formatMoney(saved, goal.currency)} / {formatMoney(goal.targetAmountMinor, goal.currency)}
                </span>
              </div>
              <ProgressBar value={saved} max={goal.targetAmountMinor} mode="goal" label={goal.name} />
            </div>
          </RouterLink>
        </li>
      ))}
    </ul>
  )
}
