// Google Drive connection for backups. It only ever uploads ENCRYPTED backup files.
//
// Permission "drive.file": the app can only see and change the files it created itself,
// never your other files in Google Drive.
//
// Sign-in uses Google's own window (Google Identity Services). The app receives a
// short "access token" (valid about 1 hour, and only for the app's own backup files).
// It is kept in this tab's session storage, so reopening the page within the hour needs
// no new sign-in; it is gone when the tab or app is closed. The app also remembers WHICH
// Google account you used (only the email address, on this device), so next time Google
// picks that account by itself instead of asking you to choose.

// Your Google Client ID (public, not a secret). Set it in Google Cloud Console > Clients.
// It only works from the addresses allowed in Google Cloud (github.io and localhost:5173).
export const GOOGLE_CLIENT_ID: string =
  import.meta.env.VITE_GOOGLE_CLIENT_ID || '176515436479-ia6e3hkloa7sbot0bea3s5ads178f406.apps.googleusercontent.com'

const SCOPE = 'https://www.googleapis.com/auth/drive.file'
const API = 'https://www.googleapis.com/drive/v3'
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3'
export const DRIVE_FOLDER_NAME = 'MY FINANCE APP Backups'

export type DriveErrorCode = 'NO_CLIENT_ID' | 'SIGN_IN_CANCELLED' | 'SIGN_IN_NEEDED' | 'OFFLINE' | 'NO_SPACE' | 'GOOGLE_ERROR'

export class DriveError extends Error {
  readonly code: DriveErrorCode
  constructor(code: DriveErrorCode, message?: string) {
    super(message ?? code)
    this.name = 'DriveError'
    this.code = code
  }
}

// ---------- sign in ----------

type TokenResponse = { access_token?: string; expires_in?: number; error?: string }
type TokenClient = { requestAccessToken: (options?: { prompt?: string }) => void }
type GoogleOAuth = {
  initTokenClient: (config: {
    client_id: string
    scope: string
    login_hint?: string
    callback: (response: TokenResponse) => void
    error_callback?: (error: { type?: string }) => void
  }) => TokenClient
}
declare global {
  interface Window {
    google?: { accounts?: { oauth2?: GoogleOAuth } }
  }
}

let scriptLoading: Promise<void> | null = null

// Load Google's sign-in script. Call it early (when the page opens), so the
// sign-in window can open immediately when you tap the button.
export function loadGoogleSignIn(): Promise<void> {
  if (window.google?.accounts?.oauth2) return Promise.resolve()
  if (!scriptLoading) {
    scriptLoading = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = 'https://accounts.google.com/gsi/client'
      script.async = true
      script.onload = () => resolve()
      script.onerror = () => {
        scriptLoading = null
        reject(new DriveError('OFFLINE'))
      }
      document.head.appendChild(script)
    })
  }
  return scriptLoading
}

const TOKEN_KEY = 'myfinance.driveToken' // sessionStorage: this tab only
const ACCOUNT_KEY = 'myfinance.driveAccount' // localStorage: the email address of the account used

type Token = { value: string; expiresAt: number }

function loadToken(): Token | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(TOKEN_KEY) ?? 'null') as Token | null
    return saved && typeof saved.value === 'string' && saved.expiresAt > Date.now() ? saved : null
  } catch {
    return null
  }
}

function saveToken(value: Token | null) {
  token = value
  try {
    if (value) sessionStorage.setItem(TOKEN_KEY, JSON.stringify(value))
    else sessionStorage.removeItem(TOKEN_KEY)
  } catch {
    // Private mode etc.: it still works, the token just stays in memory.
  }
}

let token: Token | null = loadToken()

export function getDriveAccount(): string | null {
  return localStorage.getItem(ACCOUNT_KEY)
}

// Ask Google which account this is (allowed by the drive.file permission), to remember it.
async function rememberAccount(): Promise<void> {
  try {
    const response = await call(`${API}/about?fields=user(emailAddress)`)
    const about = (await response.json()) as { user?: { emailAddress?: string } }
    if (about.user?.emailAddress) localStorage.setItem(ACCOUNT_KEY, about.user.emailAddress)
  } catch {
    // Not important: next time Google just asks to choose the account again.
  }
}

export function hasDriveAccess(): boolean {
  return token !== null && token.expiresAt > Date.now() + 60_000
}

