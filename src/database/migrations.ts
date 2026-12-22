import type Dexie from 'dexie'
import { SCHEMA_V1, SCHEMA_V2, SCHEMA_V3, SCHEMA_V4, SCHEMA_V5, SCHEMA_V6 } from './schema'

// All schema versions, oldest first.
//
// When the app starts, Dexie compares the version saved in the browser with the
// newest version here, and runs every missing upgrade in order. Your data is kept.
//
// Example for the future (do NOT add it now):
//   db.version(2)
//     .stores({ ...SCHEMA_V1, accounts: 'id, currency, type, status, sortOrder, bankName' })
//     .upgrade(async (tx) => {
//       await tx.table('accounts').toCollection().modify((account) => {
//         account.bankName = ''
//       })
//     })
export function applyMigrations(db: Dexie): void {
  db.version(1).stores(SCHEMA_V1)
  // v2 only adds a new, empty table. Nothing else changes, so no upgrade code is needed.
  db.version(2).stores(SCHEMA_V2)
  // v3 only adds two new, empty tables for sync.
  db.version(3).stores(SCHEMA_V3)
  // v4 only adds two new, empty tables for invoices.
  db.version(4).stores(SCHEMA_V4)
  // v5 only adds a new, empty table for the items library.
  db.version(5).stores(SCHEMA_V5)
  // v6 only adds a new, empty table for quotations.
  db.version(6).stores(SCHEMA_V6)
}
