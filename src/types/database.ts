import type { Currency } from './finance'

// ============================================================
// Database record types for MyFinanceDB (Dexie / IndexedDB).
//
// Rules:
// - Every id is a random UUID string (safe for backup and restore).
// - Money is an integer in minor units: USD = cents, KHR = whole riel.
// - Dates without time ("2026-12-21") use the local calendar day.
// - Timestamps (createdAt, updatedAt) are ISO strings ("2026-12-21T05:30:00.000Z").
// - Account balances are NOT stored. They are calculated from transactions.
// ============================================================

export type ISODate = string // "YYYY-MM-DD" (local day)
export type ISODateTime = string // full ISO timestamp
export type YearMonth = string // "YYYY-MM"

export type RecordStatus = 'active' | 'archived'

// ---------- accounts ----------

export type AccountType = 'cash' | 'bank' | 'ewallet' | 'other'

export type Account = {
  id: string
  name: string
  type: AccountType
  currency: Currency // each account has exactly one currency
  openingBalanceMinor: number // balance before the first transaction
  description: string
  status: RecordStatus // archived accounts are hidden but keep their history
  sortOrder: number
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

// ---------- categories ----------

export type CategoryType = 'income' | 'expense'

export type Category = {
  id: string
  type: CategoryType
  nameEn: string
  nameKm: string
  icon: string // Lucide icon name, e.g. "Utensils"
  color: string // hex color, e.g. "#f97316"
  isDefault: boolean // created by the app on first start
  status: RecordStatus
  sortOrder: number
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

// ---------- transactions ----------

export type TransactionType = 'income' | 'expense' | 'transfer'

export type Transaction = {
  id: string
  type: TransactionType
  accountId: string // income/expense: the account; transfer: the SOURCE account
  categoryId: string | null // null for transfers
  amountMinor: number // always positive; the type decides + or -
  currency: Currency // must match the account's currency
  transactionDate: ISODate
  note: string
  // Transfer fields (null for income and expense)
  destinationAccountId: string | null
  destinationAmountMinor: number | null // amount received (can differ if currencies differ)
  destinationCurrency: Currency | null
  exchangeRate: number | null // only for USD <-> KHR transfers, e.g. 4100 riel per dollar
  transferGroupId: string | null
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

// ---------- recurring (repeating monthly income / expense) ----------

// A rule like "Rent, $150, from Cash USD, on day 5 of every month".
// The app never adds money by itself: when a month's date arrives, the Dashboard
// shows it as "due" and you press Add (or Skip).
export type RecurringRule = {
  id: string
  type: CategoryType // 'income' | 'expense'
  accountId: string
  categoryId: string
  amountMinor: number
  currency: Currency // copied from the account
  note: string
  dayOfMonth: number // 1-31 (in short months, the last day is used)
  nextMonth: YearMonth // the next month that is not added or skipped yet, e.g. "2027-01"
  active: boolean // false = paused
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

// ---------- budgets ----------

export type Budget = {
  id: string
  month: YearMonth // e.g. "2026-12"
  categoryId: string | null // null = overall monthly budget
  currency: Currency
  amountMinor: number
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

// ---------- savings ----------

export type SavingsGoal = {
  id: string
  name: string
  currency: Currency
  targetAmountMinor: number
  targetDate: ISODate | null
  icon: string
  color: string
  status: RecordStatus
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

export type SavingsContribution = {
  id: string
  goalId: string
  amountMinor: number // same currency as the goal
  contributionDate: ISODate
  note: string
  createdAt: ISODateTime
}

// ---------- key/value tables ----------

export type SettingRecord = {
  key: string // e.g. "defaultCurrency"
  value: unknown
  updatedAt: ISODateTime
}

export type AppMetadataRecord = {
  key: string // e.g. "createdAt", "lastBackupAt"
  value: string
}

// ---------- sync between devices (schema v3) ----------

// "This record was deleted", so the delete can reach the other devices too.
export type SyncTombstone = {
  key: string // "<table>:<id>", e.g. "transactions:5f1c…"
  table: string
  id: string
  deletedAt: number // milliseconds since 1970 (Date.now())
}

// This device's sync connection (key/value). Never backed up and never synced.
export type SyncStateRecord = {
  key: string
  value: unknown
}
// ---------- invoices (schema v4) ----------

export type Customer = {
  id: string
  name: string
  phone: string
  email: string
  address: string
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

export type InvoiceStatus = 'draft' | 'sent' | 'paid' // "overdue" = sent + due date passed

export type InvoiceItem = {
  id: string
  description: string
  details?: string // optional extra lines under the name (model, specs, warranty …)
  catalogId?: string // the items-library item this line came from (for its photo)
  quantity: number // e.g. 2 or 1.5 (up to 2 decimals)
  unitPriceMinor: number // price of ONE, in minor units of the invoice currency
  unitCostMinor?: number // cost of ONE when it was sold (copied from the items library when paid), for profit
}

export type Invoice = {
  id: string
  number: string // "INV-0001"
  customerId: string | null
  currency: Currency
  issueDate: ISODate
  dueDate: ISODate | null
  items: InvoiceItem[]
  discountMinor: number // taken off the subtotal, before VAT
  taxPercent: number // VAT, e.g. 10 for 10%
  note: string
  status: InvoiceStatus
  paidAt: ISODate | null
  paidTransactionId: string | null // the income transaction made when it was paid
  quick?: boolean // made with Quick sale (sold and paid at once, e.g. at the shop counter)
  stockTaken?: boolean // its items were taken out of stock when it was paid
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

// A price offer you send BEFORE the job. It never changes your balances.
// When the customer accepts, it is turned into an invoice (invoiceId).
export type QuotationStatus = 'draft' | 'sent' | 'accepted' | 'declined'

export type Quotation = {
  id: string
  number: string // e.g. "QUO-0001"
  customerId: string | null
  currency: Currency
  issueDate: ISODate
  validUntil: ISODate | null // the price is valid until this day
  items: InvoiceItem[]
  discountMinor: number
  taxPercent: number
  note: string
  status: QuotationStatus
  invoiceId: string | null // the invoice made from this quotation
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

// A product or service you sell, saved once and picked in invoices.
export type CatalogItem = {
  id: string
  name: string
  description?: string // specs, model, warranty … copied into quotations and invoices
  image?: string // small product photo (JPEG data URL), '' = none
  currency: Currency
  priceMinor: number
  costMinor?: number // what ONE costs you to buy (same currency), for profit
  trackStock?: boolean // count how many are left
  stock?: number // how many are left (selling takes them out)
  lowStockAt?: number // warn when stock is this or less
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

// Your business details, printed on every invoice (saved as the setting "businessProfile").
export type BusinessProfile = {
  name: string
  phone: string
  email: string
  address: string
  paymentInfo: string // bank accounts, e.g. "ABA: 000 123 456 (SOK DARA)"
  paymentTerms: string // e.g. "Cash or KHQR. 50% deposit before installation."
  paymentQr: string | null // ABA / KHQR picture (data URL)
  signature: string | null // seller signature picture (data URL)
  logo: string | null // small image as a data URL
  invoicePrefix: string // "INV-"
  quotationPrefix: string // "QUO-"
  receiptPrefix?: string // "RCP-" (quick sales)
  showItemPhotos?: boolean // print item photos (from the items library) on quotations and invoices
}