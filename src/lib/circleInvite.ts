import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore'
import QRCode from 'qrcode'
import { db } from '../firebase'
import type { Zikr } from '../types'

export type CircleInvitePayload = {
  v: 1
  name: string
  expiresAt?: number
  zikrs: Array<{
    title: string
    arabic: string
    transliteration?: string
    meaning?: string
    target: number
    unlimited?: boolean
    mode?: 'counter' | 'reader'
    fullText?: string
    category?: string
  }>
}

const INVITE_TTL_MS = 30 * 86400000

function isInviteExpired(expiresAt?: number): boolean {
  return typeof expiresAt === 'number' && expiresAt < Date.now()
}

function randomCode(len = 8): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789'
  const bytes = crypto.getRandomValues(new Uint8Array(len))
  let out = ''
  for (let i = 0; i < len; i++) out += alphabet[bytes[i]! % alphabet.length]
  return out
}

export function buildInvitePayload(
  name: string,
  items: Zikr[],
): CircleInvitePayload {
  return {
    v: 1,
    name,
    expiresAt: Date.now() + INVITE_TTL_MS,
    zikrs: items.map((z) => ({
      title: z.title,
      arabic: z.arabic,
      transliteration: z.transliteration,
      meaning: z.meaning,
      target: z.target,
      unlimited: z.unlimited,
      mode: z.mode,
      fullText: z.fullText,
      category: z.category,
    })),
  }
}

function toBase64Url(json: string): string {
  const bytes = new TextEncoder().encode(json)
  let binary = ''
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]!)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function fromBase64Url(raw: string): string {
  const b64 = raw.replace(/-/g, '+').replace(/_/g, '/')
  const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4))
  const binary = atob(b64 + pad)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return new TextDecoder().decode(bytes)
}

export function buildLocalInviteUrl(payload: CircleInvitePayload): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  const path = typeof window !== 'undefined' ? window.location.pathname : '/'
  return `${origin}${path}#invite=${toBase64Url(JSON.stringify(payload))}`
}

export function buildCloudInviteUrl(code: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  const path = typeof window !== 'undefined' ? window.location.pathname : '/'
  return `${origin}${path}?invite=${code}`
}

export async function publishCloudInvite(
  creatorUid: string,
  payload: CircleInvitePayload,
): Promise<{ code: string; url: string }> {
  const code = randomCode(8)
  const expiresAt = payload.expiresAt ?? Date.now() + INVITE_TTL_MS
  await setDoc(doc(db, 'invites', code), {
    ...payload,
    expiresAt,
    creatorUid,
    createdAt: Date.now(),
    serverCreatedAt: serverTimestamp(),
  })
  return { code, url: buildCloudInviteUrl(code) }
}

export async function fetchCloudInvite(code: string): Promise<CircleInvitePayload | null> {
  const snap = await getDoc(doc(db, 'invites', code.trim()))
  if (!snap.exists()) return null
  const d = snap.data()
  if (!d || d.v !== 1 || !Array.isArray(d.zikrs)) return null
  if (isInviteExpired(typeof d.expiresAt === 'number' ? d.expiresAt : undefined)) return null
  return {
    v: 1,
    name: String(d.name || 'Shared Circle'),
    expiresAt: typeof d.expiresAt === 'number' ? d.expiresAt : undefined,
    zikrs: d.zikrs as CircleInvitePayload['zikrs'],
  }
}

export function parseLocalInviteHash(hash: string): CircleInvitePayload | null {
  const m = hash.match(/[#&]?invite=([A-Za-z0-9_-]+)/)
  if (!m?.[1]) return null
  try {
    const json = fromBase64Url(m[1])
    const data = JSON.parse(json) as CircleInvitePayload
    if (data.v !== 1 || !Array.isArray(data.zikrs)) return null
    if (isInviteExpired(data.expiresAt)) return null
    return data
  } catch {
    return null
  }
}

export async function renderInviteQrDataUrl(url: string): Promise<string> {
  return QRCode.toDataURL(url, {
    margin: 1,
    width: 280,
    color: { dark: '#091613', light: '#d8e6e0' },
    errorCorrectionLevel: 'M',
  })
}
