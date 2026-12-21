import { useLiveQuery } from 'dexie-react-hooks'
import { useParams } from 'react-router'
import { db } from '../../database/db'
import { NotFoundPage } from '../NotFoundPage'
import { TransactionFormPage } from './TransactionFormPage'

// /transactions/:id/edit  ->  loads the transaction, then shows the same form in edit mode.
export function EditTransactionPage() {
  const { id = '' } = useParams()
  // null = not found (undefined = still loading)
  const transaction = useLiveQuery(async () => (await db.transactions.get(id)) ?? null, [id])

  if (transaction === undefined) return null
  if (transaction === null || transaction.type === 'transfer') return <NotFoundPage />

  return <TransactionFormPage key={transaction.id} type={transaction.type} transaction={transaction} />
}
