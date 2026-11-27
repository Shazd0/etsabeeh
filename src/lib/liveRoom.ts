import {
  collection,
  doc,
  getDoc,
  increment,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore'
import { db } from '../firebase'

export type LiveMember = {
  uid: string
  name: string
  photoURL: string
  count: number
  updatedAt: number
}

export type LiveRoom = {
  code: string
  title: string
  hostUid: string
  total: number
  createdAt: number
  active: boolean
}

function randomCode(len = 6): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let out = ''
  const bytes = crypto.getRandomValues(new Uint8Array(len))
  for (let i = 0; i < len; i++) out += alphabet[bytes[i]! % alphabet.length]
  return out
}

export async function createLiveRoom(
  host: { uid: string; name: string; photoURL: string },
  title: string,
): Promise<string> {
  const code = randomCode(6)
  const roomRef = doc(db, 'rooms', code)
  await setDoc(roomRef, {
    code,
    title: title.trim() || 'Group Dhikr',
    hostUid: host.uid,
    total: 0,
    createdAt: Date.now(),
    active: true,
    serverCreatedAt: serverTimestamp(),
  })
  await setDoc(doc(db, 'rooms', code, 'members', host.uid), {
    uid: host.uid,
    name: host.name,
    photoURL: host.photoURL || '',
    count: 0,
    updatedAt: Date.now(),
  })
  return code
}

export async function joinLiveRoom(
  code: string,
  member: { uid: string; name: string; photoURL: string },
): Promise<LiveRoom> {
  const normalized = code.trim().toUpperCase()
  const roomRef = doc(db, 'rooms', normalized)
  const snap = await getDoc(roomRef)
  if (!snap.exists()) throw new Error('Room not found.')
  const data = snap.data() as LiveRoom
  if (data.active !== true) throw new Error('This room has closed.')
  const memberRef = doc(db, 'rooms', normalized, 'members', member.uid)
  const existing = await getDoc(memberRef)
  const prevCount = existing.exists() ? Number(existing.data().count || 0) : 0
  await setDoc(
    memberRef,
    {
      uid: member.uid,
      name: member.name,
      photoURL: member.photoURL || '',
      count: prevCount,
      updatedAt: Date.now(),
    },
    { merge: true },
  )
  return { ...data, code: normalized, active: true }
}

export async function beatLiveRoom(code: string, uid: string, amount = 1): Promise<void> {
  const normalized = code.trim().toUpperCase()
  const roomRef = doc(db, 'rooms', normalized)
  const memberRef = doc(db, 'rooms', normalized, 'members', uid)
  const batch = writeBatch(db)
  batch.update(roomRef, { total: increment(amount) })
  batch.update(memberRef, { count: increment(amount), updatedAt: Date.now() })
  await batch.commit()
}

export async function closeLiveRoom(code: string, hostUid: string): Promise<void> {
  const roomRef = doc(db, 'rooms', code.trim().toUpperCase())
  const snap = await getDoc(roomRef)
  if (!snap.exists()) return
  if (snap.data().hostUid !== hostUid) throw new Error('Only the host can close this room.')
  await updateDoc(roomRef, { active: false })
}

export function subscribeLiveRoom(
  code: string,
  onRoom: (room: LiveRoom | null) => void,
  onMembers: (members: LiveMember[]) => void,
): Unsubscribe {
  const normalized = code.trim().toUpperCase()
  const unsubRoom = onSnapshot(doc(db, 'rooms', normalized), (snap) => {
    if (!snap.exists()) {
      onRoom(null)
      return
    }
    const d = snap.data()
    onRoom({
      code: normalized,
      title: String(d.title || 'Group Dhikr'),
      hostUid: String(d.hostUid || ''),
      total: Number(d.total || 0),
      createdAt: Number(d.createdAt || 0),
      active: d.active !== false,
    })
  })
  const unsubMembers = onSnapshot(collection(db, 'rooms', normalized, 'members'), (snap) => {
    const list: LiveMember[] = snap.docs.map((m) => {
      const d = m.data()
      return {
        uid: m.id,
        name: String(d.name || 'Devotee'),
        photoURL: String(d.photoURL || ''),
        count: Number(d.count || 0),
        updatedAt: Number(d.updatedAt || 0),
      }
    })
    list.sort((a, b) => b.count - a.count)
    onMembers(list)
  })
  return () => {
    unsubRoom()
    unsubMembers()
  }
}
