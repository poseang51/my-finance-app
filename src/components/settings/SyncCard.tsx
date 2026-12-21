import { AlertTriangle, CheckCircle2, Cloud, ExternalLink, Loader2, Lock, LogIn, LogOut, RefreshCw } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useLanguage } from '../../hooks/useLanguage'
import { useSyncStatus } from '../../hooks/useSyncStatus'
import {
  connectSync,
  countLocalTransactions,
  disconnectSync,
  hasSyncFile,
  signOutThisDevice,
  startAutoSync,
  SyncError,
  syncNow,
  type SyncErrorCode,
} from '../../services/sync/syncService'
import { inputClass, labelClass } from '../../pages/Transactions/TransactionFormPage'
import { SectionCard } from '../common/SectionCard'

// GitHub page that creates a token with only the "gist" permission.
const TOKEN_URL =
  'https://github.com/settings/tokens/new?scopes=gist&description=MY%20FINANCE%20APP%20sync'

const buttonClass =
  'flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60'
const secondaryClass =
  'flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60'

// Settings > Sync: connect this device, see the status, sync now, or turn it off.
export function SyncCard() {
  const { t, language } = useLanguage()
  const status = useSyncStatus()
  const s = t.sync

  // Connect form: step 1 = token, step 2 = password (first device or join)
  const [token, setToken] = useState('')
  const [mode, setMode] = useState<'token' | 'create' | 'join'>('token')
  const [localCount, setLocalCount] = useState(0)
  const [password, setPassword] = useState('')
  const [passwordAgain, setPasswordAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<SyncErrorCode | null>(null)
  const [done, setDone] = useState('')

  const errorText = (code: SyncErrorCode | null) => (code ? s.errors[code] : '')

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (caught) {
      setError(caught instanceof SyncError ? caught.code : 'GITHUB_ERROR')
    } finally {
      setBusy(false)
    }
  }

  function handleToken(event: FormEvent) {
    event.preventDefault()
    void run(async () => {
      const exists = await hasSyncFile(token)
      setLocalCount(await countLocalTransactions())
      setMode(exists ? 'join' : 'create')
    })
  }

  function handleConnect(event: FormEvent) {
    event.preventDefault()
    if (mode === 'join' && localCount > 0 && !window.confirm(s.confirmJoin.replace('{n}', String(localCount)))) return
    void run(async () => {
      const result = await connectSync(token, password, mode === 'create' ? passwordAgain : null)
      setDone(result === 'joined' ? s.joined : s.created)
      setToken('')
      setPassword('')
      setPasswordAgain('')
      setMode('token')
      await startAutoSync()
    })
  }

  function handleSignOut() {
    if (!window.confirm(s.confirmSignOut)) return
    void run(signOutThisDevice)
  }

  function handleDisconnect() {
    if (!window.confirm(s.confirmDisconnect)) return
    void run(async () => {
      await disconnectSync()
      setDone('')
    })
  }

  const lastSync = status.lastSyncAt
    ? new Date(status.lastSyncAt).toLocaleString(language === 'km' ? 'km-KH' : 'en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : s.never

  // ---------- connected ----------
  if (status.connected) {
    return (
      <SectionCard title={s.title} subtitle={s.subtitle}>
        <div className="space-y-4">
          {done && <p className="rounded-xl bg-green-50 p-3 text-sm text-green-800">{done}</p>}
          <div className="flex items-start gap-3 rounded-xl border border-slate-200 p-4">
            {status.syncing ? (
              <Loader2 className="h-6 w-6 shrink-0 animate-spin text-primary" />
            ) : status.error ? (
              <AlertTriangle className="h-6 w-6 shrink-0 text-amber-600" />
            ) : (
              <CheckCircle2 className="h-6 w-6 shrink-0 text-success" />
            )}
            <div className="min-w-0 text-sm">
              <p className="font-semibold">
                {status.syncing ? s.syncing : status.error ? s.problem : s.connected}
              </p>
              <p className="text-slate-500">
                {s.lastSync}: {lastSync}
              </p>
              {status.error && <p className="mt-1 text-amber-800">{errorText(status.error)}</p>}
            </div>
          </div>
          <p className="text-xs text-slate-500">{s.howItWorks}</p>
          {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{errorText(error)}</p>}
          <div className="flex flex-col gap-2 sm:flex-row">
            <button type="button" disabled={busy || status.syncing} onClick={() => void syncNow()} className={buttonClass}>
              <RefreshCw className={`h-4 w-4 ${status.syncing ? 'animate-spin' : ''}`} />
              {s.syncNow}
            </button>
            <button type="button" disabled={busy} onClick={handleDisconnect} className={secondaryClass}>
              {s.disconnect}
            </button>
            <button
              type="button"
              disabled={busy || status.syncing}
              onClick={handleSignOut}
              className={`${secondaryClass} text-red-700! hover:bg-red-50`}
            >
              <LogOut className="h-4 w-4" />
              {s.signOut}
            </button>
          </div>
        </div>
      </SectionCard>
    )
  }

  // ---------- not connected ----------
  return (
    <SectionCard title={s.title} subtitle={s.subtitle}>
      <div className="space-y-5">
        <div className="flex gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
          <Lock className="h-5 w-5 shrink-0" />
          <p>{s.privacy}</p>
        </div>

        {mode === 'token' ? (
          <form onSubmit={handleToken} className="space-y-4" noValidate>
            <p className="flex gap-2 rounded-xl border border-slate-200 p-3 text-sm text-slate-700">
              <LogIn className="h-5 w-5 shrink-0 text-primary" />
              {s.signInNote}
            </p>
            <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-600">
              <li>
                {s.step1}{' '}
                <a
                  href={TOKEN_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                >
                  {s.openGithub}
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </li>
              <li>{s.step2}</li>
              <li>{s.step3}</li>
            </ol>
            <div>
              <label htmlFor="sync-token" className={labelClass}>
                {s.token}
              </label>
              <input
                id="sync-token"
                type="password"
                autoComplete="off"
                value={token}
                onChange={(event) => setToken(event.target.value)}
                placeholder="ghp_…"
                className={inputClass}
              />
            </div>
            {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{errorText(error)}</p>}
            <button type="submit" disabled={busy || !token.trim()} className={buttonClass}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Cloud className="h-4 w-4" />}
              {s.continue}
            </button>
          </form>
        ) : (
          <form onSubmit={handleConnect} className="space-y-4" noValidate>
            <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
              {mode === 'create' ? s.firstDevice : s.joinDevice}
            </p>
            {mode === 'join' && localCount > 0 && (
              <p className="flex gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                <AlertTriangle className="h-5 w-5 shrink-0" />
                {s.replaceWarning.replace('{n}', String(localCount))}
              </p>
            )}
            <div className={`grid gap-4 ${mode === 'create' ? 'sm:grid-cols-2' : ''}`}>
              <div>
                <label htmlFor="sync-password" className={labelClass}>
                  {s.password}
                </label>
                <input
                  id="sync-password"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className={inputClass}
                />
              </div>
              {mode === 'create' && (
                <div>
                  <label htmlFor="sync-password-again" className={labelClass}>
                    {s.passwordAgain}
                  </label>
                  <input
                    id="sync-password-again"
                    type="password"
                    autoComplete="new-password"
                    value={passwordAgain}
                    onChange={(event) => setPasswordAgain(event.target.value)}
                    className={inputClass}
                  />
                </div>
              )}
            </div>
            <p className="text-xs text-slate-500">{s.passwordHint}</p>
            {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{errorText(error)}</p>}
            <div className="flex flex-col gap-2 sm:flex-row">
              <button type="submit" disabled={busy} className={buttonClass}>
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                {mode === 'create' ? s.start : s.join}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setMode('token')
                  setError(null)
                }}
                className={secondaryClass}
              >
                {s.back}
              </button>
            </div>
          </form>
        )}
      </div>
    </SectionCard>
  )
}
