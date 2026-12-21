import { useLiveQuery } from 'dexie-react-hooks'
import { CloudUpload, DatabaseBackup, Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link as RouterLink, useLocation } from 'react-router'
import { useDriveStatus } from '../../hooks/useDriveStatus'
import { useLanguage } from '../../hooks/useLanguage'
import { backupReminderStatus } from '../../services/backupService'
import { backupToDriveNow, runScheduledDriveBackup } from '../../services/drive/driveBackupService'

// A banner at the top of every page when it is time to make a backup.
// With Google Drive backup turned on: it backs up by itself when it can,
// otherwise it offers a one-tap "Back up to Google Drive" button.
export function BackupReminder() {
  const { t } = useLanguage()
  const { pathname } = useLocation()
  const drive = useDriveStatus()
  const [driveError, setDriveError] = useState(false)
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

  // Scheduled Google Drive backup (silent, only if Google access is still valid).
  useEffect(() => {
    if (drive.configured && status?.show) void runScheduledDriveBackup()
  }, [drive.configured, status?.show, now])

  if (!status?.show || pathname === '/backup') return null

  const text =
    status.days === null ? t.dataSettings.bannerNever : t.dataSettings.bannerOld.replace('{n}', String(status.days))

  return (
    <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between print:hidden">
      <div className="flex gap-3">
        <DatabaseBackup className="h-5 w-5 shrink-0" />
        <p>
          {drive.configured ? t.drive.bannerDue : text}
          {driveError && drive.error && <span className="mt-1 block">{t.drive.errors[drive.error]}</span>}
        </p>
      </div>
      {drive.configured ? (
        <button
          type="button"
          disabled={drive.running}
          onClick={() => {
            setDriveError(false)
            backupToDriveNow().catch(() => setDriveError(true))
          }}
          className="flex shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2 font-semibold text-white transition hover:bg-amber-600 disabled:opacity-70"
        >
          {drive.running ? <Loader2 className="h-4 w-4 animate-spin" /> : <CloudUpload className="h-4 w-4" />}
          {t.drive.bannerAction}
        </button>
      ) : (
        <RouterLink
          to="/backup"
          className="shrink-0 rounded-xl bg-amber-500 px-4 py-2 text-center font-semibold text-white transition hover:bg-amber-600"
        >
          {t.dataSettings.bannerAction}
        </RouterLink>
      )}
    </div>
  )
}
