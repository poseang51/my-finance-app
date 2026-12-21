import { Suspense } from 'react'
import { Outlet } from 'react-router'
import { BackupReminder } from '../backup/BackupReminder'
import { Header } from './Header'
import { MobileNav } from './MobileNav'
import { Sidebar } from './Sidebar'

// The frame around every page: sidebar on the left (desktop),
// header on top, bottom navigation (mobile),
// and the current page rendered in <Outlet />.
export function AppLayout() {
  return (
    <div className="min-h-screen">
      <Sidebar />
      <div className="lg:pl-64 print:pl-0">
        <Header />
        {/* pb-28 leaves room for the mobile bottom bar so it never covers content */}
        <main className="mx-auto max-w-7xl px-4 pt-6 pb-28 sm:px-6 lg:px-8 lg:py-8 print:p-0">
          <BackupReminder />
          {/* While a page is being loaded the first time, show a small spinner */}
          <Suspense
            fallback={
              <div className="flex justify-center py-20" aria-busy="true">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-primary" />
              </div>
            }
          >
            <Outlet />
          </Suspense>
        </main>
      </div>
      <MobileNav />
    </div>
  )
}