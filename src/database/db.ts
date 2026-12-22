import Dexie, { type EntityTable } from 'dexie'
import type {
  Account,
  AppMetadataRecord,
  Budget,
  CatalogItem,
  Category,
  Customer,
  Invoice,
  Quotation,
  RecurringRule,
  SavingsContribution,
  SavingsGoal,
  SettingRecord,
  SyncStateRecord,
  SyncTombstone,
  Transaction,
} from '../types/database'
import { applyMigrations } from './migrations'
import { CURRENT_SCHEMA_VERSION, DB_NAME } from './schema'

// The typed database. Each property is one table (an "object store" in IndexedDB).
export type MyFinanceDB = Dexie & {
  accounts: EntityTable<Account, 'id'>
  categories: EntityTable<Category, 'id'>
  transactions: EntityTable<Transaction, 'id'>
  budgets: EntityTable<Budget, 'id'>
  savings_goals: EntityTable<SavingsGoal, 'id'>
  savings_contributions: EntityTable<SavingsContribution, 'id'>
  settings: EntityTable<SettingRecord, 'key'>
  app_metadata: EntityTable<AppMetadataRecord, 'key'>
  recurring: EntityTable<RecurringRule, 'id'>
  sync_deleted: EntityTable<SyncTombstone, 'key'>
  sync_state: EntityTable<SyncStateRecord, 'key'>
  customers: EntityTable<Customer, 'id'>
  invoices: EntityTable<Invoice, 'id'>
  catalog_items: EntityTable<CatalogItem, 'id'>
  quotations: EntityTable<Quotation, 'id'>
}

// One shared database object for the whole app.
export const db = new Dexie(DB_NAME) as MyFinanceDB

applyMigrations(db)

// "populate" runs only once: the very first time the database is created on this device.
db.on('populate', async (tx) => {
  const now = new Date().toISOString()
  await tx.table('app_metadata').bulkAdd([
    { key: 'createdAt', value: now },
    { key: 'schemaVersion', value: String(CURRENT_SCHEMA_VERSION) },
  ])
})
