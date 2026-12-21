import { db } from '../database/db'
import { DEFAULT_SETTINGS, type AppSettings } from '../database/seed'

// Read one setting (or its default if it was never saved).
export async function getSetting<K extends keyof AppSettings>(key: K): Promise<AppSettings[K]> {
  const record = await db.settings.get(key)
  return record ? (record.value as AppSettings[K]) : DEFAULT_SETTINGS[key]
}

// Save one setting.
export async function setSetting<K extends keyof AppSettings>(key: K, value: AppSettings[K]): Promise<void> {
  await db.settings.put({ key, value, updatedAt: new Date().toISOString() })
}
