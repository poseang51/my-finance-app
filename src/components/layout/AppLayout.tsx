import { Outlet } from 'react-router'
import { Header } from './Header'
import { Sidebar } from './Sidebar'

// The frame around every page: sidebar on the left, header on top,
// and the current page rendered in <Outlet />.
export function AppLayout() {
  return (
    <div className="min-h-screen">
      <Sidebar />
      <div className="lg:pl-64">
        <Header />
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}