import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../database/db'
import type { Account, Category, Transaction } from '../types/database'

export type FinanceData = {
  accounts: Account[]
  categories: Category[]
  transactions: Transaction[]
}

// Reads accounts, categories and transactions from the database.
// useLiveQuery re-runs automatically whenever these tables change, so every
// page that uses this hook updates by itself after you add or edit something.
// Returns undefined while the first read is still loading.
export function useFinanceData(): FinanceData | undefined {
  return useLiveQuery(async () => {
    const [accounts, categories, transactions] = await Promise.all([
      db.accounts.orderBy('sortOrder').toArray(),
      db.categories.orderBy('sortOrder').toArray(),
      db.transactions.toArray(),
    ])
    return { accounts, categories, transactions }
  })
}
