import { CircleCheck, FileUp, RotateCcw, TriangleAlert } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { useLanguage } from '../../hooks/useLanguage'
import {
  BACKUP_TABLES,
  countRecords,
  decryptBackup,
  parseBackupFile,
  restoreFromPayload,
  type BackupPayload,
} from '../../services/backupService'
import { getErrorMessage } from '../../utils/errorMessage'
import { inputClass, labelClass } from '../../pages/Transactions/TransactionFormPage'
import { SectionCard } from '../common/SectionCard'

type RestoreCardProps = {
  formatDateTime: (iso: string) => string
  // A backup file downloaded from Google Drive (instead of choosing one from this device).
  initialFile?: File | null
}

// Restore in two steps:
// 1. Open the file with its password and show what is inside (nothing is changed yet).
// 2. Only after you confirm, replace all data on this device.
export function RestoreCard({ formatDateTime, initialFile = null }: RestoreCardProps) {
  const { t } = useLanguage()
  const fileInput = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(initialFile)
  const [password, setPassword] = useState('')
  const [payload, setPayload] = useState<BackupPayload | null>(null)
  const [busy, setBusy] = useState<'checking' | 'restoring' | null>(null)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  function reset() {
    setFile(null)
    setPassword('')
    setPayload(null)
    setError('')
    if (fileInput.current) fileInput.current.value = ''
  }

  async function handleCheck(event: FormEvent) {
    event.preventDefault()
    if (!file) return
    setError('')
    setDone(false)
    setBusy('checking')
    try {
      const backup = parseBackupFile(await file.text())
      setPayload(await decryptBackup(backup, password))
      setPassword('') // the password is not needed any more
    } catch (err) {
      setError(getErrorMessage(err, t))
    } finally {
      setBusy(null)
    }
  }

  async function handleRestore() {
    if (!payload || !window.confirm(t.backup.restoreConfirm)) return
    setError('')
    setBusy('restoring')
    try {
      await restoreFromPayload(payload)
      reset()
      setDone(true)
    } catch (err) {
      setError(getErrorMessage(err, t))
    } finally {
      setBusy(null)
    }
  }

  const counts = payload ? countRecords(payload) : null

  return (
    <SectionCard title={t.backup.restoreTitle} subtitle={t.backup.restoreSubtitle}>
      {!payload ? (
        <form onSubmit={handleCheck} className="space-y-4">
          {file && file === initialFile && (
            <p className="rounded-xl bg-blue-50 p-3 text-sm text-blue-900">
              {t.drive.fromDrive.replace('{file}', file.name)}
            </p>
          )}
          <div>
            <label htmlFor="restore-file" className={labelClass}>
              {t.backup.chooseFile}
            </label>
            <input
              ref={fileInput}
              id="restore-file"
              type="file"
              accept=".json,application/json"
              onChange={(event) => {
                setFile(event.target.files?.[0] ?? null)
                setError('')
                setDone(false)
              }}
              className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-xl file:border-0 file:bg-slate-100 file:px-4 file:py-2 file:text-sm file:font-medium file:text-slate-700 hover:file:bg-slate-200"
            />
          </div>
          <div className="sm:max-w-sm">
            <label htmlFor="restore-password" className={labelClass}>
              {t.backup.restorePassword}
            </label>
            <input
              id="restore-password"
              type="password"
              autoComplete="off"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={inputClass}
            />
          </div>

          {error && (
            <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}
          {done && (
            <p role="status" className="flex gap-2 rounded-xl bg-green-50 p-3 text-sm text-green-800">
              <CircleCheck className="h-5 w-5 shrink-0" />
              {t.backup.restored}
            </p>
          )}

          <button
            type="submit"
            disabled={!file || !password || busy !== null}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-primary hover:text-primary disabled:opacity-50 sm:w-auto"
          >
            <FileUp className="h-4 w-4" />
            {busy === 'checking' ? t.backup.checking : t.backup.checkButton}
          </button>
        </form>
      ) : (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 p-4">
            <p className="text-sm font-semibold">{t.backup.previewTitle}</p>
            <p className="mt-1 text-xs text-slate-500">
              {t.backup.madeOn}: {formatDateTime(payload.exportedAt)}
            </p>
            <dl className="mt-3 grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
              {BACKUP_TABLES.filter((name) => name !== 'app_metadata').map((name) => (
                <div key={name} className="flex justify-between gap-3">
                  <dt className="text-slate-600">{t.backup.tableNames[name]}</dt>
                  <dd className="font-semibold tabular-nums">{counts?.[name]}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="flex gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            <TriangleAlert className="h-5 w-5 shrink-0" />
            <p>{t.backup.replaceWarning}</p>
          </div>

          {error && (
            <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}

          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={handleRestore}
              disabled={busy !== null}
              className="flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700 disabled:opacity-60"
            >
              <RotateCcw className="h-4 w-4" />
              {busy === 'restoring' ? t.backup.restoring : t.backup.restoreButton}
            </button>
            <button
              type="button"
              onClick={reset}
              disabled={busy !== null}
              className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              {t.backup.cancel}
            </button>
          </div>
        </div>
      )}
    </SectionCard>
  )
}
