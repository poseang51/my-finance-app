import { useLiveQuery } from 'dexie-react-hooks'
import { Archive, ArchiveRestore, Info, Pencil, PiggyBank, Plus, Trash2, Wallet } from 'lucide-react'
import { Link as RouterLink } from 'react-router'
import { EmptyState } from '../../components/common/EmptyState'
import { GoalCard } from '../../components/savings/GoalCard'
import { db } from '../../database/db'
import { useLanguage } from '../../hooks/useLanguage'
import { deleteGoal, savedByGoal, setGoalStatus } from '../../services/savingsService'
import type { SavingsGoal } from '../../types/database'
import { getErrorMessage } from '../../utils/errorMessage'

const buttonClass =
  'flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100'

export function SavingsPage() {
  const { t } = useLanguage()

  const data = useLiveQuery(async () => {
    const [goals, contributions] = await Promise.all([
      db.savings_goals.toArray(),
      db.savings_contributions.toArray(),
    ])
    goals.sort((a, b) => a.createdAt.localeCompare(b.createdAt)) // oldest first
    // Goals with any saved-money entry (even if added and then taken out again).
    const used = new Set(contributions.map((entry) => entry.goalId))
    return { goals, saved: savedByGoal(contributions), used }
  })

  if (!data) return null

  async function run(action: () => Promise<void>) {
    try {
      await action()
    } catch (caught) {
      window.alert(getErrorMessage(caught, t))
    }
  }

  const active = data.goals.filter((goal) => goal.status === 'active')
  const archived = data.goals.filter((goal) => goal.status === 'archived')

  function renderGoal(goal: SavingsGoal) {
    return (
      <GoalCard key={goal.id} goal={goal} saved={data?.saved.get(goal.id) ?? 0}>
        <RouterLink
          to={`/savings/${goal.id}`}
          className="flex items-center gap-1.5 rounded-lg bg-primary/10 px-2.5 py-1.5 text-xs font-semibold text-primary transition hover:bg-primary/20"
        >
          <Wallet className="h-3.5 w-3.5" />
          {t.savings.addMoney}
        </RouterLink>
        <RouterLink to={`/savings/${goal.id}/edit`} className={buttonClass}>
          <Pencil className="h-3.5 w-3.5" />
          {t.accounts.edit}
        </RouterLink>
        {goal.status === 'archived' ? (
          <>
            <button type="button" onClick={() => void run(() => setGoalStatus(goal.id, 'active'))} className={buttonClass}>
              <ArchiveRestore className="h-3.5 w-3.5" />
              {t.accounts.restore}
            </button>
            <button
              type="button"
              onClick={() => {
                if (window.confirm(t.savings.confirmDelete)) void run(() => deleteGoal(goal.id))
              }}
              className={`${buttonClass} text-red-600 hover:bg-red-50`}
            >
              <Trash2 className="h-3.5 w-3.5" />
              {t.accounts.delete}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => {
                if (window.confirm(t.savings.confirmArchive)) void run(() => setGoalStatus(goal.id, 'archived'))
              }}
              className={buttonClass}
            >
              <Archive className="h-3.5 w-3.5" />
              {t.accounts.archive}
            </button>
            {/* Made by mistake and nothing saved yet: delete in one step. */}
            {!data?.used.has(goal.id) && (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(t.savings.confirmDeleteEmpty)) void run(() => deleteGoal(goal.id))
                }}
                className={`${buttonClass} text-red-600 hover:bg-red-50`}
              >
                <Trash2 className="h-3.5 w-3.5" />
                {t.accounts.delete}
              </button>
            )}
          </>
        )}
      </GoalCard>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-start gap-2 text-sm text-slate-500">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          {t.savings.trackingOnly}
        </p>
        <RouterLink
          to="/savings/new"
          className="flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          {t.savings.newGoal}
        </RouterLink>
      </div>

      {active.length === 0 ? (
        <EmptyState icon={PiggyBank} message={t.savings.noGoals} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{active.map(renderGoal)}</div>
      )}

      {archived.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-semibold text-slate-600">{t.savings.archived}</h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{archived.map(renderGoal)}</div>
        </section>
      )}
    </div>
  )
}
