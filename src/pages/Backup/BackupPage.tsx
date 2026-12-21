import { useLiveQuery } from 'dexie-react-hooks'
import { CircleCheck, Download, Eye, EyeOff, LockKeyhole, ShieldCheck, TriangleAlert } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { DriveBackupCard } from '../../components/backup/DriveBackupCard'
import { RestoreCard } from '../../components/backup/RestoreCard'
import { SectionCard } from '../../components/common/SectionCard'
import { db } from '../../database/db'
import { useLanguage } from '../../hooks/useLanguage'
import {
  backupFileName,
  createEncryptedBackup,
  markBackupDone,
  MIN_PASSWORD_LENGTH,
} from '../../services/backupService'
import { FinanceError } from '../../services/errors'
import { downloadTextFile } from '../../utils/csv'
import { getErrorMessage } from '../../utils/errorMessage'
import { inputClass, labelClass } from '../Transactions/TransactionFormPage'

export function BackupPage() {
  const { t, language } = useLanguage()
  const lastBackupAt = useLiveQuery(async () => (await db.app_metadata.get('lastBackupAt'))?.value ?? null)

  // The password lives only in this page's memory while you type.
  // It is cleared after the backup is made and is never saved.
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [working, setWorking] = useState(false)
  const [error, setError] = useState('')
  const [savedFile, setSavedFile] = useState('')
  // A backup chosen in the Google Drive list, handed to the Restore card.
  const [driveFile, setDriveFile] = useState<File | null>(null)

  const formatDateTime = (iso: string) =>
    new Date(iso).toLocaleString(language === 'km' ? 'km-KH' : 'en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
    })

  async function handleCreate(event: FormEvent) {
    event.preventDefault()
    setError('')
    setSavedFile('')
    try {
      if (password.length < MIN_PASSWORD_LENGTH) throw new FinanceError('PASSWORD_TOO_SHORT')
      if (password !== confirm) throw new FinanceError('PASSWORD_MISMATCH')
      setWorking(true)
      const file = await createEncryptedBackup(password)
      const name = backupFileName(new Date(file.createdAt))
      downloadTextFile(name, JSON.stringify(file, null, 2), 'application/json')
      await markBackupDone(file.createdAt)
      setSavedFile(name)
      setPassword('')
      setConfirm('')
    } catch (err) {
      setError(getErrorMessage(err, t))
    } finally {
      setWorking(false)
    }
  }

  const passwordType = showPassword ? 'text' : 'password'

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <SectionCard title={t.backup.exportTitle} subtitle={t.backup.exportSubtitle}>
        <form onSubmit={handleCreate} className="space-y-4">
          <p className="text-sm text-slate-600">{t.backup.whatIsSaved}</p>
          <p className="text-sm text-slate-500">
            {t.backup.lastBackup}:{' '}
            <span className="font-medium text-slate-700">
              {lastBackupAt ? formatDateTime(lastBackupAt) : t.backup.never}
            </span>
          </p>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="backup-password" className={labelClass}>
                {t.backup.password}
              </label>
              <input
                id="backup-password"
                type={passwordType}
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="backup-confirm" className={labelClass}>
                {t.backup.confirmPassword}
              </label>
              <input
                id="backup-confirm"
                type={passwordType}
                autoComplete="new-password"
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
                className={inputClass}
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-500">{t.backup.passwordHint}</p>
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="flex items-center gap-1.5 text-xs font-medium text-primary"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              {t.backup.showPassword}
            </button>
          </div>

          <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
            <TriangleAlert className="h-5 w-5 shrink-0" />
            <p>{t.backup.forgetWarning}</p>
          </div>

          {error && (
            <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}
          {savedFile && (
            <div role="status" className="flex gap-3 rounded-xl bg-green-50 p-3 text-sm text-green-800">
              <CircleCheck className="h-5 w-5 shrink-0" />
              <div>
                <p className="font-medium break-all">{t.backup.done.replace('{file}', savedFile)}</p>
                <p className="mt-1">{t.backup.whereToKeep}</p>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={working}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60 sm:w-auto"
          >
            {working ? <LockKeyhole className="h-4 w-4 animate-pulse" /> : <Download className="h-4 w-4" />}
            {working ? t.backup.working : t.backup.createButton}
          </button>
        </form>
      </SectionCard>

      <DriveBackupCard
        formatDateTime={formatDateTime}
        onRestoreFile={(picked) => {
          setDriveFile(picked)
          setTimeout(() => document.getElementById('restore-password')?.focus(), 50)
        }}
      />

      <RestoreCard key={driveFile?.name ?? 'device'} formatDateTime={formatDateTime} initialFile={driveFile} />

      <SectionCard title={t.backup.howItWorks}>
        <div className="flex gap-3 text-sm text-slate-600">
          <ShieldCheck className="h-5 w-5 shrink-0 text-success" />
          <p>{t.backup.howItWorksText}</p>
        </div>
      </SectionCard>
    </div>
  )
}
