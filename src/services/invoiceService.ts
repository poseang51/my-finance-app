import { db } from '../database/db'
import type { BusinessProfile, Customer, Invoice, InvoiceItem, InvoiceStatus, ISODate, CatalogItem, Transaction } from '../types/database'
import type { Currency } from '../types/finance'
import { createId } from '../utils/id'
import { assertISODate, assertWholeNumber, FinanceError } from './errors'
import { getSetting, setSetting } from './settingsService'

// ============================================================
// Invoices you send to your customers.
// An invoice does NOT change your balances by itself. Only when you mark it
// "paid" does the app record the money as income.
// ============================================================

// ---------- business profile ----------

export const EMPTY_PROFILE: BusinessProfile = {
  name: '',
  phone: '',
  email: '',
  address: '',
  paymentInfo: '',
  paymentTerms: '',
  paymentQr: null,
  signature: null,
  logo: null,
  invoicePrefix: 'INV-',
}

export async function getBusinessProfile(): Promise<BusinessProfile> {
  return { ...EMPTY_PROFILE, ...((await getSetting('businessProfile')) ?? {}) }
}

export async function saveBusinessProfile(profile: BusinessProfile): Promise<void> {
  const name = profile.name.trim()
  if (!name) throw new FinanceError('INVALID_NAME')
  await setSetting('businessProfile', {
    ...profile,
    name,
    phone: profile.phone.trim(),
    email: profile.email.trim(),
    address: profile.address.trim(),
    paymentInfo: profile.paymentInfo.trim(),
    paymentTerms: profile.paymentTerms.trim(),
    invoicePrefix: profile.invoicePrefix.trim() || 'INV-',
  })
}

// Make a picture small (logo 256 px, QR code 600 px) so it does not make backups and sync big.
export async function resizeLogo(file: File, maxSize = 256): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return canvas.toDataURL('image/png')
}

// ---------- customers ----------

export type CustomerInput = Pick<Customer, 'name' | 'phone' | 'email' | 'address'>

function cleanCustomer(input: CustomerInput): CustomerInput {
  const name = input.name.trim()
  if (!name) throw new FinanceError('INVALID_NAME')
  return { name, phone: input.phone.trim(), email: input.email.trim(), address: input.address.trim() }
}

export async function createCustomer(input: CustomerInput): Promise<string> {
  const now = new Date().toISOString()
  const customer: Customer = { id: createId(), ...cleanCustomer(input), createdAt: now, updatedAt: now }
  await db.customers.add(customer)
  return customer.id
}

export async function updateCustomer(id: string, input: CustomerInput): Promise<void> {
  const count = await db.customers.update(id, { ...cleanCustomer(input), updatedAt: new Date().toISOString() })
  if (count === 0) throw new FinanceError('CUSTOMER_NOT_FOUND')
}

export async function customerHasInvoices(id: string): Promise<boolean> {
  return (await db.invoices.where('customerId').equals(id).count()) > 0
}

// A customer with invoices cannot be deleted (the invoices need the name).
export async function deleteCustomer(id: string): Promise<void> {
  await db.transaction('rw', db.customers, db.invoices, async () => {
    if (await customerHasInvoices(id)) throw new FinanceError('CUSTOMER_HAS_INVOICES')
    await db.customers.delete(id)
  })
}

// ---------- totals (pure) ----------

// One line: quantity × price, rounded to a whole minor unit.
export function lineTotal(item: Pick<InvoiceItem, 'quantity' | 'unitPriceMinor'>): number {
  return Math.round(item.quantity * item.unitPriceMinor)
}

export type InvoiceTotals = { subtotal: number; discount: number; tax: number; total: number }

export function invoiceTotals(invoice: {
  items: Pick<InvoiceItem, 'quantity' | 'unitPriceMinor'>[]
  discountMinor: number
  taxPercent: number
}): InvoiceTotals {
  const subtotal = invoice.items.reduce((sum, item) => sum + lineTotal(item), 0)
  const discount = Math.min(invoice.discountMinor, subtotal)
  const tax = Math.round(((subtotal - discount) * invoice.taxPercent) / 100)
  return { subtotal, discount, tax, total: subtotal - discount + tax }
}

