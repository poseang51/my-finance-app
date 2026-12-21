import { en, type Translations } from './en'
import { km } from './km'

export type Language = 'km' | 'en'

export const DEFAULT_LANGUAGE: Language = 'km'

export const translations: Record<Language, Translations> = {
  km,
  en,
}

export function isLanguage(value: unknown): value is Language {
  return value === 'km' || value === 'en'
}

export type { Translations }