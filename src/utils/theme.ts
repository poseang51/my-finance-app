// Light / dark appearance. Like the language, this is a small UI preference,
// so it is kept in localStorage (not in the database and not in backups).
// index.html reads the same key before the app starts, so there is no white flash.

export type ThemeChoice = 'light' | 'dark' | 'system'

const STORAGE_KEY = 'myfinance.theme'
const darkQuery = () => window.matchMedia('(prefers-color-scheme: dark)')

export function getThemeChoice(): ThemeChoice {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    return saved === 'light' || saved === 'dark' ? saved : 'system'
  } catch {
    return 'system'
  }
}

// Put class="dark" on <html> when dark colors should be used.
export function applyTheme(choice: ThemeChoice = getThemeChoice()): void {
  const dark = choice === 'dark' || (choice === 'system' && darkQuery().matches)
  document.documentElement.classList.toggle('dark', dark)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0b1120' : '#0F172A')
}

export function setThemeChoice(choice: ThemeChoice): void {
  try {
    if (choice === 'system') localStorage.removeItem(STORAGE_KEY)
    else localStorage.setItem(STORAGE_KEY, choice)
  } catch {
    // Ignore: it still changes now, it just will not be remembered.
  }
  applyTheme(choice)
}

// "Automatic" follows the phone/computer setting, also when it changes later (e.g. at night).
export function watchSystemTheme(): void {
  darkQuery().addEventListener('change', () => applyTheme())
}