// "Overdue" is not saved: it is a sent invoice whose due date has passed.
export type InvoiceDisplayStatus = InvoiceStatus | 'overdue'

export function displayStatus(invoice: Pick<Invoice, 'status' | 'dueDate'>, today: ISODate): InvoiceDisplayStatus {
  if (invoice.status === 'sent' && invoice.dueDate && invoice.dueDate < today) return 'overdue'
  return invoice.status
}

// ---------- invoices ----------

export type InvoiceInput = {
  customerId: string | null
  currency: Currency
  issueDate: ISODate
  dueDate: ISODate | null
  items: InvoiceItem[]
  discountMinor: number
  taxPercent: number
  note: string
}

function cleanInvoice(input: InvoiceInput): InvoiceInput {
  assertISODate(input.issueDate)
  if (input.dueDate) {
    assertISODate(input.dueDate)
    if (input.dueDate < input.issueDate) throw new FinanceError('INVALID_DATE')
  }
  const items = input.items
    .map((item) => ({ ...item, description: item.description.trim() }))
    .filter((item) => item.description || item.unitPriceMinor)
  if (items.length === 0) throw new FinanceError('INVOICE_NO_ITEMS')
  for (const item of items) {
    if (!item.description) throw new FinanceError('INVALID_NAME')
    assertWholeNumber(item.unitPriceMinor)
    if (item.unitPriceMinor < 0 || !(item.quantity > 0)) throw new FinanceError('INVALID_AMOUNT')
  }
  assertWholeNumber(input.discountMinor)
  if (input.discountMinor < 0) throw new FinanceError('INVALID_AMOUNT')
  if (!(input.taxPercent >= 0 && input.taxPercent <= 100)) throw new FinanceError('INVALID_AMOUNT')
  const totals = invoiceTotals({ items, discountMinor: input.discountMinor, taxPercent: input.taxPercent })
  if (input.discountMinor > totals.subtotal || totals.total <= 0) throw new FinanceError('INVALID_AMOUNT')
  return { ...input, items, dueDate: input.dueDate || null, note: input.note.trim() }
}

// The next number: the highest existing number with this prefix + 1 ("INV-0001", "INV-0002" …).
export async function nextInvoiceNumber(): Promise<string> {
  const prefix = (await getBusinessProfile()).invoicePrefix
  let highest = 0
  for (const invoice of await db.invoices.toArray()) {
    if (!invoice.number.startsWith(prefix)) continue
    const value = Number(invoice.number.slice(prefix.length))
    if (Number.isSafeInteger(value) && value > highest) highest = value
  }
  return `${prefix}${String(highest + 1).padStart(4, '0')}`
}

export async function createInvoice(input: InvoiceInput): Promise<string> {
  const clean = cleanInvoice(input)
  const now = new Date().toISOString()
  const invoice: Invoice = {
    id: createId(),
    number: await nextInvoiceNumber(),
    ...clean,
    status: 'draft',
    paidAt: null,
    paidTransactionId: null,
    createdAt: now,
    updatedAt: now,
  }
  await db.invoices.add(invoice)
  return invoice.id
}

export async function updateInvoice(id: string, input: InvoiceInput): Promise<void> {
  const clean = cleanInvoice(input)
  await db.transaction('rw', db.invoices, async () => {
    const existing = await db.invoices.get(id)
    if (!existing) throw new FinanceError('INVOICE_NOT_FOUND')
    // A paid invoice already became income: change it only after marking it unpaid.
    if (existing.status === 'paid') throw new FinanceError('INVOICE_PAID')
    await db.invoices.update(id, { ...clean, updatedAt: new Date().toISOString() })
  })
}

export async function setInvoiceSent(id: string, sent: boolean): Promise<void> {
  await db.transaction('rw', db.invoices, async () => {
    const existing = await db.invoices.get(id)
    if (!existing) throw new FinanceError('INVOICE_NOT_FOUND')
    if (existing.status === 'paid') throw new FinanceError('INVOICE_PAID')
    await db.invoices.update(id, { status: sent ? 'sent' : 'draft', updatedAt: new Date().toISOString() })
  })
}

