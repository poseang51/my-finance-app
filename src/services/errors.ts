// An error with a short code. The pages (Phase 5) turn each code into a
// Khmer or English message for the user.
export type FinanceErrorCode =
  | 'INVALID_AMOUNT'
  | 'INVALID_DATE'
  | 'INVALID_NAME'
  | 'INVALID_EXCHANGE_RATE'
  | 'ACCOUNT_NOT_FOUND'
  | 'ACCOUNT_ARCHIVED'
  | 'ACCOUNT_HAS_TRANSACTIONS'
  | 'CATEGORY_NOT_FOUND'
  | 'CATEGORY_TYPE_MISMATCH'
  | 'CATEGORY_IN_USE'
  | 'SAME_ACCOUNT_TRANSFER'
  | 'TRANSACTION_NOT_FOUND'
  | 'GOAL_NOT_FOUND'
  | 'GOAL_HAS_CONTRIBUTIONS'
  | 'WITHDRAW_TOO_MUCH'
  | 'PASSWORD_TOO_SHORT'
  | 'PASSWORD_MISMATCH'
  | 'BACKUP_INVALID'
  | 'BACKUP_TOO_NEW'
  | 'BACKUP_WRONG_PASSWORD'
  | 'PIN_INVALID'
  | 'PIN_MISMATCH'
  | 'PIN_WRONG'
  | 'RECURRING_NOT_FOUND'
  | 'CUSTOMER_NOT_FOUND'
  | 'CUSTOMER_HAS_INVOICES'
  | 'INVOICE_NOT_FOUND'
  | 'INVOICE_NO_ITEMS'
  | 'INVOICE_PAID'
  | 'INVOICE_ACCOUNT_CURRENCY'
  | 'QUOTATION_NOT_FOUND'
  | 'QUOTATION_CONVERTED'

export class FinanceError extends Error {
  readonly code: FinanceErrorCode

  constructor(code: FinanceErrorCode, message?: string) {
    super(message ?? code)
    this.name = 'FinanceError'
    this.code = code
  }
}

// Money in minor units must be a whole number (no 12.5 cents).
export function assertWholeNumber(value: number): void {
  if (!Number.isSafeInteger(value)) {
    throw new FinanceError('INVALID_AMOUNT', `Amount must be a whole number of minor units: ${value}`)
  }
}

// Transaction amounts must be whole and greater than 0.
export function assertPositiveAmount(value: number): void {
  assertWholeNumber(value)
  if (value <= 0) {
    throw new FinanceError('INVALID_AMOUNT', `Amount must be greater than 0: ${value}`)
  }
}

// Dates are stored as "YYYY-MM-DD".
export function assertISODate(value: string): void {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value))) {
    throw new FinanceError('INVALID_DATE', `Date must look like 2026-12-21: ${value}`)
  }
}