// Must be called from a tap/click (browsers block pop-up windows otherwise).
// The first time Google asks you to choose the account and allow access. After that it
// uses the remembered account, so the window only flashes for a moment and closes itself.
export async function signInToDrive(): Promise<void> {
  if (!GOOGLE_CLIENT_ID) throw new DriveError('NO_CLIENT_ID')
  if (hasDriveAccess()) return
  await loadGoogleSignIn()
  const oauth = window.google?.accounts?.oauth2
  if (!oauth) throw new DriveError('GOOGLE_ERROR', 'Google sign-in did not load')
  await new Promise<void>((resolve, reject) => {
    const client = oauth.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: SCOPE,
      login_hint: getDriveAccount() ?? undefined,
      callback: (response) => {
        if (response.error || !response.access_token) {
          reject(new DriveError('SIGN_IN_CANCELLED'))
          return
        }
        saveToken({ value: response.access_token, expiresAt: Date.now() + (response.expires_in ?? 3600) * 1000 })
        resolve()
      },
      error_callback: () => reject(new DriveError('SIGN_IN_CANCELLED')),
    })
    client.requestAccessToken({ prompt: '' })
  })
  if (!getDriveAccount()) await rememberAccount()
}

// Forget the access and the remembered account (when Google Drive backup is turned off).
export function forgetDriveAccess(): void {
  saveToken(null)
  localStorage.removeItem(ACCOUNT_KEY)
}

// ---------- Drive API ----------

async function call(url: string, init: RequestInit = {}): Promise<Response> {
  if (!hasDriveAccess() || !token) throw new DriveError('SIGN_IN_NEEDED')
  let response: Response
  try {
    response = await fetch(url, {
      ...init,
      cache: 'no-store',
      headers: { Authorization: `Bearer ${token.value}`, ...(init.headers ?? {}) },
    })
  } catch {
    throw new DriveError('OFFLINE')
  }
  if (response.status === 401) {
    saveToken(null)
    throw new DriveError('SIGN_IN_NEEDED')
  }
  if (response.status === 403) {
    const text = await response.text()
    throw new DriveError(text.includes('storageQuotaExceeded') ? 'NO_SPACE' : 'GOOGLE_ERROR', text)
  }
  if (!response.ok) throw new DriveError('GOOGLE_ERROR', `Google answered ${response.status}`)
  return response
}

const quote = (text: string) => `'${text.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`

// Find the backup folder (made by this app), or create it.
export async function ensureBackupFolder(knownId?: string): Promise<string> {
  if (knownId) {
    try {
      const response = await call(`${API}/files/${knownId}?fields=id,trashed`)
      const folder = (await response.json()) as { id: string; trashed?: boolean }
      if (!folder.trashed) return folder.id
    } catch (caught) {
      if (!(caught instanceof DriveError) || caught.code !== 'GOOGLE_ERROR') throw caught
    }
  }
  const q = `name = ${quote(DRIVE_FOLDER_NAME)} and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
  const found = await call(`${API}/files?q=${encodeURIComponent(q)}&fields=files(id)&spaces=drive`)
  const { files } = (await found.json()) as { files: { id: string }[] }
  if (files.length) return files[0].id
  const created = await call(`${API}/files?fields=id`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: DRIVE_FOLDER_NAME, mimeType: 'application/vnd.google-apps.folder' }),
  })
  return ((await created.json()) as { id: string }).id
}

export async function uploadFile(folderId: string, name: string, content: string): Promise<string> {
  const boundary = `mfa${crypto.randomUUID()}`
  const metadata = { name, parents: [folderId], mimeType: 'application/json' }
  const body =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\nContent-Type: application/json\r\n\r\n${content}\r\n--${boundary}--`
  const response = await call(`${UPLOAD}/files?uploadType=multipart&fields=id`, {
    method: 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body,
  })
  return ((await response.json()) as { id: string }).id
}

export type DriveBackupFile = { id: string; name: string; createdTime: string; size?: string }

// Newest first.
export async function listFiles(folderId: string): Promise<DriveBackupFile[]> {
  const q = `${quote(folderId)} in parents and trashed = false`
  const response = await call(
    `${API}/files?q=${encodeURIComponent(q)}&orderBy=createdTime desc&pageSize=100&fields=files(id,name,createdTime,size)`,
  )
  return ((await response.json()) as { files: DriveBackupFile[] }).files
}

export async function downloadFile(id: string): Promise<string> {
  return (await call(`${API}/files/${id}?alt=media`)).text()
}

// Move to the Google Drive trash (Google deletes it for good after 30 days).
export async function trashFile(id: string): Promise<void> {
  await call(`${API}/files/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ trashed: true }),
  })
}
