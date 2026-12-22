// The only place that talks to GitHub. It only ever sends the ENCRYPTED sync file.
// One private ("secret") gist holds one file: my-finance-sync.json.

const API = 'https://api.github.com'
export const SYNC_FILE_NAME = 'my-finance-sync.json'
const GIST_DESCRIPTION = 'MY FINANCE APP – encrypted sync data (do not edit)'

export type GistErrorCode = 'OFFLINE' | 'BAD_TOKEN' | 'NO_GIST_PERMISSION' | 'RATE_LIMIT' | 'GITHUB_ERROR'

export class GistError extends Error {
  readonly code: GistErrorCode
  constructor(code: GistErrorCode, message?: string) {
    super(message ?? code)
    this.name = 'GistError'
    this.code = code
  }
}

type GistFile = { filename: string; content?: string; truncated?: boolean; raw_url?: string }
type Gist = { id: string; description: string | null; files: Record<string, GistFile>; updated_at: string }

async function call<T>(token: string, path: string, init: RequestInit = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch(API + path, {
      ...init,
      cache: 'no-store', // always the newest version, never a cached copy
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      },
    })
  } catch {
    throw new GistError('OFFLINE')
  }
  if (response.status === 401) throw new GistError('BAD_TOKEN')
  if (response.status === 403 || response.status === 429) {
    const remaining = response.headers.get('x-ratelimit-remaining')
    throw new GistError(remaining === '0' ? 'RATE_LIMIT' : 'NO_GIST_PERMISSION')
  }
  if (response.status === 404 && init.method && init.method !== 'GET') throw new GistError('NO_GIST_PERMISSION')
  if (!response.ok) throw new GistError('GITHUB_ERROR', `GitHub answered ${response.status}`)
  return (await response.json()) as T
}

// Find the sync gist among your gists (null = none yet).
export async function findSyncGist(token: string): Promise<string | null> {
  for (let page = 1; page <= 10; page++) {
    const gists = await call<Gist[]>(token, `/gists?per_page=100&page=${page}`)
    const found = gists.find((gist) => SYNC_FILE_NAME in gist.files)
    if (found) return found.id
    if (gists.length < 100) return null
  }
  return null
}

// Read the sync file (null = the gist exists but has no sync file).
export async function readSyncFile(token: string, gistId: string): Promise<string | null> {
  const gist = await call<Gist>(token, `/gists/${gistId}`)
  const file = gist.files[SYNC_FILE_NAME]
  if (!file) return null
  if (!file.truncated && typeof file.content === 'string') return file.content
  // Big files (over about 1 MB) are not included in the answer: download them.
  if (!file.raw_url?.startsWith('https://gist.githubusercontent.com/')) {
    throw new GistError('GITHUB_ERROR', 'Sync file has no GitHub download address')
  }
  try {
    const response = await fetch(file.raw_url, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' })
    if (!response.ok) throw new GistError('GITHUB_ERROR', `Download failed: ${response.status}`)
    return await response.text()
  } catch (caught) {
    if (caught instanceof GistError) throw caught
    throw new GistError('OFFLINE')
  }
}

export async function createSyncGist(token: string, content: string): Promise<string> {
  const gist = await call<Gist>(token, '/gists', {
    method: 'POST',
    body: JSON.stringify({ description: GIST_DESCRIPTION, public: false, files: { [SYNC_FILE_NAME]: { content } } }),
  })
  return gist.id
}

export async function writeSyncFile(token: string, gistId: string, content: string): Promise<void> {
  await call<Gist>(token, `/gists/${gistId}`, {
    method: 'PATCH',
    body: JSON.stringify({ files: { [SYNC_FILE_NAME]: { content } } }),
  })
}
