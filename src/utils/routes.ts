import type { Transaction } from '../types/database'

// Where to edit a transaction. Transfers get their own edit form in Step 5.4.
export function editTransactionPath(transaction: Transaction): string | undefined {
  return transaction.type === 'transfer' ? undefined : `/transactions/${transaction.id}/edit`
}
