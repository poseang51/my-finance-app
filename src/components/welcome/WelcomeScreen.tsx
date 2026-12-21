import { ArrowLeft, ExternalLink, Languages, Loader2, LogIn, UserPlus, Wallet } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { db } from '../../database/db'
import { useLanguage } from '../../hooks/useLanguage'
import {
  connectSync,
  hasSyncFile,
  SIGNED_OUT_KEY,
  startAutoSync,
  SyncError,
  type SyncErrorCode,
} from '../../services/sync/syncService'
import { inputClass, labelClass } from '../../pages/Transactions/TransactionFormPage'

const TOKEN_URL = 'https://github.com/settings/tokens/new?scopes=gist&description=MY%20FINANCE%20APP%20sync'

const markWelcomeDone = () => {
  localStorage.removeItem(SIGNED_OUT_KEY)
  return db.sync_state.put({ key: 'welcomeDone', value: new Date().toISOString() })
}

// "New user" or "Sign in". Signing in = your GitHub token + your sync password:
// it downloads your encrypted data from your private gist and unlocks it here.
export function WelcomeScreen() {
  const { t, toggleLanguage } = useLanguage()
  const w = t.signInScreen
  const [step, setStep] = useState<'choose' | 'token' | 'password'>('choose')
  const [token, setToken] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (caught) {
      const code: SyncErrorCode = caught instanceof SyncError ? caught.code : 'GITHUB_ERROR'
      setError(t.sync.errors[code])
    } finally {
      setBusy(false)
    }
  }

  function handleToken(event: FormEvent) {
    event.preventDefault()
    void run(async () => {
      if (await hasSyncFile(token)) setStep('password')
      else setError(w.noAccount)
    })
  }

  function handlePassword(event: FormEvent) {
    event.preventDefault()
    void run(async () => {
      localStorage.removeItem(SIGNED_OUT_KEY)
      await connectSync(token, password, null)
      await markWelcomeDone()
      void startAutoSync()
    })
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-navy p-4">
      <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl sm:p-8">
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
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary text-white shadow-lg">
            <Wallet className="h-8 w-8" />
          </div>
          <h1 className="mt-4 text-2xl font-bold">{t.app.name}</h1>
          <p className="mt-1 text-sm text-slate-500">{w.tagline}</p>
        </div>

        {step === 'choose' && (
          <div className="mt-8 space-y-3">
            <button
              type="button"
              onClick={() => void markWelcomeDone()}
              className="flex w-full items-center gap-4 rounded-2xl bg-primary p-4 text-left text-white shadow-sm transition hover:bg-blue-700"
            >
              <UserPlus className="h-6 w-6 shrink-0" />
              <span>
                <span className="block font-semibold">{w.newUser}</span>
                <span className="block text-sm text-blue-100">{w.newUserHint}</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => setStep('token')}
              className="flex w-full items-center gap-4 rounded-2xl border border-slate-200 p-4 text-left transition hover:border-primary"
            >
              <LogIn className="h-6 w-6 shrink-0 text-primary" />
              <span>
                <span className="block font-semibold">{w.signIn}</span>
                <span className="block text-sm text-slate-500">{w.signInHint}</span>
              </span>
            </button>
            <p className="pt-2 text-center text-xs text-slate-500">{w.privacy}</p>
          </div>
        )}

        {step !== 'choose' && (
          <form
            onSubmit={step === 'token' ? handleToken : handlePassword}
            className="mt-8 space-y-4"
            noValidate
          >
            {step === 'token' ? (
              <>
                <p className="text-sm text-slate-600">
                  {w.tokenHelp}{' '}
                  <a
                    href={TOKEN_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                  >
                    {t.sync.openGithub}
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </p>
                <div>
                  <label htmlFor="welcome-token" className={labelClass}>
                    {t.sync.token}
                  </label>
                  <input
                    id="welcome-token"
                    type="password"
                    autoComplete="off"
                    value={token}
                    onChange={(event) => setToken(event.target.value)}
                    placeholder="ghp_…"
                    className={inputClass}
                  />
                </div>
              </>
            ) : (
              <>
                <p className="text-sm text-slate-600">{w.passwordHelp}</p>
                <div>
                  <label htmlFor="welcome-password" className={labelClass}>
                    {t.sync.password}
                  </label>
                  <input
                    id="welcome-password"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className={inputClass}
                  />
                </div>
              </>
            )}

            {error && (
              <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy || (step === 'token' ? !token.trim() : !password)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {busy && step === 'password' ? w.signingIn : step === 'token' ? t.sync.continue : w.signIn}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setError('')
                setPassword('')
                setStep(step === 'password' ? 'token' : 'choose')
              }}
              className="flex w-full items-center justify-center gap-2 text-sm font-medium text-slate-600 hover:text-primary"
            >
              <ArrowLeft className="h-4 w-4" />
              {t.sync.back}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
