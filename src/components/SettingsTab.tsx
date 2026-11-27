import { useEffect, useState } from 'react'
import { MsIcon } from './MsIcon'
import type { ReminderPreferences, ThemeName } from '../types'
import { haptic, previewHapticIntensity, type HapticIntensity } from '../haptics'

type SettingsTabProps = {
  email: string
  setEmail?: (email: string) => void
  authMode: 'guest' | 'email' | 'google'
  setAuthMode?: (mode: 'guest' | 'email' | 'google') => void
  authUser?: {
    uid: string
    email: string
    displayName: string
    photoURL: string
  } | null
  onGoogleSignIn?: () => void
  onSignOut?: () => void
  authBusy?: boolean
  vaultPassphrase?: string
  setVaultPassphrase?: (v: string) => void
  onCloudBackup?: () => void
  onCloudRestore?: () => void
  cloudLastSynced?: number | null
  cloudBusy?: boolean
  streak: number
  theme: ThemeName
  setTheme: (theme: ThemeName) => void
  soundEnabled: boolean
  setSoundEnabled: (v: boolean) => void
  globalClickSoundEnabled: boolean
  setGlobalClickSoundEnabled: (v: boolean) => void
  hapticsEnabled: boolean
  setHapticsEnabled: (v: boolean) => void
  hapticIntensity: HapticIntensity
  setHapticIntensity: (v: HapticIntensity) => void
  autoAddStepMs: number
  setAutoAddStepMs: (v: number) => void
  notificationsEnabled: boolean
  reminders: ReminderPreferences
  setReminders: (updater: (current: ReminderPreferences) => ReminderPreferences) => void
  onRequestNotifications: () => void
  language: string
  setLanguage: (lang: 'en' | 'ml') => void
  isStandalone: boolean
  isInstallable: boolean
  detectedOS: 'ios' | 'android' | 'desktop'
  onInstall: () => void
  onShowInstallInstructions: () => void
  prayerMethodLabel?: string
  onExport?: () => void
  versionLabel?: string
  dailyGoal?: number
  setDailyGoal?: (goal: number) => void
}

const THEMES: Array<{
  key: ThemeName
  arabic: string
  title: string
  desc: string
}> = [
  { key: 'emerald', arabic: 'سُبْحَانَ ٱللَّٰهِ', title: 'Sacred Emerald', desc: 'Deep pine & mint glow' },
  { key: 'gold', arabic: 'ٱلْحَمْدُ لِلَّٰهِ', title: 'Celestial Gold', desc: 'Obsidian & warm amber' },
  { key: 'light', arabic: 'ٱللَّٰهُ أَكْبَرُ', title: 'Pure Pearl', desc: 'Serene moonlight cream' },
  { key: 'dark', arabic: 'لَا إِلَٰهَ إِلَّا ٱللَّٰهُ', title: 'Oud Midnight', desc: 'Velvet noir & quartz' },
]

const HAPTIC_LEVELS = [
  { key: 'subtle', label: 'Subtle' },
  { key: 'artisanal', label: 'Artisanal' },
  { key: 'resonance', label: 'Resonance' },
  { key: 'off', label: 'Off' },
] as const

