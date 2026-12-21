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
  return `៛${khrFormatter.format(riel)}`
}

// Format an amount in minor units for the given currency.
export function formatMoney(amountMinor: number, currency: Currency): string {
  return currency === 'USD' ? formatUsd(amountMinor) : formatKhr(amountMinor)
}

// Short format for chart axes, e.g. $1.2K or ៛40K.
export function formatMoneyCompact(amountMinor: number, currency: Currency): string {
  const major = currency === 'USD' ? amountMinor / 100 : amountMinor
  const symbol = currency === 'USD' ? '$' : '៛'
  return `${symbol}${compactFormatter.format(major)}`
}