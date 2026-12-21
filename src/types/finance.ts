// Shared finance types used across the app.

// Each account, transaction and budget has exactly one currency.
export type Currency = 'USD' | 'KHR'

export const CURRENCIES: Currency[] = ['USD', 'KHR']

// Time range used by the dashboard summary cards.
export type Period = 'day' | 'month' | 'year'

export const PERIODS: Period[] = ['day', 'month', 'year']