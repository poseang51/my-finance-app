import type { Transaction } from '../types/database'

// Where to edit a transaction. Transfers have their own form.
export function editTransactionPath(transaction: Transaction): string {
  return transaction.type === 'transfer'
    ? `/transfer/${transaction.id}/edit`
    : `/transactions/${transaction.id}/edit`
}
