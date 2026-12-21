import { Construction } from 'lucide-react'
import { Link as RouterLink } from 'react-router'
import { useLanguage } from '../hooks/useLanguage'

type ComingSoonPageProps = {
  phase: number // the development phase that will build this page
}

// Shown for pages that are planned but not built yet.
export function ComingSoonPage({ phase }: ComingSoonPageProps) {
  const { t } = useLanguage()

  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-warning/15 text-amber-600">
        <Construction className="h-7 w-7" />
      </div>
      <h2 className="mt-4 text-lg font-semibold">{t.comingSoon.title}</h2>
      <p className="mt-1 text-sm text-slate-500">
        {t.comingSoon.description} Phase {phase}
      </p>
      <RouterLink
        to="/"
        className="mt-6 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700"
      >
        {t.comingSoon.backToDashboard}
      </RouterLink>
    </div>
  )
}