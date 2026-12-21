// End-to-end encryption for sync.
//
// Your data is locked on THIS device before it is sent to GitHub, and only
// unlocked on your other devices. GitHub only ever sees random-looking text.
//
//   sync password --PBKDF2-SHA-256 (600,000 rounds, random salt)--> 256-bit key
//   data (JSON) --gzip--> --AES-256-GCM (random 12-byte iv)--> base64 text
//
// The password itself is never saved. The derived key is saved in IndexedDB as a
// "non-extractable" CryptoKey: the app can use it, but cannot read it out.

export const SYNC_PBKDF2_ITERATIONS = 600_000

export function toBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  }
  return btoa(binary)
}

export function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

export function randomBytes(length: number): Uint8Array<ArrayBuffer> {
  return crypto.getRandomValues(new Uint8Array(length))
}

export async function deriveSyncKey(
  password: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations = SYNC_PBKDF2_ITERATIONS,
): Promise<CryptoKey> {
  const baseKey = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, [
    'deriveKey',
  ])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false, // non-extractable
    ['encrypt', 'decrypt'],
  )
}

// A random key that never leaves this device (used to lock the GitHub token).
export function createDeviceKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}

async function pipeBytes(bytes: Uint8Array<ArrayBuffer>, stream: GenericTransformStream): Promise<Uint8Array<ArrayBuffer>> {
  const output = new Blob([bytes]).stream().pipeThrough(stream as unknown as TransformStream<Uint8Array, Uint8Array>)
  return new Uint8Array(await new Response(output).arrayBuffer())
}

const canGzip = typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined'

export type LockedBox = {
  iv: string // base64
  data: string // base64
  gzip: boolean
}

export async function lockText(key: CryptoKey, text: string): Promise<LockedBox> {
  let bytes: Uint8Array<ArrayBuffer> = new TextEncoder().encode(text)
  if (canGzip) bytes = await pipeBytes(bytes, new CompressionStream('gzip'))
  const iv = randomBytes(12)
  const locked = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes))
  return { iv: toBase64(iv), data: toBase64(locked), gzip: canGzip }
}

// Throws if the key is wrong (AES-GCM checks that nothing was changed).
export async function unlockText(key: CryptoKey, box: LockedBox): Promise<string> {
  let bytes = new Uint8Array(
    await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(box.iv) }, key, fromBase64(box.data)),
  )
  if (box.gzip) bytes = await pipeBytes(bytes, new DecompressionStream('gzip'))
  return new TextDecoder().decode(bytes)
}
