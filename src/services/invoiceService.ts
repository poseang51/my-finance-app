import { db } from '../database/db'
import type {
  BusinessProfile,
  CatalogItem,
  Customer,
  Invoice,
  InvoiceItem,
  InvoiceStatus,
  ISODate,
  Quotation,
  QuotationStatus,
  Transaction,
} from '../types/database'
import type { Currency } from '../types/finance'
import { createId } from '../utils/id'
import { convertWithRate } from '../utils/money'
import { safeImage } from '../utils/safeImage'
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
  quotationPrefix: 'QUO-',
  receiptPrefix: 'RCP-',
  showItemPhotos: false,
}

export async function getBusinessProfile(): Promise<BusinessProfile> {
  return { ...EMPTY_PROFILE, ...((await getSetting('businessProfile')) ?? {}) }
}

export async function saveBusinessProfile(profile: BusinessProfile): Promise<void> {
  const name = profile.name.trim()
  if (!name) throw new FinanceError('INVALID_NAME')
  await setSetting('businessProfile', {
    ...profile,
    logo: safeImage(profile.logo) ?? null,
    paymentQr: safeImage(profile.paymentQr) ?? null,
    signature: safeImage(profile.signature) ?? null,
    name,
    phone: profile.phone.trim(),
    email: profile.email.trim(),
    address: profile.address.trim(),
    paymentInfo: profile.paymentInfo.trim(),
    paymentTerms: profile.paymentTerms.trim(),
    invoicePrefix: profile.invoicePrefix.trim() || 'INV-',
    quotationPrefix: profile.quotationPrefix.trim() || 'QUO-',
    receiptPrefix: profile.receiptPrefix?.trim() || 'RCP-',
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

// A product photo, made small (JPEG, white background) so backups and sync stay light.
export async function resizePhoto(file: File, maxSize = 320): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const context = canvas.getContext('2d')!
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return canvas.toDataURL('image/jpeg', 0.82)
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
  return (
    (await db.invoices.where('customerId').equals(id).count()) > 0 ||
    (await db.quotations.where('customerId').equals(id).count()) > 0
  )
}

// A customer with invoices or quotations cannot be deleted (they need the name).
export async function deleteCustomer(id: string): Promise<void> {
  await db.transaction('rw', db.customers, db.invoices, db.quotations, async () => {
    if (await customerHasInvoices(id)) throw new FinanceError('CUSTOMER_HAS_INVOICES')
    await db.customers.delete(id)
  })
}

// ---------- totals (pure) ----------

// One line: quantity × price, rounded to a whole minor unit.
export function lineTotal(item: Pick<InvoiceItem, 'quantity' | 'unitPriceMinor'>): number {
  return Math.round(item.quantity * item.unitPriceMinor)
}

// Profit of a paid invoice, counting only the lines whose cost is known.
// The discount is shared over the lines by their amount. VAT is not profit, so it is left out.
export type InvoiceProfit = { profit: number; sales: number; cost: number; missingCost: number }

export function invoiceProfit(invoice: Pick<Invoice, 'items' | 'discountMinor'>): InvoiceProfit {
  const subtotal = invoice.items.reduce((sum, item) => sum + lineTotal(item), 0)
  let sales = 0
  let cost = 0
  let missingCost = 0
  for (const item of invoice.items) {
    if (item.unitCostMinor === undefined) {
      missingCost += 1
      continue
    }
    const amount = lineTotal(item)
    sales += subtotal > 0 ? amount - Math.round((invoice.discountMinor * amount) / subtotal) : amount
    cost += Math.round(item.quantity * item.unitCostMinor)
  }
  return { profit: sales - cost, sales, cost, missingCost }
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
    .map(({ details, ...item }) => {
      const extra = details?.trim()
      return { ...item, description: item.description.trim(), ...(extra ? { details: extra } : {}) }
    })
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
function nextNumber(prefix: string, numbers: string[]): string {
  let highest = 0
  for (const number of numbers) {
    if (!number.startsWith(prefix)) continue
    const value = Number(number.slice(prefix.length))
    if (Number.isSafeInteger(value) && value > highest) highest = value
  }
  return `${prefix}${String(highest + 1).padStart(4, '0')}`
}

export async function nextInvoiceNumber(): Promise<string> {
  const prefix = (await getBusinessProfile()).invoicePrefix
  return nextNumber(prefix, (await db.invoices.toArray()).map((invoice) => invoice.number))
}

export async function nextQuotationNumber(): Promise<string> {
  const prefix = (await getBusinessProfile()).quotationPrefix
  return nextNumber(prefix, (await db.quotations.toArray()).map((quotation) => quotation.number))
}

export async function nextReceiptNumber(): Promise<string> {
  const prefix = (await getBusinessProfile()).receiptPrefix || 'RCP-'
  return nextNumber(prefix, (await db.invoices.toArray()).map((invoice) => invoice.number))
}

export async function createInvoice(input: InvoiceInput, quick = false): Promise<string> {
  const clean = cleanInvoice(input)
  const now = new Date().toISOString()
  const invoice: Invoice = {
    id: createId(),
    number: quick ? await nextReceiptNumber() : await nextInvoiceNumber(),
    ...(quick ? { quick: true } : {}),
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
  await db.transaction('rw', db.invoices, db.quotations, async () => {
    const existing = await db.invoices.get(id)
    if (existing?.status === 'paid') throw new FinanceError('INVOICE_PAID')
    await db.invoices.delete(id)
    // A quotation made into this invoice can be edited (and converted) again.
    await db.quotations
      .filter((quotation) => quotation.invoiceId === id)
      .modify({ invoiceId: null, status: 'sent', updatedAt: new Date().toISOString() })
  })
}

// ---------- paid -> income ----------

export type MarkPaidInput = { accountId: string; categoryId: string; paidDate: ISODate }

// Mark an invoice paid: one income transaction (the invoice total) is added to
// the chosen account. The account must be in the invoice's currency.
export async function markInvoicePaid(id: string, input: MarkPaidInput): Promise<void> {
  assertISODate(input.paidDate)
  const rate = await getSetting('exchangeRateKhrPerUsd')
  await db.transaction('rw', [db.invoices, db.customers, db.accounts, db.categories, db.transactions, db.catalog_items], async () => {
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

    // Lines from the items library: remember what they cost (for profit) and take them out of stock.
    const items: InvoiceItem[] = []
    for (const line of invoice.items) {
      const product = line.catalogId ? await db.catalog_items.get(line.catalogId) : undefined
      let unitCostMinor = line.unitCostMinor
      if (unitCostMinor === undefined && product?.costMinor !== undefined) {
        if (product.currency === invoice.currency) unitCostMinor = product.costMinor
        else if (rate) unitCostMinor = convertWithRate(product.costMinor, product.currency, invoice.currency, rate)
      }
      if (product?.trackStock) {
        await db.catalog_items.update(product.id, {
          stock: roundQuantity((product.stock ?? 0) - line.quantity),
          updatedAt: now,
        })
      }
      items.push(unitCostMinor === undefined ? line : { ...line, unitCostMinor })
    }

    await db.invoices.update(id, {
      items,
      status: 'paid',
      paidAt: input.paidDate,
      paidTransactionId: income.id,
      stockTaken: true,
      updatedAt: now,
    })
  })
}

// ---------- quick sale ----------

export type QuickSaleInput = {
  customerId: string | null // null = walk-in customer
  currency: Currency
  items: InvoiceItem[]
  discountMinor: number
  accountId: string // where the money goes (Cash, ABA …)
  categoryId: string // income category, e.g. Business Income
  date: ISODate
}

// Quick sale: one paid invoice (the receipt) + one income transaction, in one step.
// It shows up in Invoices, the Sales report and the account balance like any paid invoice.
export async function createQuickSale(input: QuickSaleInput): Promise<string> {
  const id = await createInvoice({
    customerId: input.customerId,
    currency: input.currency,
    issueDate: input.date,
    dueDate: null,
    items: input.items,
    discountMinor: input.discountMinor,
    taxPercent: 0,
    note: '',
  }, true)
  try {
    await markInvoicePaid(id, { accountId: input.accountId, categoryId: input.categoryId, paidDate: input.date })
  } catch (caught) {
    await db.invoices.delete(id) // nothing half-saved
    throw caught
  }
  return id
}

// Undo "paid": the income transaction is deleted and the invoice is "sent" again.
export async function markInvoiceUnpaid(id: string): Promise<void> {
  await db.transaction('rw', db.invoices, db.transactions, db.catalog_items, async () => {
    const invoice = await db.invoices.get(id)
    if (!invoice) throw new FinanceError('INVOICE_NOT_FOUND')
    if (invoice.status !== 'paid') return
    if (invoice.paidTransactionId) await db.transactions.delete(invoice.paidTransactionId)
    const now = new Date().toISOString()
    // Put the items back in stock.
    if (invoice.stockTaken) {
      for (const line of invoice.items) {
        const product = line.catalogId ? await db.catalog_items.get(line.catalogId) : undefined
        if (product?.trackStock) {
          await db.catalog_items.update(product.id, { stock: roundQuantity((product.stock ?? 0) + line.quantity), updatedAt: now })
        }
      }
    }
    await db.invoices.update(id, {
      status: 'sent',
      paidAt: null,
      paidTransactionId: null,
      stockTaken: false,
      updatedAt: now,
    })
  })
}

// ---------- items library ----------

export type CatalogItemInput = Pick<
  CatalogItem,
  'name' | 'description' | 'image' | 'currency' | 'priceMinor' | 'costMinor' | 'trackStock' | 'stock' | 'lowStockAt'
>

const roundQuantity = (value: number) => Math.round(value * 100) / 100

function cleanCatalogItem(input: CatalogItemInput): CatalogItemInput {
  const name = input.name.trim()
  if (!name) throw new FinanceError('INVALID_NAME')
  assertWholeNumber(input.priceMinor)
  if (input.priceMinor < 0) throw new FinanceError('INVALID_AMOUNT')
  if (input.costMinor !== undefined) {
    assertWholeNumber(input.costMinor)
    if (input.costMinor < 0) throw new FinanceError('INVALID_AMOUNT')
  }
  for (const count of [input.stock, input.lowStockAt]) {
    if (count !== undefined && !Number.isFinite(count)) throw new FinanceError('INVALID_AMOUNT')
  }
  if ((input.lowStockAt ?? 0) < 0) throw new FinanceError('INVALID_AMOUNT')
  const image = safeImage(input.image) ?? ''
  return {
    name,
    description: input.description?.trim() ?? '',
    image,
    currency: input.currency,
    priceMinor: input.priceMinor,
    costMinor: input.costMinor,
    trackStock: Boolean(input.trackStock),
    stock: input.trackStock ? roundQuantity(input.stock ?? 0) : undefined,
    lowStockAt: input.trackStock ? roundQuantity(input.lowStockAt ?? 0) : undefined,
  }
}

// "Received 20 more" (or -1 for a broken one): change the count of an item that tracks stock.
export async function changeStock(id: string, by: number): Promise<void> {
  if (!Number.isFinite(by) || by === 0) throw new FinanceError('INVALID_AMOUNT')
  await db.transaction('rw', db.catalog_items, async () => {
    const item = await db.catalog_items.get(id)
    if (!item?.trackStock) return
    await db.catalog_items.update(id, { stock: roundQuantity((item.stock ?? 0) + by), updatedAt: new Date().toISOString() })
  })
}

export function isLowStock(item: CatalogItem): boolean {
  return Boolean(item.trackStock) && (item.stock ?? 0) <= (item.lowStockAt ?? 0)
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

// ---------- quotations ----------
// A quotation uses the same form as an invoice. In QuotationInput "dueDate" means "valid until".

export type QuotationDisplayStatus = QuotationStatus | 'expired'

// "Expired" is not saved: a sent quotation whose "valid until" day has passed.
export function quotationDisplayStatus(
  quotation: Pick<Quotation, 'status' | 'validUntil'>,
  today: ISODate,
): QuotationDisplayStatus {
  if (quotation.status === 'sent' && quotation.validUntil && quotation.validUntil < today) return 'expired'
  return quotation.status
}

function fromInput(input: InvoiceInput) {
  const { dueDate, ...rest } = cleanInvoice(input)
  return { ...rest, validUntil: dueDate }
}

export async function createQuotation(input: InvoiceInput): Promise<string> {
  const clean = fromInput(input)
  const now = new Date().toISOString()
  const quotation: Quotation = {
    id: createId(),
    number: await nextQuotationNumber(),
    ...clean,
    status: 'draft',
    invoiceId: null,
    createdAt: now,
    updatedAt: now,
  }
  await db.quotations.add(quotation)
  return quotation.id
}

async function getOpenQuotation(id: string): Promise<Quotation> {
  const quotation = await db.quotations.get(id)
  if (!quotation) throw new FinanceError('QUOTATION_NOT_FOUND')
  // Once it became an invoice, change the invoice instead.
  if (quotation.invoiceId) throw new FinanceError('QUOTATION_CONVERTED')
  return quotation
}

export async function updateQuotation(id: string, input: InvoiceInput): Promise<void> {
  const clean = fromInput(input)
  await db.transaction('rw', db.quotations, async () => {
    await getOpenQuotation(id)
    await db.quotations.update(id, { ...clean, updatedAt: new Date().toISOString() })
  })
}

export async function setQuotationStatus(id: string, status: QuotationStatus): Promise<void> {
  await db.transaction('rw', db.quotations, async () => {
    await getOpenQuotation(id)
    await db.quotations.update(id, { status, updatedAt: new Date().toISOString() })
  })
}

export async function deleteQuotation(id: string): Promise<void> {
  await db.transaction('rw', db.quotations, async () => {
    await getOpenQuotation(id)
    await db.quotations.delete(id)
  })
}

// The customer said yes: make an invoice with the same customer, items, discount and VAT.
// Returns the new invoice id (or the existing one if this was already done).
export async function convertQuotationToInvoice(id: string, today: ISODate): Promise<string> {
  return db.transaction('rw', [db.quotations, db.invoices, db.settings], async () => {
    const quotation = await db.quotations.get(id)
    if (!quotation) throw new FinanceError('QUOTATION_NOT_FOUND')
    if (quotation.invoiceId && (await db.invoices.get(quotation.invoiceId))) return quotation.invoiceId

    const due = new Date(`${today}T00:00:00`)
    due.setDate(due.getDate() + 7)
    const dueDate = `${due.getFullYear()}-${String(due.getMonth() + 1).padStart(2, '0')}-${String(due.getDate()).padStart(2, '0')}`
    const now = new Date().toISOString()
    const invoice: Invoice = {
      id: createId(),
      number: await nextInvoiceNumber(),
      customerId: quotation.customerId,
      currency: quotation.currency,
      issueDate: today,
      dueDate,
      items: quotation.items.map((item) => ({ ...item, id: createId() })),
      discountMinor: quotation.discountMinor,
      taxPercent: quotation.taxPercent,
      note: quotation.note,
      status: 'draft',
      paidAt: null,
      paidTransactionId: null,
      createdAt: now,
      updatedAt: now,
    }
    await db.invoices.add(invoice)
    await db.quotations.update(id, { status: 'accepted', invoiceId: invoice.id, updatedAt: now })
    return invoice.id
  })
}
