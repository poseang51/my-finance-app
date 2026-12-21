import type { Currency } from '../types/finance'

// Money helpers.
// Money is always stored as integer "minor units":
//   USD -> cents       (1250 = $12.50)
//   KHR -> whole riel  (40000 = ៛40,000)
// Never add USD and KHR together without an explicit exchange rate.

const usdFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
})

const khrFormatter = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 0,
})

const compactFormatter = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  maximumFractionDigits: 1,
})

export function formatUsd(cents: number): string {
  return usdFormatter.format(cents / 100)
}

export function formatKhr(riel: number): string {
  // Put the minus sign before the symbol: -៛8,000 (like -$8.00)
  const sign = riel < 0 ? '-' : ''
  return `${sign}៛${khrFormatter.format(Math.abs(riel))}`
}

// Format an amount in minor units for the given currency.
export function formatMoney(amountMinor: number, currency: Currency): string {
  return currency === 'USD' ? formatUsd(amountMinor) : formatKhr(amountMinor)
}

// Turn what the user typed into minor units, without floating-point mistakes.
//   USD: "12.5" -> 1250 cents, "1,000" -> 100000 cents (max 2 decimals)
//   KHR: "40000" or "40,000" -> 40000 riel (whole numbers only)
// Returns null if the text is not a valid amount greater than 0.
export function parseAmountInput(text: string, currency: Currency): number | null {
  const clean = text.replace(/[\s,]/g, '')
  const pattern = currency === 'USD' ? /^\d+(\.\d{1,2})?$/ : /^\d+$/
  if (!pattern.test(clean)) return null

  const [whole, fraction = ''] = clean.split('.')
  const minor =
    currency === 'USD' ? Number(whole) * 100 + Number(fraction.padEnd(2, '0')) : Number(whole)

  if (!Number.isSafeInteger(minor) || minor <= 0) return null
  return minor
}

// Like parseAmountInput, but for an opening balance: 0 and negative values
// (for example a loan) are allowed, and an empty box means 0.
export function parseBalanceInput(text: string, currency: Currency): number | null {
  const clean = text.replace(/[\s,]/g, '')
  if (clean === '' || clean === '0') return 0
  const negative = clean.startsWith('-')
  const amount = parseAmountInput(negative ? clean.slice(1) : clean, currency)
  if (amount === null) {
    // "0.00" is valid too
    return /^-?0+(\.0{1,2})?$/.test(clean) ? 0 : null
  }
  return negative ? -amount : amount
}

// An exchange rate typed by the user (riel per 1 dollar), e.g. "4100" or "4,100.5".
// Returns null if it is not a number greater than 0.
export function parseRateInput(text: string): number | null {
  const clean = text.replace(/[\s,]/g, '')
  if (!/^\d+(\.\d{1,4})?$/.test(clean)) return null
  const rate = Number(clean)
  return rate > 0 ? rate : null
}

// The opposite: minor units -> text for an input box (1250 -> "12.50", 40000 -> "40000").
export function amountToInput(amountMinor: number, currency: Currency): string {
  if (currency === 'KHR') return String(amountMinor)
  const sign = amountMinor < 0 ? '-' : ''
  const absolute = Math.abs(amountMinor)
  const whole = Math.floor(absolute / 100)
  const cents = String(absolute % 100).padStart(2, '0')
  return `${sign}${whole}.${cents}`
}

// Convert between USD and KHR with a rate that the USER typed (riel per 1 dollar).
// The app never uses a rate by itself. The result is rounded to a whole minor unit.
//   USD -> KHR: 1000 cents ($10) at 4100 = 41000 riel
//   KHR -> USD: 41000 riel at 4100 = 1000 cents ($10)
export function convertWithRate(
  amountMinor: number,
  from: Currency,
  to: Currency,
  khrPerUsd: number,
): number {
  if (from === to) return amountMinor
  if (from === 'USD') return Math.round((amountMinor * khrPerUsd) / 100)
  return Math.round((amountMinor * 100) / khrPerUsd)
}

// Short format for chart axes, e.g. $1.2K or ៛40K.
export function formatMoneyCompact(amountMinor: number, currency: Currency): string {
  const major = currency === 'USD' ? amountMinor / 100 : amountMinor
  const symbol = currency === 'USD' ? '$' : '៛'
  return `${symbol}${compactFormatter.format(major)}`
}