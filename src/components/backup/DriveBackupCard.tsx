import { CircleCheck, CloudUpload, HardDrive, Loader2, RotateCcw, TriangleAlert } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link as RouterLink } from 'react-router'
import { useDriveStatus } from '../../hooks/useDriveStatus'
import { useLanguage } from '../../hooks/useLanguage'
import { FinanceError } from '../../services/errors'
import {
  backupToDriveNow,
  disableDriveBackup,
  enableDriveBackup,
  KEEP_FILES,
  listDriveBackups,
} from '../../services/drive/driveBackupService'
import {
  downloadFile,
  DriveError,
  GOOGLE_CLIENT_ID,
  loadGoogleSignIn,
  type DriveBackupFile,
} from '../../services/drive/googleDrive'
import { getErrorMessage } from '../../utils/errorMessage'
import { inputClass, labelClass } from '../../pages/Transactions/TransactionFormPage'
import { SectionCard } from '../common/SectionCard'

type DriveBackupCardProps = {
  formatDateTime: (iso: string) => string
  // A backup downloaded from Drive goes to the normal Restore card (password + preview).
  onRestoreFile: (file: File) => void
}

const primaryButton =
  'flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60'
const secondaryButton =
  'flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition hover:border-primary hover:text-primary disabled:opacity-60'

// Backup page > Google Drive: automatic encrypted backups, and restore from Drive.
export function DriveBackupCard({ formatDateTime, onRestoreFile }: DriveBackupCardProps) {
  const { t } = useLanguage()
  const d = t.drive
  const status = useDriveStatus()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [files, setFiles] = useState<DriveBackupFile[] | null>(null)

  // Load Google's sign-in script early, so the sign-in window opens right away on tap.
  useEffect(() => {
    if (GOOGLE_CLIENT_ID) loadGoogleSignIn().catch(() => undefined)
  }, [])

  const message = (caught: unknown) =>
    caught instanceof DriveError ? d.errors[caught.code] : caught instanceof FinanceError ? getErrorMessage(caught, t) : d.errors.GOOGLE_ERROR

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (caught) {
      setError(message(caught))
    } finally {
      setBusy(false)
    }
  }

  function handleEnable(event: FormEvent) {
    event.preventDefault()
    void run(async () => {
      await enableDriveBackup(password, confirm)
      setPassword('')
      setConfirm('')
    })
  }

  const showFiles = () => run(async () => setFiles(await listDriveBackups()))

  const restore = (file: DriveBackupFile) =>
    run(async () => {
      const text = await downloadFile(file.id)
      onRestoreFile(new File([text], file.name, { type: 'application/json' }))
    })

  const turnOff = () => {
    if (window.confirm(d.confirmOff)) void run(disableDriveBackup)
  }

  if (!GOOGLE_CLIENT_ID) {
    return (
      <SectionCard title={d.title} subtitle={d.subtitle}>
        <p className="text-sm text-slate-500">{d.notSetUp}</p>
      </SectionCard>
    )
  }

  const errorBox = error && (
    <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
      {error}
    </p>
  )

  const fileList = files && (
    <div className="rounded-xl border border-slate-200">
      {files.length === 0 ? (
        <p className="p-4 text-sm text-slate-500">{d.noFiles}</p>
      ) : (
        <ul className="divide-y divide-slate-200">
          {files.map((file) => (
            <li key={file.id} className="flex items-center justify-between gap-3 p-3 text-sm">
              <div className="min-w-0">
                <p className="truncate font-medium">{formatDateTime(file.createdTime)}</p>
                <p className="truncate text-xs text-slate-500">{file.name}</p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void restore(file)}
                className="flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-primary hover:text-primary disabled:opacity-60"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {d.restoreThis}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )

  // ---------- turned on ----------
  if (status.configured) {
    return (
      <SectionCard title={d.title} subtitle={d.subtitle}>
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-slate-200 p-4 text-sm">
            {status.running ? (
              <Loader2 className="h-6 w-6 shrink-0 animate-spin text-primary" />
            ) : status.error ? (
              <TriangleAlert className="h-6 w-6 shrink-0 text-amber-600" />
            ) : (
              <CircleCheck className="h-6 w-6 shrink-0 text-success" />
            )}
            <div className="min-w-0">
              <p className="font-semibold">{status.running ? d.running : d.on}</p>
              <p className="text-slate-500">
                {d.last}: {status.lastAt ? formatDateTime(status.lastAt) : t.backup.never}
              </p>
              {status.error && !status.running && <p className="mt-1 text-amber-800">{d.errors[status.error]}</p>}
            </div>
          </div>
          <p className="text-xs text-slate-500">
            {d.schedule.replace('{n}', String(KEEP_FILES))}{' '}
            <RouterLink to="/settings?tab=data" className="font-medium text-primary hover:underline">
              {d.changeSchedule}
            </RouterLink>
          </p>
          {errorBox}
          {fileList}
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <button
              type="button"
              disabled={busy || status.running}
              onClick={() => void run(() => backupToDriveNow())}
              className={primaryButton}
            >
              <CloudUpload className="h-4 w-4" />
              {d.backupNow}
            </button>
            <button type="button" disabled={busy} onClick={() => void showFiles()} className={secondaryButton}>
              <HardDrive className="h-4 w-4" />
              {d.showFiles}
            </button>
            <button type="button" disabled={busy} onClick={turnOff} className={secondaryButton}>
              {d.turnOff}
            </button>
          </div>
        </div>
      </SectionCard>
    )
  }

  // ---------- not turned on ----------
  return (
    <SectionCard title={d.title} subtitle={d.subtitle}>
      <form onSubmit={handleEnable} className="space-y-4" noValidate>
        <p className="text-sm text-slate-600">{d.intro}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="drive-password" className={labelClass}>
              {t.backup.password}
            </label>
            <input
              id="drive-password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="drive-confirm" className={labelClass}>
              {t.backup.confirmPassword}
            </label>
            <input
              id="drive-confirm"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              className={inputClass}
            />
          </div>
        </div>
        <p className="text-xs text-slate-500">{d.passwordNote}</p>
        {errorBox}
        {fileList}
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <button type="submit" disabled={busy} className={primaryButton}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CloudUpload className="h-4 w-4" />}
            {d.turnOn}
          </button>
          <button type="button" disabled={busy} onClick={() => void showFiles()} className={secondaryButton}>
            <HardDrive className="h-4 w-4" />
            {d.restoreFromDrive}
          </button>
        </div>
      </form>
    </SectionCard>
  )
}
