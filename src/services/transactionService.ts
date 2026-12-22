import { db } from '../database/db'
import type { Account, CategoryType, ISODate, Transaction } from '../types/database'
import { createId } from '../utils/id'
import { convertWithRate } from '../utils/money'
import { assertISODate, assertPositiveAmount, FinanceError } from './errors'

// ============================================================
// Income, expense and transfer records.
// Rules:
// - The currency always comes from the account (you cannot mix currencies).
// - A transfer is ONE record: money leaves accountId and arrives in destinationAccountId.
//   It is never counted as income or expense.
// - A USD <-> KHR transfer needs an exchange rate typed by the user, and both
//   amounts are saved.
// ============================================================

export type IncomeExpenseInput = {
  type: CategoryType // 'income' | 'expense'
  accountId: string
  categoryId: string
  amountMinor: number
  transactionDate: ISODate
  note: string
}

export type TransferInput = {
  fromAccountId: string
  toAccountId: string
  amountMinor: number // amount that leaves the source account (its currency)
  exchangeRate: number | null // riel per 1 dollar; required only when currencies differ
  transactionDate: ISODate
  note: string
}

async function getActiveAccount(id: string): Promise<Account> {
  const account = await db.accounts.get(id)
  if (!account) throw new FinanceError('ACCOUNT_NOT_FOUND')
  if (account.status !== 'active') throw new FinanceError('ACCOUNT_ARCHIVED')
  return account
}

// Builds a checked income/expense record (without id and timestamps).
async function buildIncomeExpense(input: IncomeExpenseInput) {
  assertPositiveAmount(input.amountMinor)
  assertISODate(input.transactionDate)

  const account = await getActiveAccount(input.accountId)
  const category = await db.categories.get(input.categoryId)
  if (!category) throw new FinanceError('CATEGORY_NOT_FOUND')
  if (category.type !== input.type) throw new FinanceError('CATEGORY_TYPE_MISMATCH')

  return {
    type: input.type,
    accountId: account.id,
    categoryId: category.id,
    amountMinor: input.amountMinor,
    currency: account.currency,
    transactionDate: input.transactionDate,
    note: input.note.trim(),
    destinationAccountId: null,
    destinationAmountMinor: null,
    destinationCurrency: null,
    exchangeRate: null,
  } satisfies Partial<Transaction>
}

// Builds a checked transfer record (without id and timestamps).
async function buildTransfer(input: TransferInput) {
  assertPositiveAmount(input.amountMinor)
  assertISODate(input.transactionDate)
  if (input.fromAccountId === input.toAccountId) throw new FinanceError('SAME_ACCOUNT_TRANSFER')

  const from = await getActiveAccount(input.fromAccountId)
  const to = await getActiveAccount(input.toAccountId)

  let exchangeRate: number | null = null
  let destinationAmountMinor = input.amountMinor

  if (from.currency !== to.currency) {
    const rate = input.exchangeRate
    if (rate === null || !Number.isFinite(rate) || rate <= 0) {
      throw new FinanceError('INVALID_EXCHANGE_RATE', 'A USD <-> KHR transfer needs an exchange rate')
    }
    exchangeRate = rate
    destinationAmountMinor = convertWithRate(input.amountMinor, from.currency, to.currency, rate)
    assertPositiveAmount(destinationAmountMinor)
  }

  return {
    type: 'transfer' as const,
    accountId: from.id,
    categoryId: null,
    amountMinor: input.amountMinor,
    currency: from.currency,
    transactionDate: input.transactionDate,
    note: input.note.trim(),
    destinationAccountId: to.id,
    destinationAmountMinor,
    destinationCurrency: to.currency,
    exchangeRate,
  } satisfies Partial<Transaction>
}

const TABLES = [db.accounts, db.categories, db.transactions]

export async function createIncomeOrExpense(input: IncomeExpenseInput): Promise<Transaction> {
  return db.transaction('rw', TABLES, async () => {
    const now = new Date().toISOString()
    const record: Transaction = {
      id: createId(),
      ...(await buildIncomeExpense(input)),
      transferGroupId: null,
      createdAt: now,
      updatedAt: now,
    }
    await db.transactions.add(record)
    return record
  })
}

export async function createTransfer(input: TransferInput): Promise<Transaction> {
  return db.transaction('rw', TABLES, async () => {
    const now = new Date().toISOString()
    const id = createId()
    const record: Transaction = {
      id,
      ...(await buildTransfer(input)),
      transferGroupId: id,
      createdAt: now,
      updatedAt: now,
    }
    await db.transactions.add(record)
    return record
  })
}

async function getTransaction(id: string): Promise<Transaction> {
  const existing = await db.transactions.get(id)
  if (!existing) throw new FinanceError('TRANSACTION_NOT_FOUND')
  return existing
}

export async function updateIncomeOrExpense(id: string, input: IncomeExpenseInput): Promise<Transaction> {
  return db.transaction('rw', TABLES, async () => {
    const existing = await getTransaction(id)
    const updated: Transaction = {
      ...existing,
      ...(await buildIncomeExpense(input)),
      transferGroupId: null,
      updatedAt: new Date().toISOString(),
    }
    await db.transactions.put(updated)
    return updated
  })
}

export async function updateTransfer(id: string, input: TransferInput): Promise<Transaction> {
  return db.transaction('rw', TABLES, async () => {
    const existing = await getTransaction(id)
    const updated: Transaction = {
      ...existing,
      ...(await buildTransfer(input)),
      transferGroupId: existing.transferGroupId ?? existing.id,
      updatedAt: new Date().toISOString(),
    }
    await db.transactions.put(updated)
    return updated
  })
}

export async function deleteTransaction(id: string): Promise<void> {
  await db.transaction('rw', db.transactions, db.invoices, async () => {
    await getTransaction(id)
    await db.transactions.delete(id)
    // If this was the income of a paid invoice, that invoice is no longer paid.
    await db.invoices
      .filter((invoice) => invoice.paidTransactionId === id)
      .modify({ status: 'sent', paidAt: null, paidTransactionId: null, updatedAt: new Date().toISOString() })
  })
}

// Newest first (by date, then by the time it was created).
export async function listTransactions(): Promise<Transaction[]> {
  const all = await db.transactions.toArray()
  return sortNewestFirst(all)
}

export function sortNewestFirst(transactions: Transaction[]): Transaction[] {
  return [...transactions].sort(
    (a, b) =>
      b.transactionDate.localeCompare(a.transactionDate) || b.createdAt.localeCompare(a.createdAt),
  )
}
