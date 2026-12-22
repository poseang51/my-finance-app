import { db } from '../database/db'
import type { BusinessProfile, Customer, Invoice, InvoiceItem, InvoiceStatus, ISODate } from '../types/database'
import type { Currency } from '../types/finance'
import { createId } from '../utils/id'
import { assertISODate, assertWholeNumber, FinanceError } from './errors'
import { getSetting, setSetting } from './settingsService'

// ============================================================
// Invoices you send to your customers.
// An invoice does NOT change your balances by itself. Only when you mark it
// "paid" (next step) does the app record the money as income.
// ============================================================

// ---------- business profile ----------

export const EMPTY_PROFILE: BusinessProfile = {
  name: '',
  phone: '',
  email: '',
  address: '',
  paymentInfo: '',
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
    invoicePrefix: profile.invoicePrefix.trim() || 'INV-',
  })
}

// Make a logo small (max 256 px) so it does not make backups and sync big.
export async function resizeLogo(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 256 / Math.max(bitmap.width, bitmap.height))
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
