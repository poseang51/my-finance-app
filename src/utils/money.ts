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