// English translations.
// This file is the "source of truth": km.ts must have exactly the same keys.

export const en = {
  app: {
    name: 'MY FINANCE APP',
    tagline: 'Personal Finance Manager',
  },
  language: {
    label: 'Language',
    switchTo: 'ភាសាខ្មែរ',
  },
  welcome: {
    eyebrow: 'Personal Finance Management',
    title: 'Welcome to MY FINANCE APP',
    description:
      'Record income and expenses and track your daily balance in US dollars (USD) and Khmer riel (KHR). All data is stored only on this device.',
    offlineFirst: 'Offline-first',
    dataOnDevice: 'Data stays on this device',
    currencies: 'USD + KHR',
  },
  summary: {
    totalBalance: 'Total Balance',
    totalIncome: 'Total Income',
    totalExpenses: 'Total Expenses',
    netSavings: 'Net Savings',
  },
  setup: {
    title: 'Development Environment Setup',
    subtitle: 'Phase 2 – Development Environment',
  },
  footer: {
    builtWith: 'Built with React, TypeScript, Vite & Tailwind CSS',
  },
}

// The shape of a translation file, generated from the English object above.
export type Translations = typeof en