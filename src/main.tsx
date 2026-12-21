import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource-variable/noto-sans-khmer'
import './index.css'
import App from './App.tsx'
import { LanguageProvider } from './contexts/LanguageProvider.tsx'
import { LockProvider } from './contexts/LockProvider.tsx'
import { UpdatePrompt } from './components/pwa/UpdatePrompt.tsx'
import { openDatabase } from './database/openDatabase.ts'
import { applyTheme, watchSystemTheme } from './utils/theme.ts'

// Light or dark colors (index.html already did this once, before the app loaded).
applyTheme()
watchSystemTheme()

// Open the local database (IndexedDB). An error is shown in the Console if it fails.
openDatabase().catch((error: unknown) => {
  console.error('Could not open MyFinanceDB:', error)
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LanguageProvider>
      <LockProvider>
        <App />
      </LockProvider>
      <UpdatePrompt />
    </LanguageProvider>
  </StrictMode>,
)
