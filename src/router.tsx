import { createHashRouter } from 'react-router'
import { AppLayout } from './components/layout/AppLayout'
import { allPages } from './components/layout/navItems'
import { AccountFormPage } from './pages/Accounts/AccountFormPage'
import { AccountsPage } from './pages/Accounts/AccountsPage'
import { ComingSoonPage } from './pages/ComingSoonPage'
import { DashboardPage } from './pages/Dashboard/DashboardPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { EditTransactionPage } from './pages/Transactions/EditTransactionPage'
import { TransactionFormPage } from './pages/Transactions/TransactionFormPage'
import { TransactionsPage } from './pages/Transactions/TransactionsPage'
import { TransferPage } from './pages/Transfer/TransferPage'

// Hash URLs look like  /#/accounts
// They work on GitHub Pages and offline, because the browser never asks
// the server for /accounts (everything after # stays in the browser).

// Pages that are already built.
const builtPages = [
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