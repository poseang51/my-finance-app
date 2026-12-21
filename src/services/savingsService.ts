import { db } from '../database/db'
import type { ISODate, RecordStatus, SavingsContribution, SavingsGoal } from '../types/database'
import type { Currency } from '../types/finance'
import { createId } from '../utils/id'
import { assertISODate, assertPositiveAmount, assertWholeNumber, FinanceError } from './errors'

// Savings goals only TRACK your progress. Adding money to a goal does not move
// money between accounts, so balances, income and expenses are not changed.

export type GoalInput = {
  name: string
  currency: Currency
  targetAmountMinor: number
  targetDate: ISODate | null
  icon: string
  color: string
}

function cleanGoal(input: GoalInput): GoalInput {
  const name = input.name.trim()
  if (!name) throw new FinanceError('INVALID_NAME')
  assertPositiveAmount(input.targetAmountMinor)
  if (input.targetDate) assertISODate(input.targetDate)
  return { ...input, name, targetDate: input.targetDate || null }
}

export async function goalHasContributions(goalId: string): Promise<boolean> {
  return (await db.savings_contributions.where('goalId').equals(goalId).count()) > 0
}

export async function createGoal(input: GoalInput): Promise<string> {
  const clean = cleanGoal(input)
  const now = new Date().toISOString()
  const goal: SavingsGoal = { id: createId(), ...clean, status: 'active', createdAt: now, updatedAt: now }
  await db.savings_goals.add(goal)
  return goal.id
}

export async function updateGoal(id: string, input: GoalInput): Promise<void> {
  const clean = cleanGoal(input)
  await db.transaction('rw', db.savings_goals, db.savings_contributions, async () => {
    const existing = await db.savings_goals.get(id)
    if (!existing) throw new FinanceError('GOAL_NOT_FOUND')
    // Saved amounts are in the goal's currency, so it cannot change later.
    if (existing.currency !== clean.currency && (await goalHasContributions(id))) {
      throw new FinanceError('GOAL_HAS_CONTRIBUTIONS')
    }
    await db.savings_goals.update(id, { ...clean, updatedAt: new Date().toISOString() })
  })
}

export async function setGoalStatus(id: string, status: RecordStatus): Promise<void> {
  const count = await db.savings_goals.update(id, { status, updatedAt: new Date().toISOString() })
  if (count === 0) throw new FinanceError('GOAL_NOT_FOUND')
}

// Deletes the goal AND its saved-money history.
export async function deleteGoal(id: string): Promise<void> {
  await db.transaction('rw', db.savings_goals, db.savings_contributions, async () => {
    await db.savings_contributions.where('goalId').equals(id).delete()
    await db.savings_goals.delete(id)
  })
}

// amountMinor > 0 adds money, amountMinor < 0 takes money out.
export async function addContribution(
  goalId: string,
  amountMinor: number,
  contributionDate: ISODate,
  note: string,
): Promise<string> {
  assertWholeNumber(amountMinor)
  if (amountMinor === 0) throw new FinanceError('INVALID_AMOUNT')
  assertISODate(contributionDate)

  return db.transaction('rw', db.savings_goals, db.savings_contributions, async () => {
    const goal = await db.savings_goals.get(goalId)
    if (!goal) throw new FinanceError('GOAL_NOT_FOUND')
    if (amountMinor < 0) {
      const saved = savedTotal(await db.savings_contributions.where('goalId').equals(goalId).toArray())
      if (saved + amountMinor < 0) throw new FinanceError('WITHDRAW_TOO_MUCH')
    }
    const contribution: SavingsContribution = {
      id: createId(),
      goalId,
      amountMinor,
      contributionDate,
      note: note.trim(),
      createdAt: new Date().toISOString(),
    }
    await db.savings_contributions.add(contribution)
    return contribution.id
  })
}

export async function deleteContribution(id: string): Promise<void> {
  await db.savings_contributions.delete(id)
}

// ---------- pure calculations ----------

export function savedTotal(contributions: SavingsContribution[]): number {
  return contributions.reduce((sum, item) => sum + item.amountMinor, 0)
}

// Saved amount per goal id.
export function savedByGoal(contributions: SavingsContribution[]): Map<string, number> {
  const totals = new Map<string, number>()
  for (const item of contributions) {
    totals.set(item.goalId, (totals.get(item.goalId) ?? 0) + item.amountMinor)
  }
  return totals
}

// How much to save each month to reach the target on time.
// null when there is no target date, the goal is reached, or the date has passed.
export function monthlyNeeded(
  goal: SavingsGoal,
  saved: number,
  today: ISODate,
): { months: number; perMonth: number } | null {
  const remaining = goal.targetAmountMinor - saved
  if (!goal.targetDate || remaining <= 0 || goal.targetDate < today) return null
  const [y1, m1] = today.split('-').map(Number)
  const [y2, m2] = goal.targetDate.split('-').map(Number)
  const months = Math.max(1, (y2 - y1) * 12 + (m2 - m1))
  return { months, perMonth: Math.ceil(remaining / months) }
}
