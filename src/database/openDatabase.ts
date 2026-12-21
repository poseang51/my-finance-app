import { db, type MyFinanceDB } from './db'
import { ensureDefaults } from './seed'

// Lets you type `db` in the browser Console while developing (npm run dev only).
declare global {
  interface Window {
    db?: MyFinanceDB
  }
}

// Opens the database when the app starts and asks the browser to keep the data.
export async function openDatabase(): Promise<void> {
  await db.open()

  // Add the default categories and settings (only the first time).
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
  }
}
