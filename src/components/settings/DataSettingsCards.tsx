import { useLiveQuery } from 'dexie-react-hooks'
import { Trash2, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { useLanguage } from '../../hooks/useLanguage'
import { wipeAllData } from '../../services/backupService'
import { getSetting, setSetting } from '../../services/settingsService'
import { getErrorMessage } from '../../utils/errorMessage'
import { inputClass, labelClass } from '../../pages/Transactions/TransactionFormPage'
import { SectionCard } from '../common/SectionCard'

const REMINDER_CHOICES = [0, 7, 14, 30]

export function BackupReminderCard() {
  const { t } = useLanguage()
  const days = useLiveQuery(() => getSetting('backupReminderDays'))

  return (
    <SectionCard title={t.dataSettings.reminderTitle}>
      <label htmlFor="reminder-days" className={labelClass}>
        {t.dataSettings.reminderHint}
      </label>
      <select
        id="reminder-days"
        value={days ?? 7}
        onChange={(event) => void setSetting('backupReminderDays', Number(event.target.value))}
        className={`${inputClass} sm:max-w-xs`}
      >
        {REMINDER_CHOICES.map((n) => (
          <option key={n} value={n}>
            {n === 0 ? t.dataSettings.off : t.dataSettings.days.replace('{n}', String(n))}
          </option>
        ))}
      </select>
    </SectionCard>
  )
}

export function DeleteAllDataCard() {
  const { t } = useLanguage()
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const word = t.dataSettings.confirmWord

  async function handleDelete() {
    if (typed !== word || !window.confirm(t.dataSettings.deleteConfirm)) return
    setBusy(true)
    setError('')
    try {
      await wipeAllData()
      // Start the app again from the Dashboard with a fresh database.
      window.location.hash = '#/'
      window.location.reload()
    } catch (err) {
      setError(getErrorMessage(err, t))
      setBusy(false)
    }
  }

  return (
    <SectionCard title={t.dataSettings.dangerTitle} subtitle={t.dataSettings.dangerSubtitle} className="border-red-200!">
      <div className="space-y-4">
        <div className="flex gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <TriangleAlert className="h-5 w-5 shrink-0" />
          <p>{t.dataSettings.dangerText}</p>
        </div>
        <div className="sm:max-w-xs">
          <label htmlFor="delete-confirm" className={labelClass}>
            {t.dataSettings.typeToConfirm.replace('{word}', word)}
          </label>
          <input
            id="delete-confirm"
            autoComplete="off"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            className={inputClass}
          />
        </div>
        {error && (
          <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}
        <button
          type="button"
          onClick={handleDelete}
          disabled={typed !== word || busy}
          className="flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-50"
        >
          <Trash2 className="h-4 w-4" />
          {t.dataSettings.deleteButton}
        </button>
      </div>
    </SectionCard>
  )
}
