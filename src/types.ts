export type ThemeName = 'light' | 'dark' | 'emerald' | 'gold'
export type TabName = 'home' | 'counter' | 'library' | 'qibla' | 'history' | 'settings'
export type Category =
  | 'daily'
  | 'morning'
  | 'evening'
  | 'friday'
  | 'ramadan'
  | 'laylatul-qadr'
  | 'swalath'
  | 'dua'
  | 'mowlid'
  | 'quran'
  | 'hajj-umrah'
  | 'protection'
  | 'custom'
  | 'arafa'
export type LibraryFilter = Category | 'all' | 'favorites' | 'recent' | 'sunnimanzil'
export type ZikrMode = 'counter' | 'reader'

export interface ZikrSection {
  index: number
  arabic: string
  malayalam?: string
  english?: string
  target?: number
}

export interface Zikr {
  id: string
  title: string
  arabic: string
  transliteration: string
  meaning: string
  target: number
  count: number
  category: Category
  mode?: ZikrMode
  fullText?: string
  fullTextMl?: string
  titleMl?: string
  meaningMl?: string
  collection?: 'sunnimanzil'
  smCategory?: string
  sourcePdf?: string
  sourceHtml?: string
  sections?: ZikrSection[]
  specialDay?: 'friday' | 'ramadan' | 'laylatul-qadr'
  notes?: string
  isFavorite?: boolean
  reminderTime?: string
  customRecitationDataUrl?: string
  customRecitationName?: string
  imageSrc?: string
  unlimited?: boolean
  groupId?: string
  createdAt?: number
}

export interface RecitationEvent {
  id: string
  zikrId: string
  amount: number
  timestamp: number
  dayKey: string
}

export interface ReminderPreferences {
  morning: boolean
  fajr: boolean
  maghrib: boolean
  sleep: boolean
  friday: boolean
  ramadan: boolean
}

export interface PrayerTimings {
  fajr: string
  sunrise?: string
  dhuhr: string
  asr: string
  maghrib: string
  isha: string
}

export interface DashboardStats {
  todayTotal: number
  weeklyTotal: number
  monthlyTotal: number
  streak: number
  mostRecitedTitle: string
}

export interface SmartContext {
  isFriday: boolean
  isRamadan: boolean
  isLaylatulQadrWindow: boolean
  isLikelyLaylatulQadr: boolean
  isMorning: boolean
  isEvening: boolean
  hijriLabel: string
  hijriDay: number
  hijriMonth: number
  hijriYear: number
}
