import { lazy } from 'react'

// Code splitting: each page is downloaded only when you first open it,
// so the app starts faster. The service worker still keeps every page
// on the device, so all pages work offline.
export const DashboardPage = lazy(() => import('./Dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage })))
export const TransactionsPage = lazy(() =>
  import('./Transactions/TransactionsPage').then((m) => ({ default: m.TransactionsPage })),
)
export const TransactionFormPage = lazy(() =>
  import('./Transactions/TransactionFormPage').then((m) => ({ default: m.TransactionFormPage })),
)
export const EditTransactionPage = lazy(() =>
  import('./Transactions/EditTransactionPage').then((m) => ({ default: m.EditTransactionPage })),
)
export const TransferPage = lazy(() => import('./Transfer/TransferPage').then((m) => ({ default: m.TransferPage })))
export const AccountsPage = lazy(() => import('./Accounts/AccountsPage').then((m) => ({ default: m.AccountsPage })))
export const AccountFormPage = lazy(() =>
  import('./Accounts/AccountFormPage').then((m) => ({ default: m.AccountFormPage })),
)
export const CategoriesPage = lazy(() =>
  import('./Categories/CategoriesPage').then((m) => ({ default: m.CategoriesPage })),
)
export const CategoryFormPage = lazy(() =>
  import('./Categories/CategoryFormPage').then((m) => ({ default: m.CategoryFormPage })),
)
export const RecurringPage = lazy(() => import('./Recurring/RecurringPage').then((m) => ({ default: m.RecurringPage })))
export const BudgetsPage = lazy(() => import('./Budgets/BudgetsPage').then((m) => ({ default: m.BudgetsPage })))
export const SavingsPage = lazy(() => import('./Savings/SavingsPage').then((m) => ({ default: m.SavingsPage })))
export const GoalFormPage = lazy(() => import('./Savings/GoalFormPage').then((m) => ({ default: m.GoalFormPage })))
export const GoalDetailPage = lazy(() => import('./Savings/GoalDetailPage').then((m) => ({ default: m.GoalDetailPage })))
export const ReportsPage = lazy(() => import('./Reports/ReportsPage').then((m) => ({ default: m.ReportsPage })))
export const BackupPage = lazy(() => import('./Backup/BackupPage').then((m) => ({ default: m.BackupPage })))
export const InvoicesPage = lazy(() => import('./Invoices/InvoicesPage').then((m) => ({ default: m.InvoicesPage })))
export const InvoiceFormPage = lazy(() =>
  import('./Invoices/InvoiceFormPage').then((m) => ({ default: m.InvoiceFormPage })),
)
export const CustomersPage = lazy(() => import('./Invoices/CustomersPage').then((m) => ({ default: m.CustomersPage })))
export const InvoiceViewPage = lazy(() =>
  import('./Invoices/InvoiceViewPage').then((m) => ({ default: m.InvoiceViewPage })),
)
export const QuotationsPage = lazy(() =>
  import('./Quotations/QuotationsPage').then((m) => ({ default: m.QuotationsPage })),
)
export const QuotationFormPage = lazy(() =>
  import('./Quotations/QuotationFormPage').then((m) => ({ default: m.QuotationFormPage })),
)
export const QuotationViewPage = lazy(() =>
  import('./Quotations/QuotationViewPage').then((m) => ({ default: m.QuotationViewPage })),
)
export const QuickSalePage = lazy(() =>
  import('./Invoices/QuickSalePage').then((m) => ({ default: m.QuickSalePage })),
)
export const DailyReportPage = lazy(() =>
  import('./Invoices/DailyReportPage').then((m) => ({ default: m.DailyReportPage })),
)
export const SalesReportPage = lazy(() =>
  import('./Invoices/SalesReportPage').then((m) => ({ default: m.SalesReportPage })),
)
export const ItemsPage =lazy(() => import('./Invoices/ItemsPage').then((m) => ({ default: m.ItemsPage })))
export const BusinessPage = lazy(() => import('./Invoices/BusinessPage').then((m) => ({ default: m.BusinessPage })))
export const GuidePage = lazy(() => import('./Guide/GuidePage').then((m) => ({ default: m.GuidePage })))
export const SettingsPage = lazy(() => import('./Settings/SettingsPage').then((m) => ({ default: m.SettingsPage })))
