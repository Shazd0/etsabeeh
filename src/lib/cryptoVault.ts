const te = new TextEncoder()
const td = new TextDecoder()

function bufToB64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf)
  let binary = ''
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]!)
  return btoa(binary)
}

function b64ToBuf(b64: string): ArrayBuffer {
  const binary = atob(b64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes.buffer
}

async function deriveKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', te.encode(passphrase), 'PBKDF2', false, [
    'deriveKey',
  ])
  const saltBuf = salt.buffer.slice(salt.byteOffset, salt.byteOffset + salt.byteLength) as ArrayBuffer
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBuf,
      iterations: 120_000,
      hash: 'SHA-256',
    },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

export type EncryptedVault = {
  v: 1
  salt: string
  iv: string
  cipher: string
}

function assertPassphrase(passphrase: string): void {
  if (passphrase.length < 8) {
    throw new Error('Passphrase must be at least 8 characters')
  }
}

export async function encryptVault(plaintext: string, passphrase: string): Promise<EncryptedVault> {
  assertPassphrase(passphrase)
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await deriveKey(passphrase, salt)
  const ivBuf = iv.buffer.slice(iv.byteOffset, iv.byteOffset + iv.byteLength) as ArrayBuffer
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: ivBuf },
    key,
    te.encode(plaintext),
  )
  return {
    v: 1,
    salt: bufToB64(salt.buffer.slice(salt.byteOffset, salt.byteOffset + salt.byteLength) as ArrayBuffer),
    iv: bufToB64(ivBuf),
    cipher: bufToB64(cipher),
  }
}

export async function decryptVault(vault: EncryptedVault, passphrase: string): Promise<string> {
  assertPassphrase(passphrase)
  const salt = new Uint8Array(b64ToBuf(vault.salt))
  const iv = new Uint8Array(b64ToBuf(vault.iv))
  const key = await deriveKey(passphrase, salt)
  const ivBuf = iv.buffer.slice(iv.byteOffset, iv.byteOffset + iv.byteLength) as ArrayBuffer
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ivBuf }, key, b64ToBuf(vault.cipher))
  return td.decode(plain)
}
