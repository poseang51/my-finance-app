// English translations.
// This file is the "source of truth": km.ts must have exactly the same keys.

export const en = {
  app: {
    name: 'MY FINANCE APP',
    tagline: 'Personal Finance Manager',
    version: 'Version',
    offlineReady: 'Works offline',
  },
  language: {
    label: 'Language',
    switchTo: 'ភាសាខ្មែរ',
  },
  nav: {
    mainMenu: 'Main menu',
    dashboard: 'Dashboard',
    transactions: 'Transactions',
    transfer: 'Transfer',
    accounts: 'Accounts',
    categories: 'Categories',
    budgets: 'Budgets',
    savings: 'Savings Goals',
    reports: 'Reports',
    backup: 'Backup & Restore',
    settings: 'Settings',
    addIncome: 'Add Income',
    addExpense: 'Add Expense',
    more: 'More',
    quickAdd: 'Quick add',
    moreMenu: 'More pages',
    close: 'Close',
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
  comingSoon: {
    title: 'This page is being built',
    description: 'We will build this page in',
    backToDashboard: 'Back to Dashboard',
  },
  notFound: {
    title: 'Page not found',
    description: 'The page you are looking for does not exist.',
  },
}

// The shape of a translation file, generated from the English object above.
export type Translations = typeof en