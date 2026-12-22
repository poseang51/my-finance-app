import type { Customer, Invoice } from '../types/database'
import type { Currency } from '../types/finance'
import { displayStatus, invoiceProfit, invoiceTotals, lineTotal } from './invoiceService'

// Sales report: built only from invoices (quotations are offers, not sales).
// One currency at a time: USD and KHR are never added together.

type ISODate = string

export type SalesPeriod = 'thisMonth' | 'lastMonth' | 'thisYear' | 'all'
export const SALES_PERIODS: SalesPeriod[] = ['thisMonth', 'lastMonth', 'thisYear', 'all']

export type DateRange = { from: ISODate | null; to: ISODate | null } // both inclusive, null = open

const pad = (n: number) => String(n).padStart(2, '0')
const lastDay = (year: number, month: number) => new Date(year, month, 0).getDate() // month is 1-12

export function periodRange(period: SalesPeriod, today: ISODate): DateRange {
  const year = Number(today.slice(0, 4))
  const month = Number(today.slice(5, 7))
  if (period === 'thisMonth') return { from: `${year}-${pad(month)}-01`, to: `${year}-${pad(month)}-${lastDay(year, month)}` }
  if (period === 'lastMonth') {
    const y = month === 1 ? year - 1 : year
    const m = month === 1 ? 12 : month - 1
    return { from: `${y}-${pad(m)}-01`, to: `${y}-${pad(m)}-${lastDay(y, m)}` }
  }
  if (period === 'thisYear') return { from: `${year}-01-01`, to: `${year}-12-31` }
  return { from: null, to: null }
}

const inRange = (date: ISODate | null, range: DateRange) =>
  !!date && (!range.from || date >= range.from) && (!range.to || date <= range.to)

export type CustomerIncome = { customerId: string | null; name: string; total: number; count: number }
export type ItemSales = { name: string; quantity: number; amount: number; invoices: number }
export type OwedInvoice = { id: string; number: string; total: number; dueDate: ISODate | null; overdue: boolean }
export type CustomerDebt = {
  customerId: string | null
  name: string
  phone: string
  total: number
  overdueTotal: number
  invoices: OwedInvoice[]
}

export type SalesReport = {
  invoiced: { total: number; count: number } // sent or paid invoices issued in the period
  received: { total: number; count: number } // invoices paid in the period
  profit: { total: number; missingCost: number } // profit of the invoices paid in the period (lines with a cost price)
  owed: { total: number; count: number; overdueTotal: number; overdueCount: number } // unpaid now (any date)
  byCustomer: CustomerIncome[] // money received in the period, biggest first
  topItems: ItemSales[] // sent or paid invoices issued in the period, biggest amount first
  debts: CustomerDebt[] // who owes you now, most overdue first
}

export function buildSalesReport(
  invoices: Invoice[],
  customers: Customer[],
  currency: Currency,
  range: DateRange,
  today: ISODate,
): SalesReport {
  const customerById = new Map(customers.map((customer) => [customer.id, customer]))
  const nameOf = (id: string | null) => (id ? (customerById.get(id)?.name ?? '') : '')

  const report: SalesReport = {
    invoiced: { total: 0, count: 0 },
    received: { total: 0, count: 0 },
    profit: { total: 0, missingCost: 0 },
    owed: { total: 0, count: 0, overdueTotal: 0, overdueCount: 0 },
    byCustomer: [],
    topItems: [],
    debts: [],
  }
  const income = new Map<string, CustomerIncome>()
  const items = new Map<string, ItemSales>()
  const debts = new Map<string, CustomerDebt>()

  for (const invoice of invoices) {
    if (invoice.currency !== currency || invoice.status === 'draft') continue
    const total = invoiceTotals(invoice).total

    if (inRange(invoice.issueDate, range)) {
      report.invoiced.total += total
      report.invoiced.count++
      const seen = new Set<string>()
      for (const item of invoice.items) {
        const name = item.description.trim().replace(/\s+/g, ' ')
        const key = name.toLowerCase()
        const row = items.get(key) ?? { name, quantity: 0, amount: 0, invoices: 0 }
        row.quantity += item.quantity
        row.amount += lineTotal(item)
        if (!seen.has(key)) row.invoices++
        seen.add(key)
        items.set(key, row)
      }
    }

    if (invoice.status === 'paid') {
      if (inRange(invoice.paidAt, range)) {
        report.received.total += total
        report.received.count++
        const profit = invoiceProfit(invoice)
        report.profit.total += profit.profit
        report.profit.missingCost += profit.missingCost
        const key = invoice.customerId ?? ''
        const row = income.get(key) ?? { customerId: invoice.customerId, name: nameOf(invoice.customerId), total: 0, count: 0 }
        row.total += total
        row.count++
        income.set(key, row)
      }
      continue
    }

    // Sent and not paid yet: the customer owes this, whatever the period.
    const overdue = displayStatus(invoice, today) === 'overdue'
    report.owed.total += total
    report.owed.count++
    if (overdue) {
      report.owed.overdueTotal += total
      report.owed.overdueCount++
    }
    const key = invoice.customerId ?? ''
    const customer = invoice.customerId ? customerById.get(invoice.customerId) : undefined
    const debt = debts.get(key) ?? {
      customerId: invoice.customerId,
      name: customer?.name ?? '',
      phone: customer?.phone ?? '',
      total: 0,
      overdueTotal: 0,
      invoices: [],
    }
    debt.total += total
    if (overdue) debt.overdueTotal += total
    debt.invoices.push({ id: invoice.id, number: invoice.number, total, dueDate: invoice.dueDate, overdue })
    debts.set(key, debt)
  }

  report.byCustomer = [...income.values()].sort((a, b) => b.total - a.total)
  report.topItems = [...items.values()].sort((a, b) => b.amount - a.amount || b.quantity - a.quantity)
  report.debts = [...debts.values()]
    .map((debt) => ({
      ...debt,
      invoices: debt.invoices.sort((a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999')),
    }))
    .sort((a, b) => b.overdueTotal - a.overdueTotal || b.total - a.total)
  return report
}
