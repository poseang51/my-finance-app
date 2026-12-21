import * as accountService from '../services/accountService'
import * as transactionService from '../services/transactionService'
import { db, type MyFinanceDB } from './db'
import { ensureDefaults } from './seed'

// Lets you use `db` and `services` in the browser Console while developing
// (npm run dev only; they do not exist in the built app).
declare global {
  interface Window {
    db?: MyFinanceDB
    services?: {
      accounts: typeof accountService
      transactions: typeof transactionService
    }
  }
}

// Opens the database when the app starts and asks the browser to keep the data.
export async function openDatabase(): Promise<void> {
  await db.open()

  // Add the default categories, accounts and settings (only the first time).
  await ensureDefaults()

  // Without "persistent" storage, a browser that runs low on disk space may delete
  // website data. persist() asks the browser to keep MyFinanceDB. The browser decides;
  // installed apps (Phase 9 PWA) are usually allowed.
  if (navigator.storage?.persist) {
    const alreadyPersisted = await navigator.storage.persisted()
    if (!alreadyPersisted) {
      await navigator.storage.persist()
    }
  }

  if (import.meta.env.DEV) {
    window.db = db
    window.services = { accounts: accountService, transactions: transactionService }
  }
}
