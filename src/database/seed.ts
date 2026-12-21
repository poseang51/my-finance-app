import type { Category, CategoryType, SettingRecord } from '../types/database'
import type { Currency } from '../types/finance'
import { createId } from '../utils/id'
import { db } from './db'

// ============================================================
// Default data created the first time the app runs on a device.
// ensureDefaults() is safe to call on every start: it only adds data once,
// and it records that in app_metadata ("defaultsSeededAt").
// ============================================================

type DefaultCategory = {
  type: CategoryType
  nameEn: string
  nameKm: string
  icon: string // Lucide icon name
  color: string
}

export const DEFAULT_CATEGORIES: DefaultCategory[] = [
  // ----- Income -----
  { type: 'income', nameEn: 'Salary', nameKm: 'ប្រាក់ខែ', icon: 'Briefcase', color: '#16a34a' },
  { type: 'income', nameEn: 'Business', nameKm: 'អាជីវកម្ម', icon: 'Store', color: '#0d9488' },
  { type: 'income', nameEn: 'Bonus', nameKm: 'ប្រាក់រង្វាន់', icon: 'Award', color: '#2563eb' },
  { type: 'income', nameEn: 'Gift', nameKm: 'អំណោយ', icon: 'Gift', color: '#db2777' },
  { type: 'income', nameEn: 'Interest', nameKm: 'ការប្រាក់', icon: 'Percent', color: '#7c3aed' },
  {
    type: 'income',
    nameEn: 'Other Income',
    nameKm: 'ចំណូលផ្សេងៗ',
    icon: 'CircleDollarSign',
    color: '#64748b',
  },
  // ----- Expense -----
  { type: 'expense', nameEn: 'Food & Drinks', nameKm: 'អាហារ និងភេសជ្ជៈ', icon: 'Utensils', color: '#f97316' },
  { type: 'expense', nameEn: 'Coffee', nameKm: 'កាហ្វេ', icon: 'Coffee', color: '#a16207' },
  { type: 'expense', nameEn: 'Transport', nameKm: 'ការធ្វើដំណើរ', icon: 'Bus', color: '#0ea5e9' },
  { type: 'expense', nameEn: 'Fuel', nameKm: 'សាំង', icon: 'Fuel', color: '#dc2626' },
  { type: 'expense', nameEn: 'Housing & Rent', nameKm: 'ផ្ទះ និងថ្លៃជួល', icon: 'House', color: '#8b5cf6' },
  { type: 'expense', nameEn: 'Utilities', nameKm: 'ទឹក ភ្លើង', icon: 'Zap', color: '#eab308' },
  { type: 'expense', nameEn: 'Phone & Internet', nameKm: 'ទូរសព្ទ និងអ៊ីនធឺណិត', icon: 'Wifi', color: '#06b6d4' },
  { type: 'expense', nameEn: 'Shopping', nameKm: 'ទិញទំនិញ', icon: 'ShoppingBag', color: '#ec4899' },
  { type: 'expense', nameEn: 'Health', nameKm: 'សុខភាព', icon: 'HeartPulse', color: '#ef4444' },
  { type: 'expense', nameEn: 'Education', nameKm: 'ការសិក្សា', icon: 'GraduationCap', color: '#4f46e5' },
  { type: 'expense', nameEn: 'Entertainment', nameKm: 'កម្សាន្ត', icon: 'Clapperboard', color: '#a855f7' },
  { type: 'expense', nameEn: 'Family', nameKm: 'គ្រួសារ', icon: 'Users', color: '#14b8a6' },
  {
    type: 'expense',
    nameEn: 'Other Expense',
    nameKm: 'ចំណាយផ្សេងៗ',
    icon: 'CircleEllipsis',
    color: '#64748b',
  },
]

// App settings and their starting values.
export type AppSettings = {
  defaultCurrency: Currency
  // Riel per 1 US dollar, used only when YOU type it for a USD <-> KHR transfer.
  // null = not set. The app never converts money by itself.
  exchangeRateKhrPerUsd: number | null
}

export const DEFAULT_SETTINGS: AppSettings = {
  defaultCurrency: 'USD',
  exchangeRateKhrPerUsd: null,
}

const SEEDED_KEY = 'defaultsSeededAt'

export async function ensureDefaults(): Promise<void> {
  // One transaction: either everything is added, or nothing is.
  await db.transaction('rw', [db.categories, db.settings, db.app_metadata], async () => {
    const alreadySeeded = await db.app_metadata.get(SEEDED_KEY)
    if (alreadySeeded) return

    const now = new Date().toISOString()

    const categories: Category[] = DEFAULT_CATEGORIES.map((category, index) => ({
      id: createId(),
      ...category,
      isDefault: true,
      status: 'active',
      sortOrder: index,
      createdAt: now,
      updatedAt: now,
    }))

    const settings: SettingRecord[] = Object.entries(DEFAULT_SETTINGS).map(([key, value]) => ({
      key,
      value,
      updatedAt: now,
    }))

    await db.categories.bulkAdd(categories)
    // bulkPut keeps the code safe if a setting already exists.
    await db.settings.bulkPut(settings)
    await db.app_metadata.put({ key: SEEDED_KEY, value: now })
  })
}
