// Database name and table definitions (indexes) for each schema version.
//
// How to read a Dexie schema string:
//   'id, currency, status'
//    ^ first item = primary key
//        ^ the rest = indexes (fields we can search and sort by quickly)
//   '[accountId+transactionDate]' = compound index (search by both together)
//
// Only list fields you need to search by. Other fields are still saved.
// IMPORTANT: never edit an old version. To change the schema, add a new version.

export const DB_NAME = 'MyFinanceDB'

export const SCHEMA_V1 = {
  accounts: 'id, currency, type, status, sortOrder',
  categories: 'id, type, status, sortOrder',
  transactions:
    'id, type, accountId, categoryId, currency, transactionDate, destinationAccountId, transferGroupId, [accountId+transactionDate], [currency+transactionDate]',
  budgets: 'id, month, categoryId, currency, [month+currency]',
  savings_goals: 'id, currency, status',
  savings_contributions: 'id, goalId, contributionDate',
  settings: 'key',
  app_metadata: 'key',
}

// Version 2 (Dec 2026): new table for repeating (monthly) income and expenses.
export const SCHEMA_V2 = {
  ...SCHEMA_V1,
  recurring: 'id, active',
}

// Version 3 (Dec 2026): sync between devices.
//   sync_deleted = which records were deleted (so the delete reaches the other devices)
//   sync_state   = this device's sync connection (never backed up, never synced)
export const SCHEMA_V3 = {
  ...SCHEMA_V2,
  sync_deleted: 'key',
  sync_state: 'key',
}

// Version 4 (Dec 2026): invoices for your customers.
export const SCHEMA_V4 = {
  ...SCHEMA_V3,
  customers: 'id, name',
  invoices: 'id, number, status, customerId, issueDate',
}

// Version 5 (Dec 2026): items library (products and services you sell).
export const SCHEMA_V5 = {
  ...SCHEMA_V4,
  catalog_items: 'id, name',
}

// Version 6 (Dec 2026): quotations (price offers before an invoice).
export const SCHEMA_V6 = {
  ...SCHEMA_V5,
  quotations: 'id, number, status, customerId, issueDate',
}

export const CURRENT_SCHEMA_VERSION = 6
