import { CircleCheck, Info, Lock, LockOpen } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useLanguage } from '../../hooks/useLanguage'
import { useLock } from '../../hooks/useLock'
import { FinanceError } from '../../services/errors'
import { assertValidPin, changePin, removePin, setPin } from '../../services/pinService'
import { setSetting } from '../../services/settingsService'
import { getErrorMessage } from '../../utils/errorMessage'
import { inputClass, labelClass } from '../../pages/Transactions/TransactionFormPage'
import { SectionCard } from '../common/SectionCard'

const AUTO_LOCK_CHOICES = [0, 1, 5, 15, 30]

type Mode = 'change' | 'remove' | null

function PinInput({
  id,
  label,
  value,
  onChange,
}: {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
}) {
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <input
        id={id}
        type="password"
        inputMode="numeric"
        autoComplete="off"
        maxLength={8}
        value={value}
        onChange={(event) => onChange(event.target.value.replace(/\D/g, ''))}
        className={inputClass}
      />
    </div>
  )
}

export function PinSettingsCard() {
  const { t } = useLanguage()
  const { pinEnabled, autoLockMinutes, markUnlocked } = useLock()
  const [mode, setMode] = useState<Mode>(null)
  const [current, setCurrent] = useState('')
  const [newPin, setNewPin] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)

  function clear() {
    setCurrent('')
    setNewPin('')
    setConfirm('')
    setError('')
  }

  async function run(action: () => Promise<void>) {
    setError('')
    setSaved(false)
    setBusy(true)
    try {
      await action()
      clear()
      setMode(null)
      setSaved(true)
    } catch (err) {
      setError(getErrorMessage(err, t))
    } finally {
      setBusy(false)
    }
  }

  function checkNewPin() {
    assertValidPin(newPin)
    if (newPin !== confirm) throw new FinanceError('PIN_MISMATCH')
  }

  function handleEnable(event: FormEvent) {
    event.preventDefault()
    void run(async () => {
      checkNewPin()
      markUnlocked() // you are here now, so do not lock right away
      await setPin(newPin)
    })
  }

  function handleChange(event: FormEvent) {
    event.preventDefault()
    void run(async () => {
      checkNewPin()
      await changePin(current, newPin)
    })
  }

  function handleRemove(event: FormEvent) {
    event.preventDefault()
    void run(() => removePin(current))
  }

  const submitClass =
    'rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60'
  const secondaryClass =
    'rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50'

  return (
    <SectionCard title={t.security.title} subtitle={t.security.subtitle}>
      <div className="space-y-5">
        {/* PIN vs encryption */}
        <div className="flex gap-3 rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">
          <Info className="h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">{t.security.pinVsEncryption}</p>
            <p className="mt-1">{t.security.pinVsEncryptionText}</p>
          </div>
        </div>

        <p
          className={`flex items-center gap-2 text-sm font-semibold ${pinEnabled ? 'text-success' : 'text-slate-500'}`}
        >
          {pinEnabled ? <Lock className="h-4 w-4" /> : <LockOpen className="h-4 w-4" />}
          {pinEnabled ? t.security.statusOn : t.security.statusOff}
        </p>

        {!pinEnabled && (
          <form onSubmit={handleEnable} className="space-y-3">
            <div className="grid gap-4 sm:grid-cols-2">
              <PinInput id="pin-new" label={t.security.newPin} value={newPin} onChange={setNewPin} />
              <PinInput id="pin-confirm" label={t.security.confirmPin} value={confirm} onChange={setConfirm} />
            </div>
            <button type="submit" disabled={busy} className={submitClass}>
              {t.security.enable}
            </button>
          </form>
        )}

        {pinEnabled && mode === null && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                clear()
                setSaved(false)
                setMode('change')
              }}
              className={secondaryClass}
            >
              {t.security.change}
            </button>
            <button
              type="button"
              onClick={() => {
                clear()
                setSaved(false)
                setMode('remove')
              }}
              className={secondaryClass}
            >
              {t.security.remove}
            </button>
          </div>
        )}

        {pinEnabled && mode === 'change' && (
          <form onSubmit={handleChange} className="space-y-3">
            <div className="grid gap-4 sm:grid-cols-3">
              <PinInput id="pin-current" label={t.security.currentPin} value={current} onChange={setCurrent} />
              <PinInput id="pin-new" label={t.security.newPin} value={newPin} onChange={setNewPin} />
              <PinInput id="pin-confirm" label={t.security.confirmPin} value={confirm} onChange={setConfirm} />
            </div>
            <div className="flex gap-2">
              <button type="submit" disabled={busy} className={submitClass}>
                {t.security.change}
              </button>
              <button
                type="button"
                onClick={() => {
                  clear()
                  setMode(null)
                }}
                className={secondaryClass}
              >
                {t.backup.cancel}
              </button>
            </div>
          </form>
        )}

        {pinEnabled && mode === 'remove' && (
          <form onSubmit={handleRemove} className="space-y-3">
            <div className="sm:max-w-xs">
              <PinInput id="pin-current" label={t.security.currentPin} value={current} onChange={setCurrent} />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
              >
                {t.security.remove}
              </button>
              <button
                type="button"
                onClick={() => {
                  clear()
                  setMode(null)
                }}
                className={secondaryClass}
              >
                {t.backup.cancel}
              </button>
            </div>
          </form>
        )}

        {error && (
          <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}
        {saved && (
          <p role="status" className="flex items-center gap-2 text-sm text-green-700">
            <CircleCheck className="h-4 w-4" />
            {t.security.saved}
          </p>
        )}

        {/* Auto lock */}
        <div className="border-t border-slate-100 pt-4">
          <label htmlFor="auto-lock" className={labelClass}>
            {t.security.autoLock}
          </label>
          <p className="mb-2 text-xs text-slate-500">{t.security.autoLockHint}</p>
          <select
            id="auto-lock"
            value={autoLockMinutes}
            disabled={!pinEnabled}
            onChange={(event) => void setSetting('autoLockMinutes', Number(event.target.value))}
            className={`${inputClass} sm:max-w-xs disabled:bg-slate-100 disabled:text-slate-400`}
          >
            {AUTO_LOCK_CHOICES.map((n) => (
              <option key={n} value={n}>
                {n === 0 ? t.security.never : t.security.minutes.replace('{n}', String(n))}
              </option>
            ))}
          </select>
        </div>
      </div>
    </SectionCard>
  )
}
