import { db } from '../database/db'
import type { Budget, Transaction, YearMonth } from '../types/database'
import type { Currency } from '../types/finance'
import { monthRange, isInRange } from '../utils/date'
import { createId } from '../utils/id'
import { assertPositiveAmount, FinanceError } from './errors'

// One budget = a spending limit for one month, one currency and
// one expense category (or categoryId = null for the whole month).
export type BudgetInput = {
  month: YearMonth
  categoryId: string | null
  currency: Currency
  amountMinor: number
}

function findSame(input: Pick<BudgetInput, 'month' | 'categoryId' | 'currency'>) {
  return db.budgets
    .where('[month+currency]')
    .equals([input.month, input.currency])
    .filter((budget) => budget.categoryId === input.categoryId)
    .first()
}

// Create the budget, or change its amount if it already exists.
export async function setBudget(input: BudgetInput): Promise<string> {
  assertPositiveAmount(input.amountMinor)
  if (!/^\d{4}-\d{2}$/.test(input.month)) throw new FinanceError('INVALID_DATE')

  return db.transaction('rw', db.budgets, db.categories, async () => {
    if (input.categoryId !== null) {
      const category = await db.categories.get(input.categoryId)
      if (!category) throw new FinanceError('CATEGORY_NOT_FOUND')
      if (category.type !== 'expense') throw new FinanceError('CATEGORY_TYPE_MISMATCH')
    }
    const now = new Date().toISOString()
    const existing = await findSame(input)
    if (existing) {
      await db.budgets.update(existing.id, { amountMinor: input.amountMinor, updatedAt: now })
      return existing.id
    }
    const budget: Budget = { id: createId(), ...input, createdAt: now, updatedAt: now }
    await db.budgets.add(budget)
    return budget.id
  })
}

export async function deleteBudget(id: string): Promise<void> {
  await db.budgets.delete(id)
}

// Copy last month's budgets into a month that has none yet (same currency).
// Returns how many budgets were copied.
export async function copyBudgets(from: YearMonth, to: YearMonth, currency: Currency): Promise<number> {
  return db.transaction('rw', db.budgets, async () => {
    const source = await db.budgets.where('[month+currency]').equals([from, currency]).toArray()
    let copied = 0
    for (const budget of source) {
      const exists = await findSame({ month: to, categoryId: budget.categoryId, currency })
      if (exists) continue
      const now = new Date().toISOString()
      await db.budgets.add({ ...budget, id: createId(), month: to, createdAt: now, updatedAt: now })
      copied += 1
    }
    return copied
  })
}

// Pure: expenses of one month and one currency, per category.
// The key null holds the total of all categories.
export function monthlySpending(
  transactions: Transaction[],
  month: YearMonth,
  currency: Currency,
): Map<string | null, number> {
  const range = monthRange(month)
  const spent = new Map<string | null, number>([[null, 0]])
  for (const item of transactions) {
    if (item.type !== 'expense' || item.currency !== currency) continue
    if (!isInRange(item.transactionDate, range)) continue
    spent.set(null, (spent.get(null) ?? 0) + item.amountMinor)
    if (item.categoryId) spent.set(item.categoryId, (spent.get(item.categoryId) ?? 0) + item.amountMinor)
  }
  return spent
}
