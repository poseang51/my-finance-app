import { createContext } from 'react'
import type { Language, Translations } from '../i18n'

export type LanguageContextValue = {
  language: Language
  t: Translations
  setLanguage: (language: Language) => void
  toggleLanguage: () => void
}

// null means "used outside of <LanguageProvider>", which useLanguage() reports as an error.
export const LanguageContext = createContext<LanguageContextValue | null>(null) 