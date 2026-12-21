import { useContext } from 'react'
import { LanguageContext, type LanguageContextValue } from '../contexts/languageContext'

// Use this hook in any component to read the current language and translations:
//   const { t, language, toggleLanguage } = useLanguage()
export function useLanguage(): LanguageContextValue {
  const context = useContext(LanguageContext)
  if (context === null) {
    throw new Error('useLanguage() must be used inside <LanguageProvider>.')
  }
  return context
}