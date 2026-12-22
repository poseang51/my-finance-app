import type { Account, Invoice, ISODate, Transaction } from '../types/database'
import type { Currency } from '../types/finance'
import { toISODate } from '../utils/date'
import { calculateBalances } from './balanceService'
import { invoiceProfit, invoiceTotals, lineTotal } from './invoiceService'

// ============================================================
// One day of the business, in ONE currency (USD and KHR are never added together).
// Pure calculation, so it is easy to test.
// ============================================================

export type DayAccountRow = {
  account: Account
  moneyIn: number // income on that day
  moneyOut: number // expenses on that day
  closing: number // balance at the end of that day (opening + everything up to that day)
}

export type DaySoldItem = { name: string; quantity: number; amount: number; cost: number | null } // null = cost not known

export type DayTotals = {
  income: number
  expense: number
  net: number
  sales: number
  salesCount: number
  profit: number // from the sold lines whose cost is known
  missingCost: number // sold lines without a cost price
}

export type DailyReport = DayTotals & {
  accounts: DayAccountRow[]
  items: DaySoldItem[]
  transactions: Transaction[] // income and expenses of the day, newest first
  previous: DayTotals // the day before, to compare
}

export function previousDay(date: ISODate): ISODate {
  const day = new Date(`${date}T12:00:00`)
  day.setDate(day.getDate() - 1)
  return toISODate(day)
}

export function nextDay(date: ISODate): ISODate {
  const day = new Date(`${date}T12:00:00`)
  day.setDate(day.getDate() + 1)
  return toISODate(day)
}

function totalsFor(date: ISODate, currency: Currency, transactions: Transaction[], invoices: Invoice[]): DayTotals {
  let income = 0
  let expense = 0
  for (const item of transactions) {
    if (item.transactionDate !== date || item.currency !== currency) continue
    if (item.type === 'income') income += item.amountMinor
    else if (item.type === 'expense') expense += item.amountMinor
  }
  const sold = invoices.filter((invoice) => invoice.status === 'paid' && invoice.paidAt === date && invoice.currency === currency)
  const profits = sold.map((invoice) => invoiceProfit(invoice))
  return {
    income,
    expense,
    net: income - expense,
    sales: sold.reduce((sum, invoice) => sum + invoiceTotals(invoice).total, 0),
    salesCount: sold.length,
    profit: profits.reduce((sum, item) => sum + item.profit, 0),
    missingCost: profits.reduce((sum, item) => sum + item.missingCost, 0),
  }
}

export function buildDailyReport(
  date: ISODate,
  currency: Currency,
  accounts: Account[],
  transactions: Transaction[],
  invoices: Invoice[],
): DailyReport {
  const own = accounts.filter((account) => account.currency === currency && account.status === 'active')
  const closing = calculateBalances(
    own,
    transactions.filter((item) => item.transactionDate <= date),
  )
  const rows: DayAccountRow[] = own.flatMap((account) => {
    let moneyIn = 0
    let moneyOut = 0
    for (const item of transactions) {
      if (item.transactionDate !== date || item.accountId !== account.id) continue
      if (item.type === 'income') moneyIn += item.amountMinor
      else if (item.type === 'expense') moneyOut += item.amountMinor
    }
    const end = closing.get(account.id) ?? 0
    // Accounts with nothing in them and nothing on this day are left out.
    return moneyIn || moneyOut || end ? [{ account, moneyIn, moneyOut, closing: end }] : []
  })

  // Items sold: lines of the invoices paid that day, the same name added together.
  const merged = new Map<string, DaySoldItem>()
  for (const invoice of invoices) {
    if (invoice.status !== 'paid' || invoice.paidAt !== date || invoice.currency !== currency) continue
    for (const line of invoice.items) {
      const key = line.description.trim().toLowerCase()
      const found = merged.get(key) ?? { name: line.description.trim(), quantity: 0, amount: 0, cost: 0 }
      found.quantity += line.quantity
      found.amount += lineTotal(line)
      found.cost =
        found.cost === null || line.unitCostMinor === undefined
          ? null
          : found.cost + Math.round(line.quantity * line.unitCostMinor)
      merged.set(key, found)
    }
  }

  return {
    ...totalsFor(date, currency, transactions, invoices),
    accounts: rows,
    items: [...merged.values()].sort((a, b) => b.amount - a.amount),
    transactions: transactions
      .filter((item) => item.transactionDate === date && item.currency === currency && item.type !== 'transfer')
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    previous: totalsFor(previousDay(date), currency, transactions, invoices),
  }
}
