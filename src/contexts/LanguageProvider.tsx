import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { DEFAULT_LANGUAGE, isLanguage, translations, type Language } from '../i18n'
import { LanguageContext, type LanguageContextValue } from './languageContext'

// The chosen language is a small UI preference, so it is kept in localStorage.
// (Financial data will be stored in IndexedDB with Dexie in Phase 4.)
const STORAGE_KEY = 'myfinance.language'

function readSavedLanguage(): Language {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    return isLanguage(saved) ? saved : DEFAULT_LANGUAGE
  } catch {
    // localStorage can be blocked (for example in some private browsing modes).
    return DEFAULT_LANGUAGE
  }
}

type LanguageProviderProps = {
  children: ReactNode
}

export function LanguageProvider({ children }: LanguageProviderProps) {
  const [language, setLanguageState] = useState<Language>(readSavedLanguage)

  // Keep <html lang="..."> in sync, and remember the choice for next time.
  useEffect(() => {
    document.documentElement.lang = language
    try {
      localStorage.setItem(STORAGE_KEY, language)
    } catch {
      // Ignore: the app still works, it just will not remember the choice.
    }
  }, [language])

  const setLanguage = useCallback((next: Language) => {
    setLanguageState(next)
  }, [])

  const toggleLanguage = useCallback(() => {
    setLanguageState((current) => (current === 'km' ? 'en' : 'km'))
  }, [])

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      t: translations[language],
      setLanguage,
      toggleLanguage,
    }),
    [language, setLanguage, toggleLanguage],
  )

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}