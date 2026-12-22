import { BarChart3, Building2, CalendarCheck, ClipboardList, FileText, Package, ShoppingCart, Users, type LucideIcon } from 'lucide-react'
import { NavLink } from 'react-router'
import { useLanguage } from '../../hooks/useLanguage'

// The tabs at the top of every "Sales" page: quick sale, today, quotations, invoices, report, customers, items, business info.
export function SalesTabs() {
  const { t } = useLanguage()
  const tabs: { to: string; label: string; icon: LucideIcon }[] = [
    { to: '/invoices/quick', label: t.quickSale.tab, icon: ShoppingCart },
    { to: '/invoices/today', label: t.dailyReport.tab, icon: CalendarCheck },
    { to: '/quotations', label: t.quotations.title, icon: ClipboardList },
    { to: '/invoices', label: t.invoices.title, icon: FileText },
    { to: '/invoices/report', label: t.salesReport.tab, icon: BarChart3 },
    { to: '/invoices/customers', label: t.customers.title, icon: Users },
    { to: '/invoices/items', label: t.items.title, icon: Package },
    { to: '/invoices/business', label: t.business.title, icon: Building2 },
  ]

  return (
    <nav aria-label={t.nav.sales} className="-mx-1 overflow-x-auto px-1 pb-1">
      <ul className="flex w-max gap-1 rounded-2xl border border-slate-200 bg-white p-1 shadow-sm">
        {tabs.map(({ to, label, icon: Icon }) => (
          <li key={to}>
            <NavLink
              to={to}
              end
              className={({ isActive }) =>
                `flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium whitespace-nowrap transition ${
                  isActive ? 'bg-primary text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100 hover:text-navy'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
