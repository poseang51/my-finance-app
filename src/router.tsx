import { createHashRouter } from 'react-router'
import { AppLayout } from './components/layout/AppLayout'
import { allPages } from './components/layout/navItems'
import { ComingSoonPage } from './pages/ComingSoonPage'
import { NotFoundPage } from './pages/NotFoundPage'
import {
  AccountFormPage,
  AccountsPage,
  BackupPage,
  BudgetsPage,
  CategoriesPage,
  CategoryFormPage,
  DashboardPage,
  EditTransactionPage,
  GoalDetailPage,
  GoalFormPage,
  InvoiceFormPage,
  InvoicesPage,
  CustomersPage,
  ItemsPage,
  SalesReportPage,
  QuickSalePage,
  DailyReportPage,
  InvoiceViewPage,
  QuotationsPage,
  QuotationFormPage,
  QuotationViewPage,
  BusinessPage,
  RecurringPage,
  ReportsPage,
  SavingsPage,
  SettingsPage,
  GuidePage,
  TransactionFormPage,
  TransactionsPage,
  TransferPage,
} from './pages/lazyPages'

// Hash URLs look like  /#/accounts
// They work on GitHub Pages and offline, because the browser never asks
// the server for /accounts (everything after # stays in the browser).

// Pages that are already built.
const builtPages = [
  { path: '/settings', element: <SettingsPage /> },
  { path: '/guide', element: <GuidePage /> },
  { path: '/recurring', element: <RecurringPage /> },
  { path: '/invoices', element: <InvoicesPage /> },
  { path: '/invoices/new', element: <InvoiceFormPage /> },
  { path: '/invoices/customers', element: <CustomersPage /> },
  { path: '/invoices/business', element: <BusinessPage /> },
  { path: '/invoices/items', element: <ItemsPage /> },
  { path: '/invoices/:id/edit', element: <InvoiceFormPage /> },
  { path: '/invoices/report', element: <SalesReportPage /> },
  { path: '/invoices/quick', element: <QuickSalePage /> },
  { path: '/invoices/today', element: <DailyReportPage /> },
  { path: '/invoices/:id', element: <InvoiceViewPage /> },
  { path: '/quotations', element: <QuotationsPage /> },
  { path: '/quotations/new', element: <QuotationFormPage /> },
  { path: '/quotations/:id/edit', element: <QuotationFormPage /> },
  { path: '/quotations/:id', element: <QuotationViewPage /> },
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
