import type { Language, Translations } from '../i18n'
import type { Account, Category, Transaction } from '../types/database'
import { amountToInput } from './money'

// CSV export. Everything happens inside your browser: the file is created
// on your device and saved to your Downloads folder. Nothing is uploaded.

// One cell: wrap in quotes, double any quotes inside, and stop Excel from
// running text that starts with = + - @ as a formula (CSV injection).
function cell(value: string | number): string {
  let text = String(value)
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`
  return `"${text.replace(/"/g, '""')}"`
}

export function buildTransactionsCsv(
  transactions: Transaction[],
  categoryById: Map<string, Category>,
  accountById: Map<string, Account>,
  language: Language,
  t: Translations,
): string {
  const header = [
    t.csv.date,
    t.csv.type,
    t.csv.category,
    t.csv.account,
    t.csv.toAccount,
    t.csv.amount,
    t.csv.currency,
    t.csv.receivedAmount,
    t.csv.receivedCurrency,
    t.csv.exchangeRate,
    t.csv.note,
  ]
  const typeLabel = {
    income: t.transactions.typeIncome,
    expense: t.transactions.typeExpense,
    transfer: t.transactions.typeTransfer,
  }

  const rows = transactions.map((item) => {
    const category = item.categoryId ? categoryById.get(item.categoryId) : undefined
    const isTransfer = item.type === 'transfer'
    return [
      item.transactionDate,
      typeLabel[item.type],
      category ? (language === 'km' ? category.nameKm : category.nameEn) : '',
      accountById.get(item.accountId)?.name ?? '',
      isTransfer && item.destinationAccountId ? (accountById.get(item.destinationAccountId)?.name ?? '') : '',
      // Plain numbers (12.50, 40000) so Excel can add them up.
      Number(amountToInput(item.amountMinor, item.currency)),
      item.currency,
      isTransfer && item.destinationAmountMinor !== null && item.destinationCurrency
        ? Number(amountToInput(item.destinationAmountMinor, item.destinationCurrency))
        : '',
      item.destinationCurrency ?? '',
      item.exchangeRate ?? '',
      item.note,
    ]
      .map(cell)
      .join(',')
  })

  return [header.map(cell).join(','), ...rows].join('\r\n')
}

// Save text as a file. For CSV, the "\uFEFF" mark tells Excel the file is UTF-8,
// so Khmer text is shown correctly. Other files (JSON) are saved without it.
export function downloadTextFile(fileName: string, text: string, type = 'text/csv;charset=utf-8'): void {
  const parts = type.startsWith('text/csv') ? ['\uFEFF', text] : [text]
  const blob = new Blob(parts, { type })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
