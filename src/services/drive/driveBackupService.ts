import { db } from '../../database/db'
import {
  backupFileName,
  backupReminderStatus,
  createBackupWithKey,
  deriveKey,
  markBackupDone,
  MIN_PASSWORD_LENGTH,
  PBKDF2_ITERATIONS,
  toBase64,
} from '../backupService'
import { FinanceError } from '../errors'
import {
  DriveError,
  ensureBackupFolder,
  forgetDriveAccess,
  hasDriveAccess,
  listFiles,
  signInToDrive,
  trashFile,
  uploadFile,
  type DriveBackupFile,
} from './googleDrive'

// ============================================================
// Automatic encrypted backups to Google Drive.
//
// - You choose a backup password once. The app keeps only a key made from it
//   (a "non-extractable" CryptoKey: usable, but cannot be read out). The
//   password itself is never saved.
// - "When" uses the same setting as the backup reminder (every 1 / 7 / 30 … days).
//   When a backup is due and the app is open, it backs up by itself if Google
//   access is still valid; otherwise the banner shows a one-tap button.
// - Only the newest KEEP_FILES backups are kept; older ones go to the Drive trash.
// ============================================================

export const KEEP_FILES = 10

type DriveConfig = {
  key: CryptoKey
  salt: string
  iterations: number
  folderId?: string
}

// Stored in sync_state: stays on this device, is never backed up or synced.
async function loadConfig(): Promise<DriveConfig | null> {
  return ((await db.sync_state.get('driveBackup'))?.value as DriveConfig | undefined) ?? null
}

// ---------- status ----------

export type DriveStatus = {
  configured: boolean
  running: boolean
  lastAt: string | null
  error: DriveError['code'] | null
}
let status: DriveStatus = { configured: false, running: false, lastAt: null, error: null }
const listeners = new Set<() => void>()
function setStatus(change: Partial<DriveStatus>) {
  status = { ...status, ...change }
  for (const listener of listeners) listener()
}
export const getDriveStatus = () => status
export function subscribeDriveStatus(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

// ---------- turn on / off ----------

// Call from a tap: it opens Google's sign-in window first, then makes the first backup.
export async function enableDriveBackup(password: string, confirm: string): Promise<void> {
  if (password.length < MIN_PASSWORD_LENGTH) throw new FinanceError('PASSWORD_TOO_SHORT')
  if (password !== confirm) throw new FinanceError('PASSWORD_MISMATCH')
  await signInToDrive()
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const key = await deriveKey(password, salt, PBKDF2_ITERATIONS)
  const folderId = await ensureBackupFolder()
  await db.sync_state.put({
    key: 'driveBackup',
    value: { key, salt: toBase64(salt), iterations: PBKDF2_ITERATIONS, folderId } satisfies DriveConfig,
  })
  setStatus({ configured: true })
  await backupToDriveNow()
}

// The backups already in Google Drive stay there.
export async function disableDriveBackup(): Promise<void> {
  await db.sync_state.delete('driveBackup')
  await db.sync_state.delete('lastDriveBackupAt')
  forgetDriveAccess()
  setStatus({ configured: false, running: false, lastAt: null, error: null })
}

// ---------- back up ----------

let running: Promise<void> | null = null

// From a tap: signs in if needed. Automatic runs (no tap) never open a window.
export function backupToDriveNow(fromTap = true): Promise<void> {
  running ??= (async () => {
    setStatus({ running: true, error: null })
    try {
      const config = await loadConfig()
      if (!config) throw new DriveError('GOOGLE_ERROR', 'Google Drive backup is not set up')
      if (fromTap) await signInToDrive()
      const folderId = await ensureBackupFolder(config.folderId)
      if (folderId !== config.folderId) {
        await db.sync_state.put({ key: 'driveBackup', value: { ...config, folderId } })
      }
      const file = await createBackupWithKey(config.key, config.salt, config.iterations)
      await uploadFile(folderId, backupFileName(new Date(file.createdAt)), JSON.stringify(file))
      await markBackupDone(file.createdAt)
      await db.sync_state.put({ key: 'lastDriveBackupAt', value: file.createdAt })
      setStatus({ running: false, lastAt: file.createdAt })
      // Keep only the newest backups. A problem here does not undo the backup.
      try {
        const files = await listFiles(folderId)
        for (const old of files.slice(KEEP_FILES)) await trashFile(old.id)
      } catch (caught) {
        console.warn('Could not remove old Google Drive backups:', caught)
      }
    } catch (caught) {
      const code = caught instanceof DriveError ? caught.code : 'GOOGLE_ERROR'
      if (!(caught instanceof DriveError)) console.error('Google Drive backup failed:', caught)
      setStatus({ running: false, error: code })
      throw caught
    } finally {
      running = null
    }
  })()
  return running
}

// Is a backup due now? (same rule as the backup reminder)
export async function isDriveBackupDue(now: number): Promise<boolean> {
  if (!(await loadConfig())) return false
  return (await backupReminderStatus(now)).show
}

// Called when the app opens or comes back to the screen.
// Backs up silently only if Google access from an earlier tap is still valid.
export async function runScheduledDriveBackup(): Promise<void> {
  if (status.running || !hasDriveAccess()) return
  if (await isDriveBackupDue(Date.now())) await backupToDriveNow(false).catch(() => undefined)
}

export async function startDriveBackup(): Promise<void> {
  const config = await loadConfig()
  const last = (await db.sync_state.get('lastDriveBackupAt'))?.value
  setStatus({ configured: config !== null, lastAt: typeof last === 'string' ? last : null })
}

// ---------- restore from Drive ----------

export async function listDriveBackups(): Promise<DriveBackupFile[]> {
  await signInToDrive()
  const config = await loadConfig()
  const folderId = await ensureBackupFolder(config?.folderId)
  return listFiles(folderId)
}
