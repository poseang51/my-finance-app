import { db } from '../database/db'
import type { Account, AccountType, RecordStatus } from '../types/database'
import type { Currency } from '../types/finance'
import { createId } from '../utils/id'
import { assertWholeNumber, FinanceError } from './errors'

// Everything the user types when creating or editing an account.
export type AccountInput = {
  name: string
  type: AccountType
  currency: Currency
  openingBalanceMinor: number // can be negative (for example a loan or overdraft)
  description: string
}

function cleanInput(input: AccountInput): AccountInput {
  const name = input.name.trim()
  if (name.length === 0) {
    throw new FinanceError('INVALID_NAME', 'Account name is required')
  }
  assertWholeNumber(input.openingBalanceMinor)
  return { ...input, name, description: input.description.trim() }
}

// Does any transaction use this account (as source or destination)?
export async function accountHasTransactions(accountId: string): Promise<boolean> {
  const asSource = await db.transactions.where('accountId').equals(accountId).count()
  if (asSource > 0) return true
  const asDestination = await db.transactions.where('destinationAccountId').equals(accountId).count()
  return asDestination > 0
}

export async function listAccounts(): Promise<Account[]> {
  return db.accounts.orderBy('sortOrder').toArray()
}

export async function getAccount(id: string): Promise<Account> {
  const account = await db.accounts.get(id)
  if (!account) throw new FinanceError('ACCOUNT_NOT_FOUND')
  return account
}

export async function createAccount(input: AccountInput): Promise<Account> {
  const clean = cleanInput(input)
  const now = new Date().toISOString()
  const last = await db.accounts.orderBy('sortOrder').last()

  const account: Account = {
    id: createId(),
    ...clean,
    status: 'active',
    sortOrder: (last?.sortOrder ?? -1) + 1,
    createdAt: now,
    updatedAt: now,
  }
  await db.accounts.add(account)
  return account
}

export async function updateAccount(id: string, input: AccountInput): Promise<Account> {
  const clean = cleanInput(input)

  return db.transaction('rw', [db.accounts, db.transactions], async () => {
    const existing = await getAccount(id)

    // Changing the currency would make old transactions wrong, so it is only
    // allowed while the account has no transactions.
    if (clean.currency !== existing.currency && (await accountHasTransactions(id))) {
      throw new FinanceError('ACCOUNT_HAS_TRANSACTIONS', 'Cannot change the currency of a used account')
    }

    const updated: Account = { ...existing, ...clean, updatedAt: new Date().toISOString() }
    await db.accounts.put(updated)
    return updated
  })
}

// Archive hides an account but keeps its history. Restore makes it active again.
export async function setAccountStatus(id: string, status: RecordStatus): Promise<void> {
  const changed = await db.accounts.update(id, { status, updatedAt: new Date().toISOString() })
  if (changed === 0) throw new FinanceError('ACCOUNT_NOT_FOUND')
}

// Delete is only allowed for an account that was never used. Otherwise, archive it.
export async function deleteAccount(id: string): Promise<void> {
  await db.transaction('rw', [db.accounts, db.transactions], async () => {
    await getAccount(id)
    if (await accountHasTransactions(id)) {
      throw new FinanceError('ACCOUNT_HAS_TRANSACTIONS', 'Archive this account instead of deleting it')
    }
    await db.accounts.delete(id)
  })
}
