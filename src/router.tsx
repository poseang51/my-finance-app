import { createHashRouter } from 'react-router'
import { AppLayout } from './components/layout/AppLayout'
import { allPages } from './components/layout/navItems'
import { AccountFormPage } from './pages/Accounts/AccountFormPage'
import { AccountsPage } from './pages/Accounts/AccountsPage'
import { BudgetsPage } from './pages/Budgets/BudgetsPage'
import { CategoriesPage } from './pages/Categories/CategoriesPage'
import { CategoryFormPage } from './pages/Categories/CategoryFormPage'
import { ComingSoonPage } from './pages/ComingSoonPage'
import { DashboardPage } from './pages/Dashboard/DashboardPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { EditTransactionPage } from './pages/Transactions/EditTransactionPage'
import { TransactionFormPage } from './pages/Transactions/TransactionFormPage'
import { BackupPage } from './pages/Backup/BackupPage'
import { SettingsPage } from './pages/Settings/SettingsPage'
import { ReportsPage } from './pages/Reports/ReportsPage'
import { GoalDetailPage } from './pages/Savings/GoalDetailPage'
import { GoalFormPage } from './pages/Savings/GoalFormPage'
import { SavingsPage } from './pages/Savings/SavingsPage'
import { TransactionsPage } from './pages/Transactions/TransactionsPage'
import { TransferPage } from './pages/Transfer/TransferPage'

// Hash URLs look like  /#/accounts
// They work on GitHub Pages and offline, because the browser never asks
// the server for /accounts (everything after # stays in the browser).

// Pages that are already built.
const builtPages = [
  { path: '/settings', element: <SettingsPage /> },
  { path: '/backup', element: <BackupPage /> },
  { path: '/reports', element: <ReportsPage /> },
  { path: '/savings', element: <SavingsPage /> },
  { path: '/savings/new', element: <GoalFormPage /> },
  { path: '/savings/:id', element: <GoalDetailPage /> },
  { path: '/savings/:id/edit', element: <GoalFormPage /> },
  { path: '/budgets', element: <BudgetsPage /> },
  { path: '/categories', element: <CategoriesPage /> },
  { path: '/categories/new', element: <CategoryFormPage /> },
  { path: '/categories/:id/edit', element: <CategoryFormPage /> },
  { path: '/transfer', element: <TransferPage /> },
  { path: '/transfer/:id/edit', element: <TransferPage /> },
  { path: '/accounts', element: <AccountsPage /> },
  { path: '/accounts/new', element: <AccountFormPage /> },
  { path: '/accounts/:id/edit', element: <AccountFormPage /> },
  { path: '/transactions', element: <TransactionsPage /> },
  { path: '/transactions/:id/edit', element: <EditTransactionPage /> },
  { path: '/income/new', element: <TransactionFormPage key="income" type="income" /> },
  { path: '/expense/new', element: <TransactionFormPage key="expense" type="expense" /> },
]

// Pages that are not built yet show <ComingSoonPage />.
const plannedPages = allPages
  .filter((item) => item.path !== '/' && !builtPages.some((page) => page.path === item.path))
  .map((item) => ({
    path: item.path,
    element: <ComingSoonPage phase={item.phase} />,
  }))

export const router = createHashRouter([
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <DashboardPage /> },
      ...builtPages,
      ...plannedPages,
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])