import type { Account, AccountType, BusinessProfile, Category, CategoryType, SettingRecord } from '../types/database'
import type { Currency } from '../types/finance'
import { createId } from '../utils/id'
import { db } from './db'

// ============================================================
// Default data created the first time the app runs on a device.
// The lists follow the project specification (Modules 2, 3 and 4).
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
  // ----- Income (7) -----
  { type: 'income', nameEn: 'Salary', nameKm: 'ប្រាក់ខែ', icon: 'Briefcase', color: '#16a34a' },
  { type: 'income', nameEn: 'Bonus', nameKm: 'ប្រាក់រង្វាន់', icon: 'Award', color: '#2563eb' },
  { type: 'income', nameEn: 'Freelance', nameKm: 'ការងារឯករាជ្យ', icon: 'Laptop', color: '#0891b2' },
  { type: 'income', nameEn: 'Business Income', nameKm: 'ចំណូលអាជីវកម្ម', icon: 'Store', color: '#0d9488' },
  {
    type: 'income',
    nameEn: 'Investment Income',
    nameKm: 'ចំណូលពីការវិនិយោគ',
    icon: 'TrendingUp',
    color: '#7c3aed',
  },
  { type: 'income', nameEn: 'Gift', nameKm: 'អំណោយ', icon: 'Gift', color: '#db2777' },
  {
    type: 'income',
    nameEn: 'Other Income',
    nameKm: 'ចំណូលផ្សេងៗ',
    icon: 'CircleDollarSign',
    color: '#64748b',
  },
  // ----- Expense (13) -----
  { type: 'expense', nameEn: 'Food & Drink', nameKm: 'អាហារ និងភេសជ្ជៈ', icon: 'Utensils', color: '#f97316' },
  { type: 'expense', nameEn: 'Transportation', nameKm: 'ការធ្វើដំណើរប្រចាំថ្ងៃ', icon: 'Bus', color: '#0ea5e9' },
  { type: 'expense', nameEn: 'Shopping', nameKm: 'ទិញទំនិញ', icon: 'ShoppingBag', color: '#ec4899' },
  { type: 'expense', nameEn: 'Housing', nameKm: 'លំនៅដ្ឋាន', icon: 'House', color: '#8b5cf6' },
  {
    type: 'expense',
    nameEn: 'Electricity & Water',
    nameKm: 'ភ្លើង និងទឹក',
    icon: 'Zap',
    color: '#eab308',
  },
  {
    type: 'expense',
    nameEn: 'Internet & Phone',
    nameKm: 'អ៊ីនធឺណិត និងទូរសព្ទ',
    icon: 'Wifi',
    color: '#06b6d4',
  },
  { type: 'expense', nameEn: 'Healthcare', nameKm: 'សុខភាព', icon: 'HeartPulse', color: '#ef4444' },
  { type: 'expense', nameEn: 'Education', nameKm: 'ការសិក្សា', icon: 'GraduationCap', color: '#4f46e5' },
  { type: 'expense', nameEn: 'Family', nameKm: 'គ្រួសារ', icon: 'Users', color: '#14b8a6' },
  { type: 'expense', nameEn: 'Entertainment', nameKm: 'កម្សាន្ត', icon: 'Clapperboard', color: '#a855f7' },
  { type: 'expense', nameEn: 'Travel', nameKm: 'ទេសចរណ៍', icon: 'Plane', color: '#0284c7' },
  { type: 'expense', nameEn: 'Insurance', nameKm: 'ធានារ៉ាប់រង', icon: 'ShieldCheck', color: '#475569' },
  {
    type: 'expense',
    nameEn: 'Other Expense',
    nameKm: 'ចំណាយផ្សេងៗ',
    icon: 'CircleEllipsis',
    color: '#64748b',
  },
]

type DefaultAccount = {
  name: string
  type: AccountType
  currency: Currency
}

// Each account has exactly one currency. The spec does not give a currency for
// ACLEDA Bank, Other Bank and E-Wallet, so they start as USD. You can change
// or archive any account on the Accounts page (Phase 5).
export const DEFAULT_ACCOUNTS: DefaultAccount[] = [
  { name: 'Cash USD', type: 'cash', currency: 'USD' },
  { name: 'Cash KHR', type: 'cash', currency: 'KHR' },
  { name: 'ABA Bank USD', type: 'bank', currency: 'USD' },
  { name: 'ABA Bank KHR', type: 'bank', currency: 'KHR' },
  { name: 'ACLEDA Bank', type: 'bank', currency: 'USD' },
  { name: 'Other Bank', type: 'bank', currency: 'USD' },
  { name: 'E-Wallet', type: 'ewallet', currency: 'USD' },
]

// App settings and their starting values.
export type AppSettings = {
  // Your business details for invoices. null = not filled in yet.
  businessProfile: BusinessProfile | null
  defaultCurrency: Currency
  // Riel per 1 US dollar, used only when YOU type it for a USD <-> KHR transfer.
  // null = not set. The app never converts money by itself.
  exchangeRateKhrPerUsd: number | null
  // PIN lock (Phase 8.3). Only a salted PBKDF2 hash is stored, never the PIN itself.
  // null = no PIN.
  pinLock: PinLockRecord | null
  // Lock the app after this many minutes without use. 0 = never.
  autoLockMinutes: number
  // Show a reminder when the last backup is older than this many days. 0 = off.
  backupReminderDays: number
  // Show the Sales menu (quotations, invoices …). Turn off if you do not run a business.
  showSalesMenu: boolean
}

export type PinLockRecord = {
  salt: string // base64
  hash: string // base64
  iterations: number
}

export const DEFAULT_SETTINGS: AppSettings = {
  businessProfile: null,
  defaultCurrency: 'USD',
  exchangeRateKhrPerUsd: null,
  pinLock: null,
  autoLockMinutes: 5,
  backupReminderDays: 7,
  showSalesMenu: true,
}

const SEEDED_KEY = 'defaultsSeededAt'

export async function ensureDefaults(): Promise<void> {
  // One transaction: either everything is added, or nothing is.
  await db.transaction(
    'rw',
    [db.accounts, db.categories, db.settings, db.app_metadata],
    async () => {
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

      const accounts: Account[] = DEFAULT_ACCOUNTS.map((account, index) => ({
        id: createId(),
        ...account,
        openingBalanceMinor: 0, // you set the real opening balance later
        description: '',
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
      await db.accounts.bulkAdd(accounts)
      // bulkPut keeps the code safe if a setting already exists.
      await db.settings.bulkPut(settings)
      await db.app_metadata.put({ key: SEEDED_KEY, value: now })
    },
  )
}
