import { db } from '../database/db'
import type { Category, CategoryType, RecordStatus } from '../types/database'
import { createId } from '../utils/id'
import { FinanceError } from './errors'

export type CategoryInput = {
  type: CategoryType // 'income' | 'expense'
  nameEn: string
  nameKm: string
  icon: string // a Lucide icon name, e.g. 'Utensils'
  color: string // e.g. '#f97316'
}

function cleanInput(input: CategoryInput): CategoryInput {
  const nameEn = input.nameEn.trim()
  const nameKm = input.nameKm.trim()
  // At least one name is needed. The missing one is copied from the other.
  if (!nameEn && !nameKm) throw new FinanceError('INVALID_NAME')
  return { ...input, nameEn: nameEn || nameKm, nameKm: nameKm || nameEn }
}

export async function categoryHasTransactions(id: string): Promise<boolean> {
  return (await db.transactions.where('categoryId').equals(id).count()) > 0
}

export async function createCategory(input: CategoryInput): Promise<string> {
  const clean = cleanInput(input)
  const now = new Date().toISOString()
  const last = await db.categories.orderBy('sortOrder').last()
  const category: Category = {
    id: createId(),
    ...clean,
    isDefault: false,
    status: 'active',
    sortOrder: (last?.sortOrder ?? 0) + 1,
    createdAt: now,
    updatedAt: now,
  }
  await db.categories.add(category)
  return category.id
}

export async function updateCategory(id: string, input: CategoryInput): Promise<void> {
  const clean = cleanInput(input)
  await db.transaction('rw', db.categories, db.transactions, async () => {
    const existing = await db.categories.get(id)
    if (!existing) throw new FinanceError('CATEGORY_NOT_FOUND')
    // Income <-> expense cannot change once transactions use the category.
    if (existing.type !== clean.type && (await categoryHasTransactions(id))) {
      throw new FinanceError('CATEGORY_TYPE_MISMATCH')
    }
    await db.categories.update(id, { ...clean, updatedAt: new Date().toISOString() })
  })
}

export async function setCategoryStatus(id: string, status: RecordStatus): Promise<void> {
  const count = await db.categories.update(id, { status, updatedAt: new Date().toISOString() })
  if (count === 0) throw new FinanceError('CATEGORY_NOT_FOUND')
}

// Only unused categories can be deleted. Used ones should be archived instead.
export async function deleteCategory(id: string): Promise<void> {
  await db.transaction('rw', db.categories, db.transactions, db.budgets, async () => {
    if (await categoryHasTransactions(id)) throw new FinanceError('CATEGORY_IN_USE')
    if ((await db.budgets.where('categoryId').equals(id).count()) > 0) {
      throw new FinanceError('CATEGORY_IN_USE')
    }
    await db.categories.delete(id)
  })
}
