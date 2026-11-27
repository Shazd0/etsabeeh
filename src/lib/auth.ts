import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
  getRedirectResult,
  type User,
} from 'firebase/auth'
import { auth, googleProvider } from '../firebase'

export type AuthUser = {
  uid: string
  email: string
  displayName: string
  photoURL: string
}

function mapUser(user: User | null): AuthUser | null {
  if (!user) return null
  return {
    uid: user.uid,
    email: user.email || '',
    displayName: user.displayName || user.email || 'Devotee',
    photoURL: user.photoURL || '',
  }
}

export function subscribeAuth(onChange: (user: AuthUser | null) => void): () => void {
  return onAuthStateChanged(auth, (user) => onChange(mapUser(user)))
}

export async function completeGoogleRedirect(): Promise<AuthUser | null> {
  try {
    const result = await getRedirectResult(auth)
    return mapUser(result?.user ?? null)
  } catch {
    return null
  }
}

export async function signInWithGoogle(): Promise<AuthUser> {
  try {
    const result = await signInWithPopup(auth, googleProvider)
    const mapped = mapUser(result.user)
    if (!mapped) throw new Error('Sign-in failed')
    return mapped
  } catch (error) {
    const code = (error as { code?: string })?.code || ''
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      throw new Error('Sign-in cancelled')
    }
    // Popup blocked / unsupported — fall back to redirect
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      await signInWithRedirect(auth, googleProvider)
      throw new Error('redirect')
    }
    throw error
  }
}

export async function signOutUser(): Promise<void> {
  await firebaseSignOut(auth)
}

export function getGoogleCredentialFromError(error: unknown) {
  return GoogleAuthProvider.credentialFromError(error as never)
}
