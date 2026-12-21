import type { Account, Transaction } from '../types/database'
import type { Currency } from '../types/finance'
import { isInRange, type DateRange } from '../utils/date'

// ============================================================
// Pure calculations (no database access), so they are easy to test.
// Account balances are never stored: they are always calculated here.
//
// balance = opening balance
//         + income
//         - expenses
//         - transfers out (amountMinor)
//         + transfers in  (destinationAmountMinor)
// ============================================================

export function calculateBalances(
  accounts: Account[],
  transactions: Transaction[],
): Map<string, number> {
  const balances = new Map<string, number>()
  for (const account of accounts) {
    balances.set(account.id, account.openingBalanceMinor)
  }

  const add = (accountId: string, amount: number) => {
    const current = balances.get(accountId)
    if (current !== undefined) balances.set(accountId, current + amount)
  }

  for (const t of transactions) {
    if (t.type === 'income') {
      add(t.accountId, t.amountMinor)
    } else if (t.type === 'expense') {
      add(t.accountId, -t.amountMinor)
    } else {
      add(t.accountId, -t.amountMinor)
      if (t.destinationAccountId && t.destinationAmountMinor !== null) {
        add(t.destinationAccountId, t.destinationAmountMinor)
      }
    }
  }
  return balances
}

// Total balance of all accounts in ONE currency (USD and KHR are never added together).
export function totalBalance(
  accounts: Account[],
  balances: Map<string, number>,
  currency: Currency,
): number {
  return accounts
    .filter((account) => account.currency === currency)
    .reduce((sum, account) => sum + (balances.get(account.id) ?? 0), 0)
}

export type IncomeExpenseTotals = {
  income: number
  expense: number
}

// Income and expenses in one currency for a date range. Transfers are not counted.
export function sumIncomeExpense(
  transactions: Transaction[],
  currency: Currency,
  range: DateRange,
): IncomeExpenseTotals {
  const totals: IncomeExpenseTotals = { income: 0, expense: 0 }
  for (const t of transactions) {
    if (t.currency !== currency || !isInRange(t.transactionDate, range)) continue
    if (t.type === 'income') totals.income += t.amountMinor
    if (t.type === 'expense') totals.expense += t.amountMinor
  }
  return totals
}

// Income and expenses for each of the 12 months of a year, in one currency.
export function monthlyIncomeExpense(
  transactions: Transaction[],
  currency: Currency,
  year: number,
): IncomeExpenseTotals[] {
  const months: IncomeExpenseTotals[] = Array.from({ length: 12 }, () => ({ income: 0, expense: 0 }))
  const prefix = `${year}-`
  for (const t of transactions) {
    if (t.currency !== currency || !t.transactionDate.startsWith(prefix)) continue
    const monthIndex = Number(t.transactionDate.slice(5, 7)) - 1
    if (t.type === 'income') months[monthIndex].income += t.amountMinor
    if (t.type === 'expense') months[monthIndex].expense += t.amountMinor
  }
  return months
}

export type CategoryTotal = {
  categoryId: string
  amount: number
}

// Expenses grouped by category, biggest first.
export function expensesByCategory(
  transactions: Transaction[],
  currency: Currency,
  range: DateRange,
): CategoryTotal[] {
  const totals = new Map<string, number>()
  for (const t of transactions) {
    if (t.type !== 'expense' || t.currency !== currency || !t.categoryId) continue
    if (!isInRange(t.transactionDate, range)) continue
    totals.set(t.categoryId, (totals.get(t.categoryId) ?? 0) + t.amountMinor)
  }
  return [...totals.entries()]
    .map(([categoryId, amount]) => ({ categoryId, amount }))
    .sort((a, b) => b.amount - a.amount)
}
