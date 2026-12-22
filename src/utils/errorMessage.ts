import type { Translations } from '../i18n'
import { FinanceError, type FinanceErrorCode } from '../services/errors'

// Which translation to show for each error code.
const MESSAGE_KEYS: Record<FinanceErrorCode, keyof Translations['errors']> = {
  INVALID_AMOUNT: 'invalidAmount',
  INVALID_DATE: 'invalidDate',
  INVALID_NAME: 'invalidName',
  INVALID_EXCHANGE_RATE: 'invalidExchangeRate',
  ACCOUNT_NOT_FOUND: 'accountNotFound',
  ACCOUNT_ARCHIVED: 'accountArchived',
  ACCOUNT_HAS_TRANSACTIONS: 'accountHasTransactions',
  CATEGORY_NOT_FOUND: 'categoryNotFound',
  CATEGORY_TYPE_MISMATCH: 'categoryTypeMismatch',
  CATEGORY_IN_USE: 'categoryInUse',
  SAME_ACCOUNT_TRANSFER: 'sameAccountTransfer',
  TRANSACTION_NOT_FOUND: 'transactionNotFound',
  GOAL_NOT_FOUND: 'goalNotFound',
  GOAL_HAS_CONTRIBUTIONS: 'goalHasContributions',
  WITHDRAW_TOO_MUCH: 'withdrawTooMuch',
  PASSWORD_TOO_SHORT: 'passwordTooShort',
  PASSWORD_MISMATCH: 'passwordMismatch',
  BACKUP_INVALID: 'backupInvalid',
  BACKUP_TOO_NEW: 'backupTooNew',
  BACKUP_WRONG_PASSWORD: 'backupWrongPassword',
  PIN_INVALID: 'pinInvalid',
  PIN_MISMATCH: 'pinMismatch',
  PIN_WRONG: 'pinWrong',
  RECURRING_NOT_FOUND: 'recurringNotFound',
  CUSTOMER_NOT_FOUND: 'customerNotFound',
  CUSTOMER_HAS_INVOICES: 'customerHasInvoices',
  INVOICE_NOT_FOUND: 'invoiceNotFound',
  INVOICE_NO_ITEMS: 'invoiceNoItems',
  INVOICE_PAID: 'invoicePaid',
  INVOICE_ACCOUNT_CURRENCY: 'invoiceAccountCurrency',
  QUOTATION_NOT_FOUND: 'quotationNotFound',
  QUOTATION_CONVERTED: 'quotationConverted',
}

// Turns any error into a message in the current language.
export function getErrorMessage(error: unknown, t: Translations): string {
  if (error instanceof FinanceError) return t.errors[MESSAGE_KEYS[error.code]]
  console.error(error) // unexpected errors are shown in the Console for debugging
  return t.errors.unknown
}
