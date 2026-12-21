import { createHashRouter } from 'react-router'
import { AppLayout } from './components/layout/AppLayout'
import { allPages } from './components/layout/navItems'
import { ComingSoonPage } from './pages/ComingSoonPage'
import { DashboardPage } from './pages/Dashboard/DashboardPage'
import { NotFoundPage } from './pages/NotFoundPage'

// Hash URLs look like  /#/accounts
// They work on GitHub Pages and offline, because the browser never asks
// the server for /accounts (everything after # stays in the browser).

// Pages that are not built yet show <ComingSoonPage />.
const plannedPages = allPages
  .filter((item) => item.path !== '/')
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
      ...plannedPages,
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])