import { useEffect, useMemo, useRef, useState } from 'react'
import { MsIcon } from './MsIcon'
import { haptic } from '../haptics'
import type { AuthUser } from '../lib/auth'
import {
  buildInvitePayload,
  buildLocalInviteUrl,
  fetchCloudInvite,
  parseLocalInviteHash,
  publishCloudInvite,
  renderInviteQrDataUrl,
  type CircleInvitePayload,
} from '../lib/circleInvite'
import type { Zikr } from '../types'

type QrInviteSheetProps = {
  open: boolean
  onClose: () => void
  mode: 'share' | 'join'
  user: AuthUser | null
  circleName?: string
  circleItems?: Zikr[]
  onImport: (payload: CircleInvitePayload) => void
  onToast: (message: string) => void
}

export function QrInviteSheet({
  open,
  onClose,
  mode,
  user,
  circleName = 'Custom Circle',
  circleItems = [],
  onImport,
  onToast,
}: QrInviteSheetProps) {
  const [qrUrl, setQrUrl] = useState('')
  const [shareLink, setShareLink] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement | null>(null)

  const payload = useMemo(
    () => (mode === 'share' ? buildInvitePayload(circleName, circleItems) : null),
    [circleItems, circleName, mode],
  )

  useEffect(() => {
    if (!open || mode !== 'share' || !payload) return
    let cancelled = false
    setQrUrl('')
    setShareLink('')
    setCode('')
    ;(async () => {
      setBusy(true)
      try {
        let url = buildLocalInviteUrl(payload)
        if (user) {
          try {
            const published = await publishCloudInvite(user.uid, payload)
            url = published.url
            if (!cancelled) setCode(published.code)
          } catch {
            /* fall back to local payload URL */
          }
        }
        const dataUrl = await renderInviteQrDataUrl(url)
        if (!cancelled) {
          setShareLink(url)
          setQrUrl(dataUrl)
        }
      } catch {
        if (!cancelled) onToast('Could not build QR invite')
      } finally {
        if (!cancelled) setBusy(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [mode, onToast, open, payload, user])

  if (!open) return null

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareLink)
      haptic('success')
      onToast('Invite link copied')
    } catch {
      onToast('Could not copy link')
    }
  }

  const joinByCode = async () => {
    setBusy(true)
    try {
      const cloud = await fetchCloudInvite(code.trim())
      if (cloud) {
        onImport(cloud)
        haptic('success')
        onClose()
        return
      }
      onToast('Invite not found — try scanning the QR instead')
    } catch {
      onToast('Could not load invite')
    } finally {
      setBusy(false)
    }
  }

  const joinFromHash = () => {
    const local = parseLocalInviteHash(window.location.hash)
    if (!local) {
      onToast('No invite in this page link')
      return
    }
    onImport(local)
    haptic('success')
    onClose()
  }

  const onPickImage = async (file: File) => {
    try {
      const BitmapDetector = (window as Window & {
        BarcodeDetector?: new (opts: { formats: string[] }) => {
          detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue: string }>>
        }
      }).BarcodeDetector
      if (!BitmapDetector) {
        onToast('QR scan from photo needs a newer browser — paste a code instead')
        return
      }
      const detector = new BitmapDetector({ formats: ['qr_code'] })
      const bmp = await createImageBitmap(file)
      const codes = await detector.detect(bmp)
      const raw = codes[0]?.rawValue
      if (!raw) {
        onToast('No QR found in that image')
        return
      }
      const url = new URL(raw, window.location.origin)
      const inviteCode = url.searchParams.get('invite')
      if (inviteCode) {
        setCode(inviteCode)
        const cloud = await fetchCloudInvite(inviteCode)
        if (cloud) {
          onImport(cloud)
          onClose()
          return
        }
      }
      if (url.hash.includes('invite=')) {
        const local = parseLocalInviteHash(url.hash)
        if (local) {
          onImport(local)
          onClose()
          return
        }
      }
      onToast('QR did not contain a valid circle invite')
    } catch {
      onToast('Could not read that QR image')
    }
  }

  return (
    <div className="san-feat-backdrop" role="presentation" onClick={onClose}>
      <div
        className="san-feat-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={mode === 'share' ? 'Share circle QR' : 'Join circle'}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <p className="san-label text-[var(--san-secondary)]">
              {mode === 'share' ? 'Invite' : 'Join'}
            </p>
            <h3 className="text-lg font-semibold">
              {mode === 'share' ? 'QR Circle Invite' : 'Join via QR / code'}
            </h3>
            <p className="san-arabic text-sm text-[var(--san-primary)]">
              {mode === 'share' ? 'دعوة للمشاركة' : 'انضمام بالرمز'}
            </p>
          </div>
          <button type="button" className="san-coll-icon-btn" aria-label="Close" onClick={onClose}>
            <MsIcon name="close" className="text-[18px]" />
          </button>
        </div>

        {mode === 'share' ? (
          <div className="flex flex-col gap-3 items-center">
            {busy && !qrUrl ? (
              <p className="text-sm text-[var(--san-on-surface-variant)]">Preparing invite…</p>
            ) : null}
            {qrUrl ? (
              <img src={qrUrl} alt="Circle invite QR" className="san-qr-img" />
            ) : null}
            {code ? (
              <p className="font-mono tracking-[0.2em] text-[var(--san-secondary)] text-sm">{code}</p>
            ) : (
              <p className="text-[11px] text-[var(--san-on-surface-variant)] text-center">
                {user
                  ? 'Short cloud code ready'
                  : 'Local QR (sign in for short codes across devices)'}
              </p>
            )}
            <div className="flex gap-2 w-full">
              <button type="button" className="san-coll-ghost flex-1 justify-center" onClick={() => void copyLink()}>
                Copy link
              </button>
              <button type="button" className="san-cta flex-1" onClick={onClose}>
                Done
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <label className="block text-xs text-[var(--san-on-surface-variant)]">Invite code</label>
            <input
              className="san-coll-modal-input font-mono tracking-wider"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="abcd1234"
            />
            <button
              type="button"
              className="san-cta"
              disabled={busy || !code.trim()}
              onClick={() => void joinByCode()}
            >
              Join with code
            </button>
            <button type="button" className="san-coll-ghost justify-center" onClick={joinFromHash}>
              Import from this page link
            </button>
            <button
              type="button"
              className="san-coll-ghost justify-center"
              onClick={() => fileRef.current?.click()}
            >
              <MsIcon name="photo_camera" className="text-[18px]" />
              Scan QR from photo
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void onPickImage(f)
              }}
            />
          </div>
        )}
      </div>
    </div>
  )
}
