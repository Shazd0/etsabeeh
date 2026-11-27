import { initializeApp } from 'firebase/app'
import { getAuth, GoogleAuthProvider } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyB3WZzqVQ7_M5B4YQhtozrZQ20Gt3qh2h4',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'etasbeeh-26362.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'etasbeeh-26362',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'etasbeeh-26362.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '322258763345',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:322258763345:web:3d60acadd483bf075d8270',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-Q9NYW19V3F',
}

export const firebaseApp = initializeApp(firebaseConfig)
export const auth = getAuth(firebaseApp)
export const db = getFirestore(firebaseApp)
export const googleProvider = new GoogleAuthProvider()
googleProvider.setCustomParameters({ prompt: 'select_account' })
