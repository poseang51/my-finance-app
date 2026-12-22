import { Wallet, WifiOff } from 'lucide-react'
import { NavLink, useLocation } from 'react-router'
import { useLanguage } from '../../hooks/useLanguage'
import { APP_VERSION } from '../../appInfo'
import { useVisibleNav } from '../../hooks/useVisibleNav'
import { isNavActive, navItems } from './navItems'

// Left sidebar, visible on large screens (lg = 1024px and wider).
export function Sidebar() {
  const { t } = useLanguage()
  const { pathname } = useLocation()
  const menu = useVisibleNav(navItems)

  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-navy pt-[env(safe-area-inset-top)] text-slate-300 lg:flex print:hidden">
      {/* Logo */}
      <div className="flex items-center gap-3 px-6 py-5">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-white">
          <Wallet className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold tracking-tight text-white">{t.app.name}</p>
          <p className="truncate text-xs text-slate-400">{t.app.tagline}</p>
        </div>
      </div>

      {/* Menu */}
      <nav aria-label={t.nav.mainMenu} className="flex-1 overflow-y-auto px-3 py-2">
        <ul className="space-y-1">
          {menu.map((item) => {
            const Icon = item.icon
            return (
              <li key={item.path}>
                <NavLink
                  to={item.path}
                  end={item.path === '/'}
                  className={() =>
                    `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                      isNavActive(item, pathname)
                        ? 'bg-primary text-white shadow-sm'
                        : 'text-slate-300 hover:bg-white/5 hover:text-white'
                    }`
                  }
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  <span className="truncate">{t.nav[item.labelKey]}</span>
                </NavLink>
              </li>
            )
          })}
        </ul>
      </nav>

      {/* Footer */}
      <div className="border-t border-white/10 px-6 py-4 text-xs text-slate-400">
        <p className="flex items-center gap-2">
          <WifiOff className="h-3.5 w-3.5" />
          {t.app.offlineReady}
        </p>
        <p className="mt-1">
          {t.app.version} {APP_VERSION}
        </p>
      </div>
    </aside>
  )
}