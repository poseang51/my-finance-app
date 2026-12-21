import type { Language, Translations } from '../i18n'

// Date helpers.
// We use our own month and weekday names from the translation files instead of
// the browser's built-in Khmer locale, because some browsers do not include it.

const KHMER_DIGITS = ['០', '១', '២', '៣', '៤', '៥', '៦', '៧', '៨', '៩']

// 2026 -> ២០២៦
export function toKhmerDigits(value: number | string): string {
  return String(value).replace(/[0-9]/g, (digit) => KHMER_DIGITS[Number(digit)])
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