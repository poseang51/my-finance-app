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
import { installSyncHooks, startAutoSync } from './services/sync/syncService.ts'
import { startDriveBackup } from './services/drive/driveBackupService.ts'
import { WelcomeGate } from './components/welcome/WelcomeGate.tsx'

// Light or dark colors (index.html already did this once, before the app loaded).
applyTheme()
watchSystemTheme()

// Remember every change, so it can be synced to your other devices (if sync is on).
installSyncHooks()

// Open the local database (IndexedDB), then start syncing (only if you connected sync).
openDatabase()
  .then(() => Promise.all([startAutoSync(), startDriveBackup()]))
  .catch((error: unknown) => {
    console.error('Could not open MyFinanceDB:', error)
  })

// Another website could show this app inside an invisible frame and trick you into tapping
// buttons. The app refuses to run inside a frame.
if (window.top !== window.self) {
  throw new Error('MY FINANCE APP must be opened directly, not inside another page.')
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LanguageProvider>
      <LockProvider>
        <WelcomeGate>
          <App />
        </WelcomeGate>
      </LockProvider>
      <UpdatePrompt />
    </LanguageProvider>
  </StrictMode>,
)