export async function deleteInvoice(id: string): Promise<void> {
  await db.transaction('rw', db.invoices, async () => {
    const existing = await db.invoices.get(id)
    if (existing?.status === 'paid') throw new FinanceError('INVOICE_PAID')
    await db.invoices.delete(id)
  })
}

// ---------- paid -> income ----------

export type MarkPaidInput = { accountId: string; categoryId: string; paidDate: ISODate }

// Mark an invoice paid: one income transaction (the invoice total) is added to
// the chosen account. The account must be in the invoice's currency.
export async function markInvoicePaid(id: string, input: MarkPaidInput): Promise<void> {
  assertISODate(input.paidDate)
  await db.transaction('rw', [db.invoices, db.customers, db.accounts, db.categories, db.transactions], async () => {
    const invoice = await db.invoices.get(id)
    if (!invoice) throw new FinanceError('INVOICE_NOT_FOUND')
    if (invoice.status === 'paid') throw new FinanceError('INVOICE_PAID')
    const account = await db.accounts.get(input.accountId)
    if (!account) throw new FinanceError('ACCOUNT_NOT_FOUND')
    if (account.status !== 'active') throw new FinanceError('ACCOUNT_ARCHIVED')
    if (account.currency !== invoice.currency) throw new FinanceError('INVOICE_ACCOUNT_CURRENCY')
    const category = await db.categories.get(input.categoryId)
    if (!category) throw new FinanceError('CATEGORY_NOT_FOUND')
    if (category.type !== 'income') throw new FinanceError('CATEGORY_TYPE_MISMATCH')

    const customer = invoice.customerId ? await db.customers.get(invoice.customerId) : undefined
    const now = new Date().toISOString()
    const income: Transaction = {
      id: createId(),
      type: 'income',
      accountId: account.id,
      categoryId: category.id,
      amountMinor: invoiceTotals(invoice).total,
      currency: invoice.currency,
      transactionDate: input.paidDate,
      note: customer ? `${invoice.number} · ${customer.name}` : invoice.number,
      destinationAccountId: null,
      destinationAmountMinor: null,
      destinationCurrency: null,
      exchangeRate: null,
      transferGroupId: null,
      createdAt: now,
      updatedAt: now,
    }
    await db.transactions.add(income)
    await db.invoices.update(id, {
      status: 'paid',
      paidAt: input.paidDate,
      paidTransactionId: income.id,
      updatedAt: now,
    })
  })
}

// Undo "paid": the income transaction is deleted and the invoice is "sent" again.
export async function markInvoiceUnpaid(id: string): Promise<void> {
  await db.transaction('rw', db.invoices, db.transactions, async () => {
    const invoice = await db.invoices.get(id)
    if (!invoice) throw new FinanceError('INVOICE_NOT_FOUND')
    if (invoice.status !== 'paid') return
    if (invoice.paidTransactionId) await db.transactions.delete(invoice.paidTransactionId)
    await db.invoices.update(id, {
      status: 'sent',
      paidAt: null,
      paidTransactionId: null,
      updatedAt: new Date().toISOString(),
    })
  })
}

// ---------- items library ----------

export type CatalogItemInput = Pick<CatalogItem, 'name' | 'currency' | 'priceMinor'>

function cleanCatalogItem(input: CatalogItemInput): CatalogItemInput {
  const name = input.name.trim()
  if (!name) throw new FinanceError('INVALID_NAME')
  assertWholeNumber(input.priceMinor)
  if (input.priceMinor < 0) throw new FinanceError('INVALID_AMOUNT')
  return { name, currency: input.currency, priceMinor: input.priceMinor }
}

export async function createCatalogItem(input: CatalogItemInput): Promise<string> {
  const now = new Date().toISOString()
  const item: CatalogItem = { id: createId(), ...cleanCatalogItem(input), createdAt: now, updatedAt: now }
  await db.catalog_items.add(item)
  return item.id
}

export async function updateCatalogItem(id: string, input: CatalogItemInput): Promise<void> {
  await db.catalog_items.update(id, { ...cleanCatalogItem(input), updatedAt: new Date().toISOString() })
}

// Deleting a library item never changes invoices (each invoice keeps its own copy).
export async function deleteCatalogItem(id: string): Promise<void> {
  await db.catalog_items.delete(id)
}
