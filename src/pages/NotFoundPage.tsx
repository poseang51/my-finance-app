import { SearchX } from 'lucide-react'
import { Link as RouterLink } from 'react-router'
import { useLanguage } from '../hooks/useLanguage'

// Shown when the URL does not match any page.
export function NotFoundPage() {
  const { t } = useLanguage()

  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
        <SearchX className="h-7 w-7" />
      </div>
      <h2 className="mt-4 text-lg font-semibold">{t.notFound.title}</h2>
      <p className="mt-1 text-sm text-slate-500">{t.notFound.description}</p>
      <RouterLink
        to="/"
        className="mt-6 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700"
      >
        {t.comingSoon.backToDashboard}
      </RouterLink>
    </div>
  )
}