import { useEffect, useState } from 'react'
import { MsIcon } from './MsIcon'
import { haptic } from '../haptics'
import type { AuthUser } from '../lib/auth'
import {
  beatLiveRoom,
  closeLiveRoom,
  createLiveRoom,
  joinLiveRoom,
  subscribeLiveRoom,
  type LiveMember,
  type LiveRoom,
} from '../lib/liveRoom'

type LiveRoomSheetProps = {
  open: boolean
  onClose: () => void
  user: AuthUser | null
  onSignIn: () => void
  defaultTitle?: string
  onToast: (message: string) => void
  /** When true, each local counter increment should also call reportBeat */
  onActiveChange?: (roomCode: string | null) => void
}

export function LiveRoomSheet({
  open,
  onClose,
  user,
  onSignIn,
  defaultTitle = 'Group Dhikr',
  onToast,
  onActiveChange,
}: LiveRoomSheetProps) {
  const [mode, setMode] = useState<'home' | 'room'>('home')
  const [title, setTitle] = useState(defaultTitle)
  const [joinCode, setJoinCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [room, setRoom] = useState<LiveRoom | null>(null)
  const [members, setMembers] = useState<LiveMember[]>([])

  useEffect(() => {
    if (!open) return
    setTitle(defaultTitle)
  }, [defaultTitle, open])

  useEffect(() => {
    if (!room?.code) return
    onActiveChange?.(room.code)
    const unsub = subscribeLiveRoom(room.code, setRoom, setMembers)
    return () => {
      unsub()
    }
  }, [room?.code, onActiveChange])

  if (!open) return null

  const create = async () => {
    if (!user) {
      onSignIn()
      return
    }
    setBusy(true)
    try {
      const code = await createLiveRoom(
        { uid: user.uid, name: user.displayName, photoURL: user.photoURL },
        title,
      )
      setRoom({
        code,
        title: title.trim() || 'Group Dhikr',
        hostUid: user.uid,
        total: 0,
        createdAt: Date.now(),
        active: true,
      })
      setMode('room')
      haptic('success')
      onToast(`Live room ${code} opened`)
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'Could not create room')
    } finally {
      setBusy(false)
    }
  }

  const join = async () => {
    if (!user) {
      onSignIn()
      return
    }
    setBusy(true)
    try {
      const next = await joinLiveRoom(joinCode, {
        uid: user.uid,
        name: user.displayName,
        photoURL: user.photoURL,
      })
      setRoom(next)
      setMode('room')
      haptic('success')
      onToast(`Joined room ${next.code}`)
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'Could not join room')
    } finally {
      setBusy(false)
    }
  }

  const leaveLocal = () => {
    setRoom(null)
    setMode('home')
    onActiveChange?.(null)
    onClose()
  }

  const dismiss = () => {
    if (mode === 'room') {
      setRoom(null)
      setMode('home')
      onActiveChange?.(null)
    }
    onClose()
  }

  const leaveWithoutClosing = () => {
    leaveLocal()
  }

  const closeForEveryone = async () => {
    if (!room || !user) return
    if (!window.confirm('Close this room for everyone?')) return
    try {
      await closeLiveRoom(room.code, user.uid)
    } catch {
      /* ignore */
    }
    leaveLocal()
  }

  const leave = async () => {
    if (room && user && room.hostUid === user.uid) {
      await closeForEveryone()
      return
    }
    leaveLocal()
  }

  const tapBeat = async () => {
    if (!user || !room) return
    try {
      await beatLiveRoom(room.code, user.uid, 1)
      haptic('bead')
    } catch {
      onToast('Could not sync bead — check connection')
    }
  }

  return (
    <div
      className="san-feat-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss()
      }}
    >
      <div
        className="san-feat-sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Live dhikr room"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <p className="san-label text-[var(--san-secondary)]">Majlis</p>
            <h3 className="text-lg font-semibold text-[var(--san-on-surface)]">Live Group Dhikr</h3>
            <p className="san-arabic text-sm text-[var(--san-primary)]">مجلس الذكر الجماعي</p>
          </div>
          <button type="button" className="san-coll-icon-btn" aria-label="Close" onClick={dismiss}>
            <MsIcon name="close" className="text-[18px]" />
          </button>
        </div>

        {!user ? (
          <div className="san-feat-locked">
            <MsIcon name="lock" className="text-[28px] text-[var(--san-secondary)]" />
            <p className="text-sm text-[var(--san-on-surface-variant)] text-center">
              Sign in with Google to host or join a synced gathering.
            </p>
            <button type="button" className="san-cta" onClick={onSignIn}>
              Continue with Google
            </button>
          </div>
        ) : mode === 'home' ? (
          <div className="flex flex-col gap-4">
            <div>
              <label className="block text-xs text-[var(--san-on-surface-variant)] mb-1">Room title</label>
              <input
                className="san-coll-modal-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Friday Salawat Circle"
              />
              <button type="button" className="san-cta w-full mt-2" disabled={busy} onClick={() => void create()}>
                Create live room
              </button>
            </div>
            <div className="h-px bg-[color-mix(in_srgb,var(--san-container-high)_80%,transparent)]" />
            <div>
              <label className="block text-xs text-[var(--san-on-surface-variant)] mb-1">Join with code</label>
              <input
                className="san-coll-modal-input uppercase tracking-widest"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="ABC123"
                maxLength={8}
              />
              <button
                type="button"
                className="san-coll-ghost w-full mt-2 justify-center"
                disabled={busy || joinCode.trim().length < 4}
                onClick={() => void join()}
              >
                Join room
              </button>
            </div>
          </div>
        ) : room ? (
          <div className="flex flex-col gap-3">
            <div className="san-live-total">
              <p className="text-xs text-[var(--san-secondary)] tracking-wide uppercase">Shared beads</p>
              <p className="text-4xl font-bold text-[var(--san-primary)] tracking-tight">
                {room.total.toLocaleString()}
              </p>
              <p className="text-xs text-[var(--san-on-surface-variant)] mt-1">
                {room.title} · <span className="font-mono tracking-widest text-[var(--san-secondary)]">{room.code}</span>
              </p>
              {!room.active ? (
                <p className="text-xs text-[var(--san-error)] mt-1">Room closed</p>
              ) : null}
            </div>
            <button type="button" className="san-cta" onClick={() => void tapBeat()} disabled={!room.active}>
              Count +1 for the circle
            </button>
            <div className="san-live-members">
              {members.map((m) => (
                <div key={m.uid} className="san-live-member">
                  <div className="flex items-center gap-2 min-w-0">
                    {m.photoURL ? (
                      <img src={m.photoURL} alt="" className="w-7 h-7 rounded-full object-cover" />
                    ) : (
                      <span className="w-7 h-7 rounded-full bg-[var(--san-container-high)] flex items-center justify-center">
                        <MsIcon name="person" className="text-[14px]" />
                      </span>
                    )}
                    <span className="text-sm truncate">{m.name}</span>
                    {m.uid === room.hostUid ? (
                      <span className="san-coll-badge text-[10px]">Host</span>
                    ) : null}
                  </div>
                  <span className="font-semibold text-[var(--san-primary)]">{m.count}</span>
                </div>
              ))}
            </div>
            {user.uid === room.hostUid ? (
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  className="san-cta"
                  onClick={() => void closeForEveryone()}
                >
                  Close for everyone
                </button>
                <button type="button" className="san-coll-ghost justify-center" onClick={leaveWithoutClosing}>
                  Leave without closing
                </button>
              </div>
            ) : (
              <button type="button" className="san-coll-ghost justify-center" onClick={() => void leave()}>
                Leave room
              </button>
            )}
          </div>
        ) : null}
      </div>
    </div>
  )
}
