import type { Language, Translations } from '../i18n'
import type { ISODate, YearMonth } from '../types/database'
import type { Period } from '../types/finance'

const pad2 = (value: number) => String(value).padStart(2, '0')

// Local calendar day as "YYYY-MM-DD" (not UTC, so late-night entries stay on the right day).
export function toISODate(date: Date): ISODate {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

export type DateRange = {
  start: ISODate // inclusive
  end: ISODate // inclusive
}

// The days covered by "Today", "This month" or "This year".
export function getPeriodRange(period: Period, today: Date): DateRange {
  const year = today.getFullYear()
  const month = today.getMonth()
  if (period === 'day') {
    const day = toISODate(today)
    return { start: day, end: day }
  }
  if (period === 'month') {
    return {
      start: toISODate(new Date(year, month, 1)),
      end: toISODate(new Date(year, month + 1, 0)), // day 0 of next month = last day of this month
    }
  }
  return { start: `${year}-01-01`, end: `${year}-12-31` }
}

export function isInRange(date: ISODate, range: DateRange): boolean {
  return date >= range.start && date <= range.end
}

// Date helpers.
// We use our own month and weekday names from the translation files instead of
// the browser's built-in Khmer locale, because some browsers do not include it.

const KHMER_DIGITS = ['០', '១', '២', '៣', '៤', '៥', '៦', '៧', '៨', '៩']

// 2026 -> ២០២៦
export function toKhmerDigits(value: number | string): string {
  return String(value).replace(/[0-9]/g, (digit) => KHMER_DIGITS[Number(digit)])
}

// "2026-12-21" -> km: ២១ ធ្នូ ២០២៦ / en: Dec 21, 2026
export function formatShortDate(isoDate: ISODate, language: Language, t: Translations): string {
  const [year, month, day] = isoDate.split('-').map(Number)
  const monthName = t.date.monthsShort[month - 1]
  if (language === 'km') {
    return `${toKhmerDigits(day)} ${monthName} ${toKhmerDigits(year)}`
  }
  return `${monthName} ${day}, ${year}`
}

// km: ថ្ងៃចន្ទ ទី២១ ខែធ្នូ ឆ្នាំ២០២៦
// en: Monday, December 21, 2026
export function formatFullDate(date: Date, language: Language, t: Translations): string {
  const weekday = t.date.weekdays[date.getDay()]
  const month = t.date.months[date.getMonth()]
  const day = date.getDate()
  const year = date.getFullYear()

  if (language === 'km') {
    return `ថ្ងៃ${weekday} ទី${toKhmerDigits(day)} ខែ${month} ឆ្នាំ${toKhmerDigits(year)}`
  }
  return `${weekday}, ${month} ${day}, ${year}`
}

// ---------- months ("YYYY-MM") ----------

// 2026-12-21 -> "2026-12"
export function toYearMonth(date: Date): YearMonth {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`
}

// "2026-12" + 1 -> "2027-01"
export function shiftMonth(month: YearMonth, delta: number): YearMonth {
  const [year, monthNumber] = month.split('-').map(Number)
  return toYearMonth(new Date(year, monthNumber - 1 + delta, 1))
}

// "2026-12" -> 2026-12-01 .. 2026-12-31
export function monthRange(month: YearMonth): DateRange {
  const [year, monthNumber] = month.split('-').map(Number)
  return {
    start: `${month}-01`,
    end: toISODate(new Date(year, monthNumber, 0)),
  }
}

// "2026-12" -> km: ធ្នូ ២០២៦ / en: December 2026
export function formatMonth(month: YearMonth, language: Language, t: Translations): string {
  const [year, monthNumber] = month.split('-').map(Number)
  const name = t.date.months[monthNumber - 1]
  return language === 'km' ? `${name} ${toKhmerDigits(year)}` : `${name} ${year}`
}