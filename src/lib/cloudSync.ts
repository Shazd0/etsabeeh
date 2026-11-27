import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { decryptVault, encryptVault, type EncryptedVault } from './cryptoVault'

const SESSION_PHRASE_KEY = 'etsabeeh_vault_phrase'

export function stashVaultPassphrase(passphrase: string): void {
  try {
    sessionStorage.setItem(SESSION_PHRASE_KEY, passphrase)
  } catch {
    /* ignore */
  }
}

export function readVaultPassphrase(): string {
  try {
    return sessionStorage.getItem(SESSION_PHRASE_KEY) || ''
  } catch {
    return ''
  }
}

export function clearVaultPassphrase(): void {
  try {
    sessionStorage.removeItem(SESSION_PHRASE_KEY)
  } catch {
    /* ignore */
  }
}

export type CloudBackupMeta = {
  updatedAt: number | null
  email?: string
}

export async function pushEncryptedBackup(
  uid: string,
  plaintextJson: string,
  passphrase: string,
  email?: string,
): Promise<void> {
  const vault = await encryptVault(plaintextJson, passphrase)
  await setDoc(
    doc(db, 'users', uid, 'vault', 'backup'),
    {
      ...vault,
      email: email || null,
      updatedAt: serverTimestamp(),
      clientUpdatedAt: Date.now(),
    },
    { merge: true },
  )
}

export async function pullEncryptedBackup(
  uid: string,
  passphrase: string,
): Promise<{ json: string; meta: CloudBackupMeta }> {
  const snap = await getDoc(doc(db, 'users', uid, 'vault', 'backup'))
  if (!snap.exists()) {
    throw new Error('No cloud backup found for this account.')
  }
  const data = snap.data() as EncryptedVault & {
    clientUpdatedAt?: number
    email?: string
  }
  if (!data.cipher || !data.salt || !data.iv) {
    throw new Error('Cloud backup is incomplete.')
  }
  const json = await decryptVault(
    { v: 1, salt: data.salt, iv: data.iv, cipher: data.cipher },
    passphrase,
  )
  return {
    json,
    meta: {
      updatedAt: typeof data.clientUpdatedAt === 'number' ? data.clientUpdatedAt : null,
      email: data.email,
    },
  }
}

export async function peekBackupMeta(uid: string): Promise<CloudBackupMeta | null> {
  const snap = await getDoc(doc(db, 'users', uid, 'vault', 'backup'))
  if (!snap.exists()) return null
  const data = snap.data() as { clientUpdatedAt?: number; email?: string }
  return {
    updatedAt: typeof data.clientUpdatedAt === 'number' ? data.clientUpdatedAt : null,
    email: data.email,
  }
}