export function SettingsTab({
  email,
  authMode,
  authUser = null,
  onGoogleSignIn,
  onSignOut,
  authBusy = false,
  vaultPassphrase = '',
  setVaultPassphrase,
  onCloudBackup,
  onCloudRestore,
  cloudLastSynced = null,
  cloudBusy = false,
  streak,
  theme,
  setTheme,
  soundEnabled,
  setSoundEnabled,
  globalClickSoundEnabled,
  setGlobalClickSoundEnabled,
  hapticsEnabled,
  setHapticsEnabled,
  hapticIntensity,
  setHapticIntensity,
  autoAddStepMs,
  setAutoAddStepMs,
  notificationsEnabled,
  reminders,
  setReminders,
  onRequestNotifications,
  language,
  setLanguage,
  isStandalone,
  isInstallable,
  detectedOS,
  onInstall,
  onShowInstallInstructions,
  prayerMethodLabel = 'Umm al-Qura',
  onExport,
  versionLabel = 'Etsabeeh Sanctuary · v1.0',
  dailyGoal = 1000,
  setDailyGoal,
}: SettingsTabProps) {
  const [glowOn, setGlowOn] = useState(() => {
    if (typeof document === 'undefined') return true
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem('etsabeeh_glow')
      if (saved === 'off') return false
      if (saved === 'on') return true
    }
    return document.documentElement.getAttribute('data-glow') !== 'off'
  })
  const displayHapticLevel: (typeof HAPTIC_LEVELS)[number]['key'] = !hapticsEnabled
    ? 'off'
    : hapticIntensity

  const displayName =
    authUser?.displayName ||
    (authMode === 'guest' || !email.trim() ? 'Local Devotee' : email.trim())
  const signedIn = Boolean(authUser)

  useEffect(() => {
    document.documentElement.setAttribute('data-glow', glowOn ? 'on' : 'off')
    try {
      localStorage.setItem('etsabeeh_glow', glowOn ? 'on' : 'off')
    } catch {
      /* ignore */
    }
  }, [glowOn])

  return (
    <div className="flex flex-col gap-4 w-full">
      <div className="text-center mb-1">
        <p className="san-label text-[var(--san-secondary)]">Sanctuary Customization</p>
        <h2 className="san-arabic text-xl text-[var(--san-primary)] mt-1">إعدادات الملاذ</h2>
        <p className="text-sm text-[var(--san-on-surface-variant)] mt-0.5">Sanctuary Preferences</p>
      </div>

      {/* Profile snapshot */}
      <div className="san-card flex items-center gap-3">
        {authUser?.photoURL ? (
          <img
            src={authUser.photoURL}
            alt=""
            className="w-12 h-12 rounded-full object-cover flex-shrink-0 border border-[color-mix(in_srgb,var(--san-primary)_30%,transparent)]"
          />
        ) : (
          <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-[var(--san-inverse-primary)] to-[var(--san-primary)] flex items-center justify-center flex-shrink-0">
            <MsIcon name="person" className="text-[24px] text-[var(--san-on-primary)]" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-[var(--san-on-surface)] truncate">{displayName}</p>
          <p className="text-xs text-[var(--san-on-surface-variant)] truncate">
            {signedIn
              ? authUser?.email || 'Google account'
              : theme === 'gold'
                ? 'Celestial Gold · this device'
                : theme === 'light'
                  ? 'Pure Pearl · this device'
                  : theme === 'dark'
                    ? 'Oud Midnight · this device'
                    : 'Emerald · this device only'}
          </p>
        </div>
        <span className="san-pill san-pill-secondary flex-shrink-0">
          <MsIcon name="local_fire_department" fill className="text-[14px]" />
          {streak} Day Streak
        </span>
      </div>

      {/* Theme grid */}
      <div className="san-card">
        <h3 className="san-section-title mb-1">Theme & Celestial Aura</h3>
        <p className="san-arabic text-sm text-[var(--san-secondary)] mb-3">المظهر النوراني</p>
        <div className="san-theme-grid">
          {THEMES.map((item) => (
            <button
              key={item.key}
              type="button"
              className="san-theme-card"
              data-active={theme === item.key}
              onClick={() => {
                setTheme(item.key)
                haptic('selection')
              }}
            >
              <p className="san-arabic text-sm text-[var(--san-primary)] mb-1">{item.arabic}</p>
              <p className="text-sm font-semibold text-[var(--san-on-surface)]">{item.title}</p>
              <p className="text-[11px] text-[var(--san-on-surface-variant)] mt-0.5">{item.desc}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Glow */}
      <div className="san-card">
        <div className="san-setting-row">
          <div>
            <p className="text-sm font-semibold text-[var(--san-on-surface)]">Glow & Celestial Ambiance</p>
            <p className="text-[11px] text-[var(--san-on-surface-variant)] mt-0.5">
              Subtle starlight ripples during Dhikr
            </p>
          </div>
          <button
            type="button"
            className="san-toggle"
            data-on={glowOn}
            aria-label="Glow and celestial ambiance"
            aria-pressed={glowOn}
            onClick={() => setGlowOn((v) => !v)}
          />
        </div>
      </div>

      {/* Haptics */}
      <div className="san-card">
        <div className="flex items-center gap-2 mb-2">
          <MsIcon name="vibration" className="text-[20px] text-[var(--san-primary)]" />
          <div>
            <p className="text-sm font-semibold">Tactile Bead & Haptics</p>
            <p className="san-arabic text-xs text-[var(--san-secondary)]">نبض التسابيح</p>
          </div>
        </div>
        <p className="text-[11px] text-[var(--san-on-surface-variant)] mb-2">Haptic Touch Persistence</p>
        <div className="san-segmented">
          {HAPTIC_LEVELS.map((level) => (
            <button
              key={level.key}
              type="button"
              data-active={displayHapticLevel === level.key}
              onClick={() => {
                if (level.key === 'off') {
                  setHapticsEnabled(false)
                } else {
                  setHapticsEnabled(true)
                  setHapticIntensity(level.key)
                  previewHapticIntensity(level.key)
                }
              }}
            >
              {level.label}
            </button>
          ))}
        </div>
        <p className="text-[11px] text-[var(--san-on-surface-variant)] mt-2">
          Edge swipe back · dock taps · bead clicks · milestones · toggles
        </p>
        <div className="san-setting-row mt-2">
          <div>
            <p className="text-sm font-medium">Milestone Harmonic Pulse</p>
            <p className="text-[11px] text-[var(--san-on-surface-variant)]">33 · 66 · 100 · target done</p>
          </div>
          <button
            type="button"
            className="san-toggle"
            data-on={hapticsEnabled}
            aria-label="Milestone haptic pulse"
            aria-pressed={hapticsEnabled}
            onClick={() => setHapticsEnabled(!hapticsEnabled)}
          />
        </div>
      </div>

      {/* Sound */}
      <div className="san-card">
        <h3 className="san-section-title mb-2">Sound Options</h3>
        <div className="san-setting-row">
          <p className="text-sm">Bead click chime</p>
          <button
            type="button"
            className="san-toggle"
            data-on={soundEnabled}
            aria-label="Bead click chime"
            aria-pressed={soundEnabled}
            onClick={() => setSoundEnabled(!soundEnabled)}
          />
        </div>
        <div className="san-setting-row">
          <p className="text-sm">Global UI click sounds</p>
          <button
            type="button"
            className="san-toggle"
            data-on={globalClickSoundEnabled}
            aria-label="Global UI click sounds"
            aria-pressed={globalClickSoundEnabled}
            onClick={() => setGlobalClickSoundEnabled(!globalClickSoundEnabled)}
          />
        </div>
        <div className="mt-3">
          <p className="text-xs text-[var(--san-on-surface-variant)] mb-2">Smart counter pace</p>
          <div className="san-segmented">
            {(
              [
                { label: 'Calm', value: 5000 },
                { label: 'Normal', value: 3200 },
                { label: 'Fast', value: 1800 },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                data-active={autoAddStepMs === opt.value}
                onClick={() => setAutoAddStepMs(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Language */}
      <div className="san-card">
        <h3 className="san-section-title mb-2">Language</h3>
        <div className="san-segmented">
          <button type="button" data-active={language === 'en'} onClick={() => setLanguage('en')}>
            English
          </button>
          <button type="button" data-active={language === 'ml'} onClick={() => setLanguage('ml')}>
            മലയാളം
          </button>
        </div>
      </div>

      {/* Prayer & reminders */}
      <div className="san-card">
        <h3 className="san-section-title mb-1">Prayer & Reminders</h3>
        <p className="text-[11px] text-[var(--san-on-surface-variant)] mb-3">
          Calculation method: {prayerMethodLabel}
        </p>
        <button type="button" className="san-cta mb-3" onClick={onRequestNotifications}>
          <MsIcon name="notifications_active" className="text-[20px]" />
          {notificationsEnabled ? 'In-app reminders enabled' : 'Enable in-app reminders'}
        </button>
        <p className="text-[11px] text-[var(--san-on-surface-variant)] mb-3">
          Reminders appear only while this app is open. Background and device alarms are not supported.
        </p>
        {(Object.keys(reminders) as Array<keyof ReminderPreferences>).map((key) => (
          <div key={key} className="san-setting-row">
            <p className="text-sm capitalize">{key}</p>
            <button
              type="button"
              className="san-toggle"
              data-on={reminders[key]}
              aria-label={`${key} reminder`}
              aria-pressed={reminders[key]}
              onClick={() =>
                setReminders((current) => ({
                  ...current,
                  [key]: !current[key],
                }))
              }
            />
          </div>
        ))}
      </div>

      {/* Daily goal */}
      {setDailyGoal && (
        <div className="san-card">
          <h3 className="san-section-title mb-2">Daily bead goal</h3>
          <p className="text-[11px] text-[var(--san-on-surface-variant)] mb-2">
            Home and History track progress toward this target
          </p>
          <div className="san-segmented">
            {([100, 500, 1000, 3000, 5000] as const).map((goal) => (
              <button
                key={goal}
                type="button"
                data-active={dailyGoal === goal}
                onClick={() => setDailyGoal(goal)}
              >
                {goal.toLocaleString()}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Account — Google */}
      <div className="san-card">
        <h3 className="san-section-title mb-1">Account</h3>
        <p className="san-arabic text-sm text-[var(--san-secondary)] mb-2">الحساب السحابي</p>
        <p className="text-[11px] text-[var(--san-on-surface-variant)] mb-3">
          {signedIn
            ? 'Signed in: cloud backup & live rooms available. Local copy always stays on this device.'
            : 'Signed out: progress stays on this device only. Sign in to unlock encrypted cloud backup.'}
        </p>
        {signedIn ? (
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2 text-xs text-[var(--san-primary)]">
              <MsIcon name="verified" className="text-[16px]" />
              Connected with Google
            </div>
            <button
              type="button"
              className="san-coll-ghost justify-center w-full"
              disabled={authBusy}
              onClick={() => {
                haptic('selection')
                onSignOut?.()
              }}
            >
              Sign out
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="san-google-btn"
            disabled={authBusy || !onGoogleSignIn}
            onClick={() => {
              haptic('navigation')
              onGoogleSignIn?.()
            }}
          >
            <MsIcon name="login" className="text-[18px]" />
            {authBusy ? 'Opening Google…' : 'Continue with Google'}
          </button>
        )}
      </div>

      {/* Cloud Vault */}
      <div className="san-card">
        <h3 className="san-section-title mb-1">Cloud Vault</h3>
        <p className="san-arabic text-sm text-[var(--san-secondary)] mb-2">الخزنة المشفرة</p>
        {!signedIn ? (
          <div className="san-feat-locked py-3">
            <MsIcon name="lock" className="text-[24px] text-[var(--san-secondary)]" />
            <p className="text-xs text-[var(--san-on-surface-variant)] text-center">
              Sign in with Google to encrypt and sync your sanctuary across devices.
            </p>
            <button
              type="button"
              className="san-cta"
              disabled={!onGoogleSignIn}
              onClick={() => onGoogleSignIn?.()}
            >
              Sign in to unlock
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <p className="text-[11px] text-[var(--san-on-surface-variant)]">
              Passphrase encrypts your backup (AES-GCM). Kept in session memory only — not stored on disk.
            </p>
            <input
              type="password"
              className="san-coll-modal-input"
              placeholder="Vault passphrase"
              value={vaultPassphrase}
              onChange={(e) => setVaultPassphrase?.(e.target.value)}
              autoComplete="new-password"
            />
            <div className="flex gap-2">
              <button
                type="button"
                className="san-cta flex-1"
                disabled={cloudBusy || !vaultPassphrase.trim()}
                onClick={() => onCloudBackup?.()}
              >
                {cloudBusy ? 'Working…' : 'Backup'}
              </button>
              <button
                type="button"
                className="san-coll-ghost flex-1 justify-center"
                disabled={cloudBusy || !vaultPassphrase.trim()}
                onClick={() => onCloudRestore?.()}
              >
                Restore
              </button>
            </div>
            {cloudLastSynced ? (
              <p className="text-[11px] text-[var(--san-outline)]">
                Last backup {new Date(cloudLastSynced).toLocaleString()}
              </p>
            ) : (
              <p className="text-[11px] text-[var(--san-outline)]">No cloud backup yet</p>
            )}
          </div>
        )}
      </div>

      <div className="san-card">
        <h3 className="san-section-title mb-2">Privacy & Data</h3>
        <p className="text-[11px] text-[var(--san-on-surface-variant)] mb-3">
          Your dhikr counts always save locally. Export anytime for a file backup.
        </p>
        {onExport && (
          <button
            type="button"
            className="w-full py-2.5 rounded-lg bg-[var(--san-container-high)] text-[var(--san-primary)] text-sm font-semibold border-0 cursor-pointer mb-2"
            onClick={onExport}
          >
            Export local data
          </button>
        )}
      </div>

      <div className="san-card">
        <h3 className="san-section-title mb-2">Install Etsabeeh</h3>
        {isStandalone ? (
          <p className="text-sm text-[var(--san-on-surface-variant)]">
            Running in installed app mode.
          </p>
        ) : (
          <>
            <p className="text-[11px] text-[var(--san-on-surface-variant)] mb-3">
              Install for offline access and a full-screen view. In-app reminders work while the app is open.
            </p>
            {detectedOS === 'ios' || !isInstallable ? (
              <button type="button" className="san-cta" onClick={onShowInstallInstructions}>
                How to Install
              </button>
            ) : (
              <button type="button" className="san-cta" onClick={onInstall}>
                Install Etsabeeh App
              </button>
            )}
          </>
        )}
      </div>

      <p className="text-center text-[11px] text-[var(--san-on-surface-variant)] opacity-60 py-2">
        {versionLabel}
        <br />
        by Shahzad
      </p>
    </div>
  )
}
