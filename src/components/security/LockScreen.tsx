import { Languages, LockKeyhole } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { useLanguage } from '../../hooks/useLanguage'
import { verifyPin } from '../../services/pinService'

const MAX_TRIES = 5
const WAIT_SECONDS = 30

type LockScreenProps = {
  onUnlocked: () => void
}

export function LockScreen({ onUnlocked }: LockScreenProps) {
  const { t, toggleLanguage } = useLanguage()
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(false)
  const [wrongTries, setWrongTries] = useState(0)
  const [waitLeft, setWaitLeft] = useState(0)

  // Count down after too many wrong tries.
  useEffect(() => {
    if (waitLeft <= 0) return
    const timer = window.setTimeout(() => setWaitLeft((s) => s - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [waitLeft])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (waitLeft > 0 || !pin) return
    setChecking(true)
    const ok = await verifyPin(pin)
    setChecking(false)
    setPin('')
    if (ok) {
      onUnlocked()
      return
    }
    const tries = wrongTries + 1
    if (tries >= MAX_TRIES) {
      setWrongTries(0)
      setWaitLeft(WAIT_SECONDS)
      setError('')
    } else {
      setWrongTries(tries)
      setError(t.errors.pinWrong)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-navy p-4">
      <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-xl">
        <div className="flex justify-end">
          <button
            type="button"
            onClick={toggleLanguage}
            className="flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1 text-xs font-medium text-slate-600"
          >
            <Languages className="h-3.5 w-3.5" />
            {t.language.switchTo}
          </button>
        </div>
        <div className="mt-2 flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-white">
            <LockKeyhole className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-lg font-semibold">{t.security.lockedTitle}</h1>
          <p className="mt-1 text-sm text-slate-500">{t.security.enterPin}</p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-3">
          <input
            type="password"
            inputMode="numeric"
            autoComplete="off"
            autoFocus
            maxLength={8}
            aria-label={t.security.enterPin}
            value={pin}
            disabled={waitLeft > 0}
            onChange={(event) => setPin(event.target.value.replace(/\D/g, ''))}
            className="w-full rounded-xl border border-slate-300 px-4 py-3 text-center text-2xl tracking-[0.5em] outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:bg-slate-100"
          />
          {waitLeft > 0 ? (
            <p role="alert" className="text-center text-sm text-amber-700">
              {t.security.tooManyTries.replace('{s}', String(waitLeft))}
            </p>
          ) : (
            error && (
              <p role="alert" className="text-center text-sm text-red-600">
                {error}
              </p>
            )
          )}
          <button
            type="submit"
            disabled={checking || waitLeft > 0 || pin.length < 4}
            className="w-full rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
          >
            {t.security.unlock}
          </button>
        </form>

        <details className="mt-5 text-xs text-slate-500">
          <summary className="cursor-pointer text-center font-medium">{t.security.forgotTitle}</summary>
          <p className="mt-2">{t.security.forgotText}</p>
        </details>
      </div>
    </div>
  )
}
