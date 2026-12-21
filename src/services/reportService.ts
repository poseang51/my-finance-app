import type { CategoryType, Transaction, YearMonth } from '../types/database'
import type { Currency } from '../types/finance'
import { isInRange, shiftMonth, type DateRange } from '../utils/date'

// Pure report calculations. Every function works in ONE currency,
// and transfers are never counted as income or expenses.

export type MonthTotals = {
  month: YearMonth
  income: number
  expense: number
}

// Income and expenses for every month between range.start and range.end.
export function monthlyTotalsInRange(
  transactions: Transaction[],
  currency: Currency,
  range: DateRange,
): MonthTotals[] {
  const first = range.start.slice(0, 7)
  const last = range.end.slice(0, 7)
  const rows: MonthTotals[] = []
  for (let month = first; month <= last && rows.length < 120; month = shiftMonth(month, 1)) {
    rows.push({ month, income: 0, expense: 0 })
  }
  const byMonth = new Map(rows.map((row) => [row.month, row]))
  for (const item of transactions) {
    if (item.currency !== currency || !isInRange(item.transactionDate, range)) continue
    const row = byMonth.get(item.transactionDate.slice(0, 7))
    if (!row) continue
    if (item.type === 'income') row.income += item.amountMinor
    if (item.type === 'expense') row.expense += item.amountMinor
  }
  return rows
}

export type CategoryReportRow = {
  categoryId: string
  amount: number
  count: number
}

// Income OR expenses grouped by category, biggest first.
export function totalsByCategory(
  transactions: Transaction[],
  type: CategoryType,
  currency: Currency,
  range: DateRange,
): CategoryReportRow[] {
  const rows = new Map<string, CategoryReportRow>()
  for (const item of transactions) {
    if (item.type !== type || item.currency !== currency || !item.categoryId) continue
    if (!isInRange(item.transactionDate, range)) continue
    const row = rows.get(item.categoryId) ?? { categoryId: item.categoryId, amount: 0, count: 0 }
    row.amount += item.amountMinor
    row.count += 1
    rows.set(item.categoryId, row)
  }
  return [...rows.values()].sort((a, b) => b.amount - a.amount)
}

export type AccountReportRow = {
  accountId: string
  income: number
  expense: number
  transferIn: number
  transferOut: number
}

// Money in and out of each account of this currency during the range.
export function totalsByAccount(
  transactions: Transaction[],
  currency: Currency,
  range: DateRange,
): Map<string, AccountReportRow> {
  const rows = new Map<string, AccountReportRow>()
  const row = (accountId: string) => {
    let found = rows.get(accountId)
    if (!found) {
      found = { accountId, income: 0, expense: 0, transferIn: 0, transferOut: 0 }
      rows.set(accountId, found)
    }
    return found
  }
  for (const item of transactions) {
    if (!isInRange(item.transactionDate, range)) continue
    if (item.type === 'transfer') {
      if (item.currency === currency) row(item.accountId).transferOut += item.amountMinor
      if (item.destinationAccountId && item.destinationCurrency === currency && item.destinationAmountMinor !== null) {
        row(item.destinationAccountId).transferIn += item.destinationAmountMinor
      }
      continue
    }
    if (item.currency !== currency) continue
    if (item.type === 'income') row(item.accountId).income += item.amountMinor
    else row(item.accountId).expense += item.amountMinor
  }
  return rows
}

// Number of days in the range (both ends included).
export function daysInRange(range: DateRange): number {
  const toUtc = (date: string) => {
    const [year, month, day] = date.split('-').map(Number)
    return Date.UTC(year, month - 1, day) // months start at 0 in JavaScript
  }
  return Math.max(1, Math.round((toUtc(range.end) - toUtc(range.start)) / 86_400_000) + 1)
}
