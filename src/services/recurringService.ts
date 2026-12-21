import { db } from '../database/db'
import type { ISODate, RecurringRule, YearMonth } from '../types/database'
import { shiftMonth, toISODate, toYearMonth } from '../utils/date'
import { createId } from '../utils/id'
import { assertISODate, assertPositiveAmount, FinanceError } from './errors'
import { createIncomeOrExpense, type IncomeExpenseInput } from './transactionService'

// ============================================================
// Repeating monthly income and expenses (rent, internet, salary...).
// The app never records money by itself. When the day arrives, the rule is
// "due" and the Dashboard asks you to Add it (creates a normal transaction)
// or Skip it (nothing is recorded for that month).
// ============================================================

// The date of a rule in a given month. Day 31 in February becomes Feb 28/29.
export function dueDate(rule: Pick<RecurringRule, 'dayOfMonth'>, month: YearMonth): ISODate {
  const [year, monthNumber] = month.split('-').map(Number)
  const lastDay = new Date(year, monthNumber, 0).getDate()
  return toISODate(new Date(year, monthNumber - 1, Math.min(rule.dayOfMonth, lastDay)))
}

export type DueItem = { rule: RecurringRule; date: ISODate }

// Active rules whose next date is today or earlier (oldest first).
export function findDue(rules: RecurringRule[], today: Date): DueItem[] {
  const todayText = toISODate(today)
  return rules
    .filter((rule) => rule.active)
    .map((rule) => ({ rule, date: dueDate(rule, rule.nextMonth) }))
    .filter((item) => item.date <= todayText)
    .sort((a, b) => a.date.localeCompare(b.date))
}

// Saves the transaction AND a rule to repeat it every month.
// The first month is the one you just recorded, so the rule starts from the month after.
export async function createWithRepeat(input: IncomeExpenseInput): Promise<void> {
  assertISODate(input.transactionDate)
  await db.transaction('rw', [db.accounts, db.categories, db.transactions, db.recurring], async () => {
    const transaction = await createIncomeOrExpense(input)
    const now = new Date().toISOString()
    const [year, month, day] = input.transactionDate.split('-').map(Number)
    await db.recurring.add({
      id: createId(),
      type: input.type,
      accountId: transaction.accountId,
      categoryId: input.categoryId,
      amountMinor: transaction.amountMinor,
      currency: transaction.currency,
      note: transaction.note,
      dayOfMonth: day,
      nextMonth: shiftMonth(toYearMonth(new Date(year, month - 1, 1)), 1),
      active: true,
      createdAt: now,
      updatedAt: now,
    })
  })
}

async function getRule(id: string): Promise<RecurringRule> {
  const rule = await db.recurring.get(id)
  if (!rule) throw new FinanceError('RECURRING_NOT_FOUND')
  return rule
}

// "Add": record this month's transaction and move the rule to next month.
export async function addDue(id: string): Promise<void> {
  await db.transaction('rw', [db.accounts, db.categories, db.transactions, db.recurring], async () => {
    const rule = await getRule(id)
    await createIncomeOrExpense({
      type: rule.type,
      accountId: rule.accountId,
      categoryId: rule.categoryId,
      amountMinor: rule.amountMinor,
      transactionDate: dueDate(rule, rule.nextMonth),
      note: rule.note,
    })
    await db.recurring.update(id, { nextMonth: shiftMonth(rule.nextMonth, 1), updatedAt: new Date().toISOString() })
  })
}

// "Skip": record nothing for this month and move the rule to next month.
export async function skipDue(id: string): Promise<void> {
  await db.transaction('rw', db.recurring, async () => {
    const rule = await getRule(id)
    await db.recurring.update(id, { nextMonth: shiftMonth(rule.nextMonth, 1), updatedAt: new Date().toISOString() })
  })
}

// Pause or resume. Resuming starts from this month, so old months are not asked again.
export async function setRuleActive(id: string, active: boolean, today: Date): Promise<void> {
  await db.transaction('rw', db.recurring, async () => {
    const rule = await getRule(id)
    const thisMonth = toYearMonth(today)
    const nextMonth = active && rule.nextMonth < thisMonth ? thisMonth : rule.nextMonth
    await db.recurring.update(id, { active, nextMonth, updatedAt: new Date().toISOString() })
  })
}

// Change the amount (e.g. the rent went up). Past transactions are not changed.
export async function setRuleAmount(id: string, amountMinor: number): Promise<void> {
  assertPositiveAmount(amountMinor)
  await db.transaction('rw', db.recurring, async () => {
    await getRule(id)
    await db.recurring.update(id, { amountMinor, updatedAt: new Date().toISOString() })
  })
}

// Delete the rule only. Transactions already recorded are kept.
export async function deleteRule(id: string): Promise<void> {
  await db.recurring.delete(id)
}
