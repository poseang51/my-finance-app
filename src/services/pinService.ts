import type { PinLockRecord } from '../database/seed'
import { FinanceError } from './errors'
import { getSetting, setSetting } from './settingsService'

// ============================================================
// PIN lock.
//
// IMPORTANT: the PIN only hides the app screen. It does NOT encrypt your data.
// The data in IndexedDB is stored as normal (unencrypted) data in this browser.
// Someone who can use this computer's browser tools could still read it.
// Real encryption is used only for backup files (see backupService.ts).
//
// The PIN itself is never saved. We save a "hash": PBKDF2-SHA-256 of the PIN
// with a random salt. To check a PIN we hash it again and compare.
// ============================================================

const PIN_ITERATIONS = 200_000
export const PIN_PATTERN = /^\d{4,8}$/

function toBase64(bytes: Uint8Array): string {
  let text = ''
  for (const byte of bytes) text += String.fromCharCode(byte)
  return btoa(text)
}

function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  const raw = atob(text)
  const bytes = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
  return bytes
}

async function hashPin(pin: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256)
  return toBase64(new Uint8Array(bits))
}

// Compare every character, so the time taken does not depend on where they differ.
function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

export function assertValidPin(pin: string): void {
  if (!PIN_PATTERN.test(pin)) throw new FinanceError('PIN_INVALID')
}

export async function verifyPin(pin: string): Promise<boolean> {
  const record = await getSetting('pinLock')
  if (!record) return true
  const hash = await hashPin(pin, fromBase64(record.salt), record.iterations)
  return sameText(hash, record.hash)
}

export async function setPin(pin: string): Promise<void> {
  assertValidPin(pin)
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const record: PinLockRecord = {
    salt: toBase64(salt),
    hash: await hashPin(pin, salt, PIN_ITERATIONS),
    iterations: PIN_ITERATIONS,
  }
  await setSetting('pinLock', record)
}

export async function changePin(currentPin: string, newPin: string): Promise<void> {
  if (!(await verifyPin(currentPin))) throw new FinanceError('PIN_WRONG')
  await setPin(newPin)
}

export async function removePin(currentPin: string): Promise<void> {
  if (!(await verifyPin(currentPin))) throw new FinanceError('PIN_WRONG')
  await setSetting('pinLock', null)
}
