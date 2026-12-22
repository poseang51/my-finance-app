import { Ellipsis, Plus } from 'lucide-react'
import { useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router'
import { useLanguage } from '../../hooks/useLanguage'
import { useVisibleNav } from '../../hooks/useVisibleNav'
import { BottomSheet } from '../common/BottomSheet'
import { actionItems, isNavActive, mobileMoreItems, mobileTabPaths, navItems, type NavItem } from './navItems'

type OpenSheet = 'none' | 'add' | 'more'

const tabClass = (isActive: boolean) =>
  `flex flex-1 flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium transition ${
    isActive ? 'text-primary' : 'text-slate-500 hover:text-navy'
  }`

// Bottom navigation bar for phones and tablets (hidden on large screens).
export function MobileNav() {
  const { t } = useLanguage()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [openSheet, setOpenSheet] = useState<OpenSheet>('none')

  const tabs = navItems.filter((item) => mobileTabPaths.includes(item.path))
  const [firstTab, secondTab, thirdTab] = tabs
  const moreItems = useVisibleNav(mobileMoreItems)
  const isMoreActive = moreItems.some((item) => isNavActive(item, pathname))

  function closeSheet() {
    setOpenSheet('none')
  }

  function goTo(path: string) {
    setOpenSheet('none')
    navigate(path)
  }

  function renderTab(item: NavItem) {
    const Icon = item.icon
    return (
      <NavLink
        key={item.path}
        to={item.path}
        end={item.path === '/'}
        className={({ isActive }) => tabClass(isActive)}
      >
        <Icon className="h-6 w-6" />
        <span className="max-w-full truncate px-1">{t.nav[item.labelKey]}</span>
      </NavLink>
    )
  }

  function renderSheetItem(item: NavItem) {
    const Icon = item.icon
    const isActive = isNavActive(item, pathname)
    return (
      <button
        key={item.path}
        type="button"
        onClick={() => goTo(item.path)}
        className={`flex flex-col items-center gap-2 rounded-2xl p-3 text-center text-xs font-medium transition ${
          isActive ? 'bg-primary/10 text-primary' : 'text-slate-700 hover:bg-slate-100'
        }`}
      >
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-navy">
          <Icon className="h-6 w-6" />
        </span>
        <span className="leading-tight">{t.nav[item.labelKey]}</span>
      </button>
    )
  }

  return (
    <>
      <nav
        aria-label={t.nav.mainMenu}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden print:hidden"
      >
        <div className="mx-auto flex h-16 max-w-lg items-stretch">
          {firstTab && renderTab(firstTab)}
          {secondTab && renderTab(secondTab)}

          {/* Big "+" button in the middle */}
          <div className="flex flex-1 items-center justify-center">
            <button
              type="button"
              onClick={() => setOpenSheet('add')}
              aria-label={t.nav.quickAdd}
              className="-mt-6 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-white shadow-lg shadow-primary/30 transition hover:bg-blue-700 active:scale-95"
            >
              <Plus className="h-7 w-7" />
            </button>
          </div>

          {thirdTab && renderTab(thirdTab)}

          <button
            type="button"
            onClick={() => setOpenSheet('more')}
            className={tabClass(isMoreActive)}
          >
            <Ellipsis className="h-6 w-6" />
            <span>{t.nav.more}</span>
          </button>
        </div>
      </nav>

      <BottomSheet
        open={openSheet === 'add'}
        title={t.nav.quickAdd}
        closeLabel={t.nav.close}
        onClose={closeSheet}
      >
        <div className="grid grid-cols-3 gap-2">{actionItems.map(renderSheetItem)}</div>
      </BottomSheet>

      <BottomSheet
        open={openSheet === 'more'}
        title={t.nav.moreMenu}
        closeLabel={t.nav.close}
        onClose={closeSheet}
      >
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">{moreItems.map(renderSheetItem)}</div>
      </BottomSheet>
    </>
  )
}