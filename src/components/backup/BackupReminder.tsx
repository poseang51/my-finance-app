import { useLiveQuery } from 'dexie-react-hooks'
import { DatabaseBackup } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link as RouterLink, useLocation } from 'react-router'
import { useLanguage } from '../../hooks/useLanguage'
import { backupReminderStatus } from '../../services/backupService'

// A banner at the top of every page when it is time to make a backup.
export function BackupReminder() {
  const { t } = useLanguage()
  const { pathname } = useLocation()
  // "now" is refreshed when the app comes back to the screen and every hour,
  // so the number of days stays right even if the app stays open for days.
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') setNow(Date.now())
    }
    document.addEventListener('visibilitychange', refresh)
    const timer = setInterval(refresh, 60 * 60 * 1000)
    return () => {
      document.removeEventListener('visibilitychange', refresh)
      clearInterval(timer)
    }
  }, [])
  const status = useLiveQuery(() => backupReminderStatus(now), [now])

  if (!status?.show || pathname === '/backup') return null

  return (
    <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between print:hidden">
      <div className="flex gap-3">
        <DatabaseBackup className="h-5 w-5 shrink-0" />
        <p>
          {status.days === null
            ? t.dataSettings.bannerNever
            : t.dataSettings.bannerOld.replace('{n}', String(status.days))}
        </p>
      </div>
      <RouterLink
        to="/backup"
        className="shrink-0 rounded-xl bg-amber-500 px-4 py-2 text-center font-semibold text-white transition hover:bg-amber-600"
      >
        {t.dataSettings.bannerAction}
      </RouterLink>
    </div>
  )
}
