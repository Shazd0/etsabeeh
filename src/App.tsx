import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { createPortal } from 'react-dom'
import pdfjsWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { TRANSLATIONS, getIslamicEvent } from './translations'
import type { LangType, IslamicEvent, RecommendedZikrItem } from './translations'
import { AppHeader } from './components/AppHeader'
import { BottomDock } from './components/BottomDock'
import { HomeTab } from './components/HomeTab'
import { CounterTab } from './components/CounterTab'
import { CollectionsTab } from './components/CollectionsTab'
import { LibraryTab } from './components/LibraryTab'
import { HistoryTab } from './components/HistoryTab'
import { SettingsTab } from './components/SettingsTab'
import { QiblaTab } from './components/QiblaTab'
import { MsIcon } from './components/MsIcon'
import { PRAYER_CONVENTIONS, type PrayerConvention, type AsrSchool } from './prayerSettings'
import {
  configureHaptics,
  haptic,
  type HapticIntensity,
} from './haptics'
import { useEdgeSwipeBack } from './hooks/useEdgeSwipeBack'
import { useVolumeCount } from './hooks/useVolumeCount'
import { isVoiceCountSupported, useVoiceCount } from './hooks/useVoiceCount'
import {
  completeGoogleRedirect,
  signInWithGoogle,
  signOutUser,
  subscribeAuth,
  type AuthUser,
} from './lib/auth'
import {
  clearVaultPassphrase,
  peekBackupMeta,
  pullEncryptedBackup,
  pushEncryptedBackup,
  readVaultPassphrase,
  stashVaultPassphrase,
} from './lib/cloudSync'
import {
  fetchCloudInvite,
  parseLocalInviteHash,
  type CircleInvitePayload,
} from './lib/circleInvite'
import { LiveRoomSheet } from './components/LiveRoomSheet'
import { QrInviteSheet } from './components/QrInviteSheet'
import { beatLiveRoom } from './lib/liveRoom'
import { matchesSearch, zikrSearchHaystack } from './lib/searchNormalize'
import {
  loadSunnimanzilCatalog,
  mergeSunnimanzilProgress,
  slimZikrForStorage,
} from './lib/sunnimanzil'

type ThemeName = 'light' | 'dark' | 'emerald' | 'gold'
type TabName = 'home' | 'counter' | 'library' | 'qibla' | 'history' | 'settings'
type Category =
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
type LibraryFilter = Category | 'all' | 'favorites' | 'recent' | 'sunnimanzil'

type ZikrMode = 'counter' | 'reader'

interface ZikrSection {
  index: number
  arabic: string
  malayalam?: string
  english?: string
  target?: number
}

interface Zikr {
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

interface ZikrGroup {
  id: string
  name: string
  zikrIds: string[]
  createdAt: number
}

interface ImportPreviewItem {
  id: string
  title: string
  arabic: string
  transliteration: string
  meaning: string
  target: number
  category: Category
  mode?: ZikrMode
  fullText?: string
  unlimited?: boolean
}

interface OcrResult {
  data: {
    text: string
  }
}

interface OcrWorker {
  recognize: (file: File | Blob) => Promise<OcrResult>
  terminate: () => Promise<void>
}

interface TesseractRuntime {
  createWorker: (languages: string) => Promise<OcrWorker>
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

declare global {
  interface Window {
    Tesseract?: TesseractRuntime
  }
}

interface RecitationEvent {
  id: string
  zikrId: string
  amount: number
  timestamp: number
  dayKey: string
}

interface ReminderPreferences {
  morning: boolean
  fajr: boolean
  maghrib: boolean
  sleep: boolean
  friday: boolean
  ramadan: boolean
}

interface LastNotifyMap {
  [key: string]: string
}

interface PrayerTimings {
  fajr: string
  sunrise?: string
  dhuhr: string
  asr: string
  maghrib: string
  isha: string
}

interface Coordinates {
  latitude: number
  longitude: number
}

interface SmartContext {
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

interface DashboardStats {
  todayTotal: number
  weeklyTotal: number
  monthlyTotal: number
  streak: number
  mostRecitedTitle: string
}

interface InitialState {
  theme: ThemeName
  zikrs: Zikr[]
  zikrGroups: ZikrGroup[]
  selectedZikrId: string
  events: RecitationEvent[]
  soundEnabled: boolean
  globalClickSoundEnabled: boolean
  hapticsEnabled: boolean
  hapticIntensity: HapticIntensity
  notificationsEnabled: boolean
  reminders: ReminderPreferences
  lastNotifyMap: LastNotifyMap
  authMode: 'guest' | 'email' | 'google'
  email: string
  autoAddStepMs: number
  dailyGoal: number
  loadError: string
}

function truncateArabic(text: string, max = 120): string {
  const t = text.trim()
  return t.length <= max ? t : `${t.slice(0, max).trim()}…`
}

const STORAGE_KEY = 'etsabeeh-v1'
const AUTHORIZED_RECITER_NAME = 'My recording'

const SURAH_IKHLAS = 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ\nقُلْ هُوَ اللَّهُ أَحَدٌ\nاللَّهُ الصَّمَدُ\nلَمْ يَلِدْ وَلَمْ يُولَدْ\nوَلَمْ يَكُنْ لَهُ كُفُوًا أَحَدٌ'
const SURAH_FALAQ = 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ\nقُلْ أَعُوذُ بِرَبِّ الْفَلَقِ\nمِنْ شَرِّ مَا خَلَقَ\nوَمِنْ شَرِّ غَاسِقٍ إِذَا وَقَبَ\nوَمِنْ شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ\nوَمِنْ شَرِّ حَاسِدٍ إِذَا حَسَدَ'
const SURAH_NAS = 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ\nقُلْ أَعُوذُ بِرَبِّ النَّاسِ\nمَلِكِ النَّاسِ\nإِلَٰهِ النَّاسِ\nمِنْ شَرِّ الْوَسْوَاسِ الْخَنَّاسِ\nالَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ\nمِنَ الْجِنَّةِ وَالنَّاسِ'

const AYATUL_KURSI_FULL = "ٱللَّٰهُ لَا إِلٰهَ إِلَّا هُوَ ٱلْحَيُّ ٱلْقَيُّومُ\nلَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ\nلَهُ مَا فِي ٱلسَّمَاوَاتِ وَمَا فِي ٱلْأَرْضِ\nمَن ذَا ٱلَّذِي يَشْفَعُ عِندَهُ إِلَّا بِإِذْنِهِ\nيَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ\nوَلَا يُحِيطُونَ بِشَيْءٍ مِّنْ عِلْمِهِ إِلَّا بِمَا شَاءَ\nوَسِعَ كُرْسِيُّهُ ٱلسَّمَاوَاتِ وَٱلْأَرْضَ\nوَلَا يَئُودُهُ حِفْظُهُمَا\nوَهُوَ ٱلْعَلِيُّ ٱلْعَظِيمُ"
const SAYYIDUL_ISTIGHFAR = "اللَّهُمَّ أَنْتَ رَبِّي لَا إِلٰهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَىٰ عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ"
const LA_ILAHA_WAHDAHU = "لَا إِلٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ"
const HASBIYALLAH_ARSH = "حَسْبِيَ اللَّهُ لَا إِلٰهَ إِلَّا هُوَ، عَلَيْهِ تَوَكَّلْتُ، وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ"
const BISMILLAH_PROTECTION = "بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ"
const POST_SALAH_SALAM = "اللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ، تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ"
const DUA_AFTER_WUDU = "أَشْهَدُ أَنْ لَا إِلٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ وَأَشْهَدُ أَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُولُهُ. اللَّهُمَّ اجْعَلْنِي مِنَ التَّوَّابِينَ وَاجْعَلْنِي مِنَ الْمُتَطَهِّرِينَ"

/** Legacy PDF-page placeholders removed in favor of real Wird al-Latif entries. */
const DEPRECATED_ZIKR_IDS = new Set([
  ...Array.from({ length: 12 }, (_, index) => `wird-latif-pdf-page-${`${index + 1}`.padStart(2, '0')}`),
  'wird-latif-morning-quls',
  'wird-latif-evening-quls',
])
const DEPRECATED_ZIKR_GROUP_IDS = new Set(['group-wird-latif-complete-pdf'])

const BASE_ZIKR_LIST: Zikr[] = [
  // Daily Adhkar
  { id: 'subhanallah', title: 'SubhanAllah', arabic: 'سُبْحَانَ ٱللَّٰهِ', transliteration: 'SubhanAllah', meaning: 'Glory be to Allah', target: 100, count: 0, category: 'daily' },
  { id: 'alhamdulillah', title: 'Alhamdulillah', arabic: 'ٱلْحَمْدُ لِلَّٰهِ', transliteration: 'Alhamdulillah', meaning: 'All praise belongs to Allah', target: 100, count: 0, category: 'daily' },
  { id: 'allahu-akbar', title: 'Allahu Akbar', arabic: 'ٱللَّٰهُ أَكْبَرُ', transliteration: 'Allahu Akbar', meaning: 'Allah is the Greatest', target: 100, count: 0, category: 'daily' },
  { id: 'astaghfirullah', title: 'Astaghfirullah', arabic: 'أَسْتَغْفِرُ ٱللَّٰهَ', transliteration: 'Astaghfirullah', meaning: 'I seek forgiveness from Allah', target: 100, count: 0, category: 'daily' },
  { id: 'la-ilaha-illallah', title: 'La ilaha illallah', arabic: 'لَا إِلٰهَ إِلَّا ٱللَّٰهُ', transliteration: 'La ilaha illallah', meaning: 'None has the right to be worshipped except Allah', target: 100, count: 0, category: 'daily' },
  { id: 'subhanallah-wabihamdihi', title: 'SubhanAllahi wa bihamdihi', arabic: 'سُبْحَانَ ٱللَّٰهِ وَبِحَمْدِهِ', transliteration: 'SubhanAllahi wa bihamdihi', meaning: 'Glory and praise be to Allah', target: 100, count: 0, category: 'daily' },
  { id: 'la-hawla', title: 'La hawla wa la quwwata', arabic: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِٱللَّٰهِ', transliteration: 'La hawla wa la quwwata illa billah', meaning: 'There is no might nor power except with Allah', target: 100, count: 0, category: 'daily' },
  { id: 'hasbi-allah', title: 'HasbiAllahu wa ni\'mal wakeel', arabic: 'حَسْبِيَ ٱللَّٰهُ وَنِعْمَ ٱلْوَكِيلُ', transliteration: 'HasbiAllahu wa ni\'mal wakeel', meaning: 'Allah is Sufficient for me, and He is the Best Disposer of affairs', target: 100, count: 0, category: 'daily' },
  // Swalath (Salutations upon the Prophet)
  { id: 'durood', title: 'Durood / Swalath', arabic: 'اللَّهُمَّ صَلِّ عَلَىٰ مُحَمَّدٍ', transliteration: 'Allahumma salli ala Muhammad', meaning: 'O Allah, send blessings upon Muhammad', target: 100, count: 0, category: 'swalath', specialDay: 'friday' },
  { id: 'durood-ibrahimi', title: 'Durood Ibrahimi', arabic: 'اللَّهُمَّ صَلِّ عَلَىٰ مُحَمَّدٍ وَعَلَىٰ آلِ مُحَمَّدٍ كَمَا صَلَّيْتَ عَلَىٰ إِبْرَاهِيمَ وَعَلَىٰ آلِ إِبْرَاهِيمَ', transliteration: 'Allahumma salli ala Muhammadin wa ala aali Muhammad, kama sallaita ala Ibrahima wa ala aali Ibrahim', meaning: 'O Allah, send blessings upon Muhammad and the family of Muhammad, as You blessed Ibrahim and the family of Ibrahim', target: 33, count: 0, category: 'swalath' },
  { id: 'swalath-nariya', title: 'Swalath Nariya (Tafreeji)', arabic: 'اللَّهُمَّ صَلِّ صَلَاةً كَامِلَةً وَسَلِّمْ سَلَامًا تَامًّا عَلَى سَيِّدِنَا مُحَمَّدٍ الَّذِي تَنْحَلُّ بِهِ الْعُقَدُ', transliteration: 'Allahumma salli salaatan kaamilatan wa sallim salaaman taamman ala sayyidina Muhammad', meaning: 'O Allah, bestow complete blessings and perfect peace upon our master Muhammad, by whom difficulties are resolved', target: 100, count: 0, category: 'swalath' },
  { id: 'swalath-fatih', title: 'Swalath al-Fatih', arabic: 'اللَّهُمَّ صَلِّ عَلَى سَيِّدِنَا مُحَمَّدٍ الْفَاتِحِ لِمَا أُغْلِقَ', transliteration: 'Allahumma salli ala sayyidina Muhammadil faatihi lima ughliq', meaning: 'O Allah, send blessings upon our master Muhammad, the opener of what was closed', target: 100, count: 0, category: 'swalath' },
  // Morning Adhkar
  { id: 'morning-dhikr', title: 'Morning Adhkar Set', arabic: 'أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّٰهِ', transliteration: 'Asbahna wa asbahal mulku lillah', meaning: 'Full morning adhkar compilation — read through once', target: 1, count: 0, category: 'morning', mode: 'reader', fullText: 'أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّٰهِ وَالْحَمْدُ لِلَّٰهِ\nلَا إِلٰهَ إِلَّا اللَّٰهُ وَحْدَهُ لَا شَرِيكَ لَهُ\nلَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ\n\nرَبِّ أَسْأَلُكَ خَيْرَ مَا فِي هٰذَا الْيَوْمِ وَخَيْرَ مَا بَعْدَهُ\nوَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِي هٰذَا الْيَوْمِ وَشَرِّ مَا بَعْدَهُ\n\nاللَّهُمَّ بِكَ أَصْبَحْنَا وَبِكَ أَمْسَيْنَا\nوَبِكَ نَحْيَا وَبِكَ نَمُوتُ وَإِلَيْكَ النُّشُورُ\n\nاللَّهُمَّ أَنْتَ رَبِّي لَا إِلٰهَ إِلَّا أَنْتَ\nخَلَقْتَنِي وَأَنَا عَبْدُكَ\nوَأَنَا عَلَىٰ عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ\nأَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ\nأَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ وَأَبُوءُ بِذَنْبِي\nفَاغْفِرْ لِي فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ' },
  { id: 'morning-sayyidul', title: 'Sayyidul Istighfar (Morning)', arabic: SAYYIDUL_ISTIGHFAR, transliteration: 'Allahumma anta Rabbi la ilaha illa Anta, khalaqtani wa ana abduk...', meaning: 'Master of seeking forgiveness — authentic morning & evening dhikr (Bukhari)', target: 1, count: 0, category: 'morning', mode: 'reader', fullText: SAYYIDUL_ISTIGHFAR, notes: 'Sunnah morning/evening. Bukhari.' },
  { id: 'morning-ayatul-kursi', title: 'Ayat al-Kursi (Morning)', arabic: AYATUL_KURSI_FULL, transliteration: 'Allahu la ilaha illa Huwal Hayyul Qayyum...', meaning: 'Ayat al-Kursi — protection until evening if recited in the morning', target: 1, count: 0, category: 'morning', mode: 'reader', fullText: AYATUL_KURSI_FULL, notes: 'Hisn al-Muslim morning.' },
  // Evening Adhkar
  { id: 'evening-dhikr', title: 'Evening Adhkar Set', arabic: 'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّٰهِ', transliteration: 'Amsayna wa amsal mulku lillah', meaning: 'Full evening adhkar compilation — read through once', target: 1, count: 0, category: 'evening', mode: 'reader', fullText: 'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّٰهِ وَالْحَمْدُ لِلَّٰهِ\nلَا إِلٰهَ إِلَّا اللَّٰهُ وَحْدَهُ لَا شَرِيكَ لَهُ\nلَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ\n\nرَبِّ أَسْأَلُكَ خَيْرَ مَا فِي هٰذِهِ اللَّيْلَةِ وَخَيْرَ مَا بَعْدَهَا\nوَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِي هٰذِهِ اللَّيْلَةِ وَشَرِّ مَا بَعْدَهَا\n\nاللَّهُمَّ بِكَ أَمْسَيْنَا وَبِكَ أَصْبَحْنَا\nوَبِكَ نَحْيَا وَبِكَ نَمُوتُ وَإِلَيْكَ الْمَصِيرُ' },
  { id: 'evening-muawwidhat', title: 'Three Quls (Evening)', arabic: 'قُلْ هُوَ ٱللَّٰهُ أَحَدٌ / قُلْ أَعُوذُ بِرَبِّ ٱلْفَلَقِ / قُلْ أَعُوذُ بِرَبِّ ٱلنَّاسِ', transliteration: 'Qul Huwa Allahu Ahad / Qul Audhu bi Rabbil Falaq / Qul Audhu bi Rabbin Nas', meaning: 'Surah Ikhlas, Surah Falaq, Surah Nas – read 3 times each', target: 3, count: 0, category: 'evening' },
  // Dua Collection
  { id: 'dua-before-sleep', title: 'Dua Before Sleep', arabic: 'بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا', transliteration: 'Bismika Allahumma amootu wa ahya', meaning: 'In Your name, O Allah, I die and I live', target: 1, count: 0, category: 'dua', mode: 'reader' },
  { id: 'dua-after-wudu', title: 'Dua After Wudu', arabic: DUA_AFTER_WUDU, transliteration: 'Ash-hadu an la ilaha illallahu wahdahu la sharika lah, wa ash-hadu anna Muhammadan abduhu wa rasuluh. Allahumma ij\'alni minat-tawwabeena waj\'alni minal-mutatahhireen', meaning: 'I testify that none has the right to be worshipped except Allah alone, without partner, and Muhammad is His slave and Messenger. O Allah, make me among the repentant and the purified.', target: 1, count: 0, category: 'dua', mode: 'reader', fullText: DUA_AFTER_WUDU },
  { id: 'dua-entering-masjid', title: 'Dua Entering Masjid', arabic: 'اللَّهُمَّ افْتَحْ لِي أَبْوَابَ رَحْمَتِكَ', transliteration: 'Allahumma iftah li abwaba rahmatik', meaning: 'O Allah, open for me the doors of Your mercy', target: 1, count: 0, category: 'dua', mode: 'reader' },
  { id: 'dua-leaving-masjid', title: 'Dua Leaving Masjid', arabic: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ مِنْ فَضْلِكَ', transliteration: 'Allahumma inni as-aluka min fadlik', meaning: 'O Allah, I ask You from Your bounty', target: 1, count: 0, category: 'dua', mode: 'reader' },
  { id: 'dua-before-eating', title: 'Dua Before Eating', arabic: 'بِسْمِ ٱللَّٰهِ', transliteration: 'Bismillah', meaning: 'In the name of Allah', target: 1, count: 0, category: 'dua', mode: 'reader' },
  { id: 'dua-after-eating', title: 'Dua After Eating', arabic: 'الْحَمْدُ لِلَّٰهِ الَّذِي أَطْعَمَنَا وَسَقَانَا وَجَعَلَنَا مُسْلِمِينَ', transliteration: 'Alhamdu lillahil ladhi at\'amana wa saqana wa ja\'alana Muslimin', meaning: 'All praise is to Allah who fed us, gave us drink, and made us Muslims', target: 1, count: 0, category: 'dua', mode: 'reader' },
  { id: 'dua-rain', title: 'Dua When It Rains', arabic: 'اللَّهُمَّ صَيِّبًا نَافِعًا', transliteration: 'Allahumma sayyiban nafi\'an', meaning: 'O Allah, let it be a beneficial rain', target: 1, count: 0, category: 'dua', mode: 'reader' },
  { id: 'dua-travel', title: 'Dua for Travel', arabic: 'سُبْحَانَ الَّذِي سَخَّرَ لَنَا هَذَا وَمَا كُنَّا لَهُ مُقْرِنِينَ', transliteration: 'Subhanal ladhi sakhkhara lana hadha wa ma kunna lahu muqrinin', meaning: 'Glory be to Him who has subjected this to us, for we could never have done it by ourselves', target: 1, count: 0, category: 'dua', mode: 'reader' },
  { id: 'dua-qunut', title: 'Dua Qunut (Witr)', arabic: 'اللَّهُمَّ اهْدِنِي فِيمَنْ هَدَيْتَ وَعَافِنِي فِيمَنْ عَافَيْتَ وَتَوَلَّنِي فِيمَنْ تَوَلَّيْتَ وَبَارِكْ لِي فِيمَا أَعْطَيْتَ وَقِنِي شَرَّ مَا قَضَيْتَ فَإِنَّكَ تَقْضِي وَلَا يُقْضَىٰ عَلَيْكَ وَإِنَّهُ لَا يَذِلُّ مَنْ وَالَيْتَ تَبَارَكْتَ رَبَّنَا وَتَعَالَيْتَ', transliteration: 'Allahumma ihdini fiman hadayt, wa aafini fiman aafayt, wa tawallani fiman tawallayt, wa barik li fima a\'tayt, wa qini sharra ma qadayt...', meaning: 'O Allah, guide me among those You have guided, pardon me among those You have pardoned, befriend me among those You have befriended, bless me in what You have granted...', target: 1, count: 0, category: 'dua', mode: 'reader', fullText: 'اللَّهُمَّ اهْدِنِي فِيمَنْ هَدَيْتَ\nوَعَافِنِي فِيمَنْ عَافَيْتَ\nوَتَوَلَّنِي فِيمَنْ تَوَلَّيْتَ\nوَبَارِكْ لِي فِيمَا أَعْطَيْتَ\nوَقِنِي شَرَّ مَا قَضَيْتَ\nفَإِنَّكَ تَقْضِي وَلَا يُقْضَىٰ عَلَيْكَ\nوَإِنَّهُ لَا يَذِلُّ مَنْ وَالَيْتَ\nتَبَارَكْتَ رَبَّنَا وَتَعَالَيْتَ' },
  // Mowlid / Seera
  { id: 'mowlid-swalath-1', title: 'Mowlid Swalath', arabic: 'اللَّهُمَّ صَلِّ وَسَلِّمْ وَبَارِكْ عَلَى سَيِّدِنَا مُحَمَّدٍ وَعَلَى آلِهِ', transliteration: 'Allahumma salli wa sallim wa barik ala sayyidina Muhammadin wa ala aalih', meaning: 'O Allah, send blessings, peace, and grace upon our master Muhammad and his family', target: 100, count: 0, category: 'mowlid' },
  { id: 'mowlid-ya-nabi', title: 'Ya Nabi Salam Alayka', arabic: 'يَا نَبِيُّ سَلَامٌ عَلَيْكَ يَا رَسُولَ سَلَامٌ عَلَيْكَ', transliteration: 'Ya Nabi salam alayka, Ya Rasul salam alayka', meaning: 'O Prophet, peace be upon you. O Messenger, peace be upon you.', target: 100, count: 0, category: 'mowlid' },
  // Quran Adhkar
  { id: 'quran-ayatul-kursi', title: 'Ayat al-Kursi (Full)', arabic: AYATUL_KURSI_FULL, transliteration: 'Allahu la ilaha illa Huwal Hayyul Qayyum...', meaning: 'Allah! There is no god but He, the Living, the Self-Subsisting. Neither slumber nor sleep overtakes Him.', target: 1, count: 0, category: 'quran', mode: 'reader', fullText: AYATUL_KURSI_FULL },
  { id: 'quran-last-2-baqarah', title: 'Last 2 Ayat of Al-Baqarah', arabic: 'آمَنَ الرَّسُولُ بِمَا أُنْزِلَ إِلَيْهِ مِنْ رَبِّهِ وَالْمُؤْمِنُونَ', transliteration: 'Amanar Rasulu bima unzila ilayhi min Rabbihi...', meaning: 'The Messenger believes in what was revealed to him from his Lord, and (so do) the believers.', target: 1, count: 0, category: 'quran', mode: 'reader', fullText: 'آمَنَ الرَّسُولُ بِمَا أُنْزِلَ إِلَيْهِ مِنْ رَبِّهِ وَالْمُؤْمِنُونَ\nكُلٌّ آمَنَ بِاللَّهِ وَمَلَائِكَتِهِ وَكُتُبِهِ وَرُسُلِهِ\nلَا نُفَرِّقُ بَيْنَ أَحَدٍ مِنْ رُسُلِهِ\nوَقَالُوا سَمِعْنَا وَأَطَعْنَا غُفْرَانَكَ رَبَّنَا وَإِلَيْكَ الْمَصِيرُ\n\nلَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا\nلَهَا مَا كَسَبَتْ وَعَلَيْهَا مَا اكْتَسَبَتْ\nرَبَّنَا لَا تُؤَاخِذْنَا إِنْ نَسِينَا أَوْ أَخْطَأْنَا\nرَبَّنَا وَلَا تَحْمِلْ عَلَيْنَا إِصْرًا كَمَا حَمَلْتَهُ عَلَى الَّذِينَ مِنْ قَبْلِنَا\nرَبَّنَا وَلَا تُحَمِّلْنَا مَا لَا طَاقَةَ لَنَا بِهِ\nوَاعْفُ عَنَّا وَاغْفِرْ لَنَا وَارْحَمْنَا\nأَنْتَ مَوْلَانَا فَانْصُرْنَا عَلَى الْقَوْمِ الْكَافِرِينَ' },
  { id: 'quran-surah-yasin', title: 'Surah Yasin', arabic: 'يسٓ ۞ وَالْقُرْآنِ الْحَكِيمِ', transliteration: 'Ya-Sin. Wal-Qur\'anil-Hakeem', meaning: 'Mark complete after reciting Surah Yasin from your Mushaf.', target: 1, count: 0, category: 'quran', mode: 'reader', fullText: 'يسٓ\nوَالْقُرْآنِ الْحَكِيمِ\nإِنَّكَ لَمِنَ الْمُرْسَلِينَ\nعَلَىٰ صِرَاطٍ مُسْتَقِيمٍ\nتَنْزِيلَ الْعَزِيزِ الرَّحِيمِ\n\n— Recite the full surah from your Mushaf, then mark complete.' },
  { id: 'quran-surah-mulk', title: 'Surah Al-Mulk', arabic: 'تَبَارَكَ الَّذِي بِيَدِهِ الْمُلْكُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ', transliteration: 'Tabarakal ladhi biyadihil mulku wa huwa ala kulli shay\'in qadir', meaning: 'Nightly recitation — mark complete after reading the full surah from your Mushaf.', target: 1, count: 0, category: 'quran', mode: 'reader', fullText: 'تَبَارَكَ الَّذِي بِيَدِهِ الْمُلْكُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ\nالَّذِي خَلَقَ الْمَوْتَ وَالْحَيَاةَ لِيَبْلُوَكُمْ أَيُّكُمْ أَحْسَنُ عَمَلًا ۚ وَهُوَ الْعَزِيزُ الْغَفُورُ\n\n— Recite the full surah from your Mushaf, then mark complete.' },
  { id: 'quran-surah-waqiah', title: 'Surah Al-Waqi\'ah', arabic: 'إِذَا وَقَعَتِ الْوَاقِعَةُ', transliteration: 'Idha waqa\'atil waqi\'ah', meaning: 'Mark complete after reciting Surah Al-Waqi\'ah from your Mushaf.', target: 1, count: 0, category: 'quran', mode: 'reader', fullText: 'إِذَا وَقَعَتِ الْوَاقِعَةُ\nلَيْسَ لِوَقْعَتِهَا كَاذِبَةٌ\nخَافِضَةٌ رَافِعَةٌ\n\n— Recite the full surah from your Mushaf, then mark complete.' },
  // Protection
  { id: 'protect-3-quls', title: 'Three Qul Surahs', arabic: 'قُلْ هُوَ ٱللَّٰهُ أَحَدٌ / قُلْ أَعُوذُ بِرَبِّ ٱلْفَلَقِ / قُلْ أَعُوذُ بِرَبِّ ٱلنَّاسِ', transliteration: 'Qul Huwa Allahu Ahad / Qul A\'udhu bi Rabbil Falaq / Qul A\'udhu bi Rabbin Nas', meaning: 'Surah Ikhlas, Falaq, Nas – blow on palms and wipe body 3 times', target: 3, count: 0, category: 'protection' },
  { id: 'protect-bismillah', title: 'Bismillah Protection', arabic: BISMILLAH_PROTECTION, transliteration: 'Bismillahil ladhi la yadurru ma\'a ismihi shay\'un fil ardi wa la fis sama\', wa Huwas-Sami\'ul-Aleem', meaning: 'In the name of Allah, with Whose name nothing on earth or in heaven can harm, and He is the All-Hearing, All-Knowing.', target: 3, count: 0, category: 'protection', notes: 'Morning & evening ×3 (Abu Dawud, Tirmidhi).' },
  // Friday
  { id: 'friday-durood', title: 'Friday Durood', arabic: 'اللَّهُمَّ صَلِّ عَلَىٰ مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ', transliteration: 'Allahumma salli ala Muhammadin wa ala aali Muhammad', meaning: 'O Allah, send blessings on Muhammad and the family of Muhammad', target: 200, count: 0, category: 'friday', specialDay: 'friday' },
  { id: 'friday-kahf', title: 'Surah Al-Kahf', arabic: 'الْحَمْدُ لِلَّهِ الَّذِي أَنْزَلَ عَلَىٰ عَبْدِهِ الْكِتَابَ وَلَمْ يَجْعَلْ لَهُ عِوَجًا', transliteration: 'Alhamdu lillahil ladhi anzala ala abdihil kitaba wa lam yajal lahu iwaja', meaning: 'Friday recitation — mark complete after reading Surah Al-Kahf from your Mushaf.', target: 1, count: 0, category: 'friday', specialDay: 'friday', mode: 'reader', fullText: 'الْحَمْدُ لِلَّهِ الَّذِي أَنْزَلَ عَلَىٰ عَبْدِهِ الْكِتَابَ وَلَمْ يَجْعَلْ لَهُ عِوَجًا\nقَيِّمًا لِيُنْذِرَ بَأْسًا شَدِيدًا مِنْ لَدُنْهُ وَيُبَشِّرَ الْمُؤْمِنِينَ\n\n— Recite the full surah from your Mushaf every Friday, then mark complete.' },
  { id: 'arafa-dhikr-1', title: 'Day of Arafa Dhikr', arabic: 'لَا إِلٰهَ إِلَّا ٱللَّٰهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ ٱلْمُلْكُ وَلَهُ ٱلْحَمْدُ، وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ', transliteration: 'La ilaha illallahu wahdahu la sharika lahu, lahul-mulku wa lahul-hamdu, wa huwa \'ala kulli shay\'in qadir', meaning: 'There is no deity but Allah alone, who has no partner. His is the dominion and His is the praise, and He is Able to do all things.', target: 1000, count: 0, category: 'arafa' },
  { id: 'arafa-dhikr-2', title: 'Surah Al-Ikhlas', arabic: 'قُلْ هُوَ ٱللَّٰهُ أَحَدٌ ۞ ٱللَّٰهُ ٱلصَّمَدُ ۞ لَمْ يَلِدْ وَلَمْ يُولَدْ ۞ وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ', transliteration: 'Qul Huwallahu Ahad, Allahus-Samad, Lam yalid wa lam yulad, Wa lam yakul-lahu kufuwan ahad', meaning: 'Say, "He is Allah, [who is] One. Allah, the Eternal Refuge. He neither begets nor is born. Nor is there to Him any equivalent."', target: 100, count: 0, category: 'arafa' },
  { id: 'arafa-dhikr-3', title: 'Salawat Ibrahimiyyah', arabic: 'اللَّهُمَّ صَلِّ عَلَىٰ سَيِّدِنَا مُحَمَّدٍ وَعَلَىٰ آلِ سَيِّدِنَا مُحَمَّدٍ كَمَا صَلَّيْتَ عَلَىٰ سَيِّدِنَا إِبْرَاهِيمَ وَعَلَىٰ آلِ سَيِّدِنَا إِبْرَاهِيمَ وَبَارِكْ عَلَىٰ سَيِّدِنَا مُحَمَّدٍ وَعَلَىٰ آلِ سَيِّدِنَا مُحَمَّدٍ كَمَا بَارَكْتَ عَلَىٰ سَيِّدِنَا إِبْرَاهِيمَ وَعَلَىٰ آلِ سَيِّدِنَا إِبْرَاهِيمَ فِي الْعَالَمِينَ إِنَّكَ حَمِيدٌ مَجِيدٌ', transliteration: 'Allahumma salli ala sayyidina Muhammadin wa ala aali sayyidina Muhammad, kama sallaita ala sayyidina Ibrahima wa ala aali sayyidina Ibrahim, wa barik ala sayyidina Muhammadin wa ala aali sayyidina Muhammad, kama barakta ala sayyidina Ibrahima wa ala aali sayyidina Ibrahim, fil-alamina innaka hamidun majid', meaning: 'O Allah, send blessings upon our master Muhammad and the family of our master Muhammad, as You sent blessings upon our master Abraham and the family of our master Abraham...', target: 100, count: 0, category: 'arafa' },
  { id: 'arafa-dhikr-4', title: 'SubhanAllah, Alhamdulillah, La ilaha illallah, Allahu Akbar', arabic: 'سُبْحَانَ ٱللَّٰهِ وَٱلْحَمْدُ لِلَّٰهِ وَلَا إِلٰهَ إِلَّا ٱللَّٰهُ وَٱللَّٰهُ أَكْبَرُ', transliteration: 'SubhanAllahi walhamdulillahi wa la ilaha illallahu wallahu akbar', meaning: 'Glory be to Allah, and praise be to Allah, and there is no deity but Allah, and Allah is the Greatest', target: 100, count: 0, category: 'arafa', unlimited: true },
  { id: 'arafa-surah-hashr', title: 'Surah Al-Hashr (Full)', arabic: 'سَبَّحَ لِلَّهِ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ ۖ وَهُوَ الْعَزِيزُ الْحَكِيمُ', transliteration: 'Surah Al-Hashr (Full Recitation)', meaning: 'Recitation of the entire Surah Al-Hashr (verses 1-24) containing the beautiful names of Allah and deep reflections.', target: 1, count: 0, category: 'arafa', mode: 'reader', fullText: 'سَبَّحَ لِلَّهِ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ ۖ وَهُوَ الْعَزِيزُ الْحَكِيمُ\n\nهُوَ الَّذِي أَخْرَجَ الَّذِينَ كَفَرُوا مِنْ أَهْلِ الْكِتَابِ مِنْ دِيَارِهِمْ لِأَوَّلِ الْحَشْرِ ۚ مَا ظَنَنْتُمْ أَنْ يَخْرُجُوا ۖ وَظَنُّوا أَنَّهُمْ مَانِعَتُهُمْ حُصُونُهُمْ مِنَ اللَّهِ فَأَتَاهُمُ اللَّهُ مِنْ حَيْثُ لَمْ يَحْتَسِبُوا ۖ وَقَذَفَ فِي قُلُوبِهِمُ الرُّعْبَ ۚ يُخْرِبُونَ بُيُوتَهُمْ بِأَيْدِيهِمْ وَأَيْدِي الْمُؤْمِنِينَ فَاعْتَبِرُوا يَا أُولِي الْأَبْصَارِ\n\nوَلَوْلَا أَنْ كَتَبَ اللَّهُ عَلَيْهِمُ الْجَلَاءَ لَعَذَّبَهُمْ فِي الدُّنْيَا ۖ وَلَهُمْ فِي الْآخِرَةِ عَذَابُ النَّارِ\n\nذَٰلِكَ بِأَنَّهُمْ شَاقُّوا اللَّهَ وَرَسُولَهُ ۖ وَمَنْ يُشَاقِّ اللَّهَ فَإِنَّ اللَّهَ شَدِيدُ الْعِقَابِ\n\nمَا قَطَعْتُمْ مِنْ لِينَةٍ أَوْ تَرَكْتُمُوهَا قَائِمَةً عَلَىٰ أُصُولِهَا فَبِإِذْنِ اللَّهِ وَلِيُخْزِيَ الْفَاسِقِينَ\n\nوَمَا أَفَاءَ اللَّهُ عَلَىٰ رَسُولِهِ مِنْهُمْ فَمَا أَوْجَفْتُمْ عَلَيْهِ مِنْ خَيْلٍ وَلَا رِكَابٍ وَلَٰكِنَّ اللَّهَ يُسَلِّطُ رُسُلَهُ عَلَىٰ مَنْ يَشَاءُ ۚ وَاللَّهُ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ\n\nمَا أَفَاءَ اللَّهُ عَلَىٰ رَسُولِهِ مِنْ أَهْلِ الْقُرَىٰ فَلِلَّهِ وَلِلرَّسُولِ وَلِذِي الْقُرْبَىٰ وَالْيَتَامَىٰ وَالْمَسَاكِينِ وَابْنِ السَّبِيلِ كَيْ لَا يَكُونَ دُولَةً بَيْنَ الْأَغْنِيَاءِ مِنْكُمْ ۚ وَمَا آتَاكُمُ الرَّسُولُ فَخُذُوهُ وَمَا نَهَاكُمْ عَنْهُ فَانْتَهُوا ۚ وَاتَّقُوا اللَّهَ ۖ إِنَّ اللَّهَ شَدِيدُ الْعِقَابِ\n\nلِلْفُقَرَاءِ الْمُهَاجِرِينَ الَّذِينَ أُخْرِجُوا مِنْ دِيَارِهِمْ وَأَمْوَالِهِمْ يَبْتَغُونَ فَضْلًا مِنَ اللَّهِ وَرِضْوَانًا وَيَنْصُرُونَ اللَّهَ وَرَسُولَهُ ۚ أُولَٰئِكَ هُمُ الصَّادِقُونَ\n\nوَالَّذِينَ تَبَوَّءُوا الدَّارَ وَالْإِيمَانَ مِنْ قَبْلِهِمْ يُحِبُّونَ مَنْ هَاجَرَ إِلَيْهِمْ وَلَا يَجِدُونَ فِي صُدُورِهِمْ حَاجَةً مِمَّا أُوتُوا وَيُؤْثِرُونَ عَلَىٰ أَنْفُسِهِمْ وَلَوْ كَانَ بِهِمْ خَصَاصَةٌ ۚ وَمَنْ يُوقَ شُحَّ نَفْسِهِ فَأُولَٰئِكَ هُمُ الْمُفْلِحُونَ\n\nوَالَّذِينَ جَاءُوا مِنْ بَعْدِهِمْ يَقُولُونَ رَبَّنَا اغْفِرْ لَنَا وَلِإِخْوَانِنَا الَّذِينَ سَبَقُونَا بِالْإِيمَانِ وَلَا تَجْعَلْ فِي قُلُوبِنَا غِلًّا لِلَّذِينَ آمَنُوا رَبَّنَا إِنَّكَ رَءُوفٌ رَحِيمٌ\n\nأَلَمْ تَرَ إِلَى الَّذِينَ نَافَقُوا يَقُولُونَ لِإِخْوَانِهِمُ الَّذِينَ كَفَرُوا مِنْ أَهْلِ الْكِتَابِ لَئِنْ أُخْرِجْتُمْ لَنَخْرُجَنَّ مَعَكُمْ وَلَا نُطِيعُ فِيكُمْ أَحَدًا أَبَدًا وَإِنْ قُوتِلْتُمْ لَنَنْصُرَنَّكُمْ وَاللَّهُ يَشْهَدُ إِنَّهُمْ لَكَاذِبُونَ\n\nلَئِنْ أُخْرِجُوا لَا يَخْرُجُونَ مَعَهُمْ وَلَئِنْ قُوتِلُوا لَا يَنْصُرُونَهُمْ وَلَئِنْ نَصَرُوهُمْ لَيُوَلُّنَّ الْأَدْبَارَ ثُمَّ لَا يُنْصَرُونَ\n\nلَأَنْتُمْ أَشَدُّ رَهْبَةً فِي صُدُورِهِمْ مِنَ اللَّهِ ۚ ذَٰلِكَ بِأَنَّهُمْ قَوْمٌ لَا يَفْقَهُونَ\n\nلَا يُقَاتِلُونَكُمْ جَمِيعًا إِلَّا فِي قُرًى مُحَصَّنَةٍ أَوْ مِنْ وَرَاءِ جُدُرٍ ۚ بَأْسُهُمْ بَيْنَهُمْ شَدِيدٌ ۚ تَحْسَبُهُمْ جَمِيعًا وَقُلُوبُهُمْ شَتَّىٰ ۚ ذَٰلِكَ بِأَنَّهُمْ قَوْمٌ لَا يَعْقِلُونَ\n\nكَمَثَلِ الَّذِينَ مِنْ قَبْلِهِمْ قَرِيبًا ۖ ذَاقُوا وَبَالِ أَمْرِهِمْ وَلَهُمْ عَذَابٌ أَلِيمٌ\n\nكَمَثَلِ الشَّيْطَانِ إِذْ قَالَ لِلْإِنْسَانِ اكْفُرْ فَلَمَّا كَفَرَ قَالَ إِنِّي بَرِيءٌ مِنْكَ إِنِّي أَخَافُ اللَّهَ رَبَّ الْعَالَمِينَ\n\nفَكَانَ عَاقِبَتَهُمَا أَنَّهُمَا فِي النَّارِ خَالِدَيْنِ فِيهَا ۚ وَذَٰلِكَ جَزَاءُ الظَّالِمِينَ\n\nيَا أَيُّهَا الَّذِينَ آمَنُوا اتَّقُوا اللَّهَ وَلْتَنْظُرْ نَفْسٌ مَا قَدَّمَتْ لِغَدٍ ۖ وَاتَّقُوا اللَّهَ ۚ إِنَّ اللَّهَ خَبِيرٌ بِمَا تَعْمَلُونَ\n\nوَلَا تَكُونُوا كَالَّذِينَ نَسُوا اللَّهَ فَأَنْسَاهُمْ أَنْفُسَهُمْ ۚ أُولَٰئِكَ هُمُ الْفَاسِقُونَ\n\nلَا يَسْتَوِي أَصْحَابُ النَّارِ وَأَصْحَابُ الْجَنَّةِ ۚ أَصْحَابُ الْجَنَّةِ هُمُ الْفَائِزُونَ\n\nلَوْ أَنْزَلْنَا هَذَا الْقُرْآنَ عَلَىٰ جَبَلٍ لَرَأَيْتَهُ خَاشِعًا مُتَصَدِّعًا مِنْ خَشْيَةِ اللَّهِ ۚ وَتِلْكَ الْأَمْثَالُ نَضْرِبُهَا لِلنَّاسِ لَعَلَّهُمْ يَتَفَكَّرُونَ\n\nهُوَ اللَّهُ الَّذِي لَا إِلٰهَ إِلَّا هُوَ ۖ عَالِمُ الْغَيْبِ وَالشَّهَادَةِ ۖ هُوَ الرَّحْمٰنُ الرَّحِيمُ\n\nهُوَ اللَّهُ الَّذِي لَا إِلٰهَ إِلَّا هُوَ الْمَلِكُ الْقُدُّوسُ السَّلَامُ الْمُؤْمِنُ الْمُهَيْمِنُ الْعَزِيزُ الْجَبَّارُ الْمُتَكَبِّرُ ۚ سُبْحَانَ اللَّهِ عَمَّا يُشْرِكُونَ\n\nهُوَ اللَّهُ الْخَالِقُ الْبَارِئُ الْمُصَوِّرُ ۖ لَهُ الْأَسْمَاءُ الْحُسْنَىٰ ۚ يُسَبِّحُ لَهُ مَا فِي السَّمَاوَاتِ وَالْأَرْضِ ۖ وَهُوَ الْعَزِيزُ الْحَكِيمُ' },
  { id: 'arafa-takbeer', title: 'Eid & Arafa Takbeer', arabic: 'ٱللَّٰهُ أَكْبَرُ ٱللَّٰهُ أَكْبَرُ ٱللَّٰهُ أَكْبَرُ لَا إِلٰهَ إِلَّا ٱللَّٰهُ وَٱللَّٰهُ أَكْبَرُ ٱللَّٰهُ أَكْبَرُ وَلِلَّٰهِ ٱلْحَمْدُ', transliteration: 'Allahu Akbar, Allahu Akbar, Allahu Akbar, La ilaha illallahu wallahu Akbar, Allahu Akbar, wa lillahil hamd', meaning: 'Allah is the Greatest, Allah is the Greatest, Allah is the Greatest, there is no deity but Allah, and Allah is the Greatest, Allah is the Greatest, and to Allah belongs all praise', target: 100, count: 0, category: 'arafa', unlimited: true },
  
  // Hisn morning / evening extras
  { id: 'morning-la-ilaha-10', title: 'La ilaha illallah (×10 Morning)', arabic: LA_ILAHA_WAHDAHU, transliteration: 'La ilaha illallahu wahdahu la sharika lah, lahul-mulku wa lahul-hamd, wa Huwa \'ala kulli shay\'in qadeer', meaning: 'None has the right to be worshipped except Allah alone, without partner. His is the dominion and His is the praise, and He is Able to do all things.', target: 10, count: 0, category: 'morning', notes: 'Morning ×10 — freedom from Hellfire that day (Tirmidhi).' },
  { id: 'evening-sayyidul', title: 'Sayyidul Istighfar (Evening)', arabic: SAYYIDUL_ISTIGHFAR, transliteration: 'Allahumma anta Rabbi la ilaha illa Anta...', meaning: 'Master of seeking forgiveness — evening', target: 1, count: 0, category: 'evening', mode: 'reader', fullText: SAYYIDUL_ISTIGHFAR, notes: 'Sunnah evening. Bukhari.' },
  { id: 'evening-ayatul-kursi', title: 'Ayat al-Kursi (Evening)', arabic: AYATUL_KURSI_FULL, transliteration: 'Allahu la ilaha illa Huwal Hayyul Qayyum...', meaning: 'Ayat al-Kursi — protection until morning if recited in the evening', target: 1, count: 0, category: 'evening', mode: 'reader', fullText: AYATUL_KURSI_FULL, notes: 'Hisn al-Muslim evening.' },
  { id: 'evening-hasbi', title: 'Hasbiyallah (Evening ×7)', arabic: HASBIYALLAH_ARSH, transliteration: 'Hasbiyallahu la ilaha illa Huwa...', meaning: 'Allah is sufficient for me; upon Him I rely.', target: 7, count: 0, category: 'evening', notes: 'Evening ×7 (Abu Dawud).' },
  { id: 'evening-la-ilaha-10', title: 'La ilaha illallah (×10 Evening)', arabic: LA_ILAHA_WAHDAHU, transliteration: 'La ilaha illallahu wahdahu la sharika lah...', meaning: 'Evening tahlil ×10', target: 10, count: 0, category: 'evening', notes: 'Evening ×10 (Tirmidhi).' },
  // Post-salah prescribed (separate targets from daily 100)
  { id: 'post-salah-istighfar', title: 'Istighfar after Salah (×3)', arabic: 'أَسْتَغْفِرُ اللَّهَ', transliteration: 'Astaghfirullah', meaning: 'I seek forgiveness from Allah — three times after each prayer', target: 3, count: 0, category: 'daily', notes: 'Immediately after salah (Muslim).' },
  { id: 'post-salah-salam', title: 'Allahumma Antas-Salam', arabic: POST_SALAH_SALAM, transliteration: 'Allahumma Antas-Salam wa minkas-salam, tabarakta ya Dhal-Jalali wal-Ikram', meaning: 'O Allah, You are Peace and from You is peace. Blessed are You, O Possessor of majesty and honour.', target: 1, count: 0, category: 'daily', mode: 'reader', fullText: POST_SALAH_SALAM, notes: 'After istighfar following salah (Muslim).' },
  { id: 'post-salah-subhanallah', title: 'SubhanAllah after Salah', arabic: 'سُبْحَانَ اللَّهِ', transliteration: 'SubhanAllah', meaning: 'Glory be to Allah — 33 after each prayer', target: 33, count: 0, category: 'daily', notes: 'Tasbeeh Fatimah / post-salah (Bukhari, Muslim).' },
  { id: 'post-salah-alhamdulillah', title: 'Alhamdulillah after Salah', arabic: 'الْحَمْدُ لِلَّهِ', transliteration: 'Alhamdulillah', meaning: 'All praise belongs to Allah — 33 after each prayer', target: 33, count: 0, category: 'daily', notes: 'Tasbeeh Fatimah / post-salah (Bukhari, Muslim).' },
  { id: 'post-salah-allahu-akbar', title: 'Allahu Akbar after Salah', arabic: 'اللَّهُ أَكْبَرُ', transliteration: 'Allahu Akbar', meaning: 'Allah is the Greatest — 34 after each prayer (completing 100)', target: 34, count: 0, category: 'daily', notes: '33/33/34 variant (Muslim).' },
  { id: 'post-salah-tahlil', title: 'Tahlil after Salah', arabic: LA_ILAHA_WAHDAHU + '، اللَّهُمَّ لَا مَانِعَ لِمَا أَعْطَيْتَ، وَلَا مُعْطِيَ لِمَا مَنَعْتَ، وَلَا يَنْفَعُ ذَا الْجَدِّ مِنْكَ الْجَدُّ', transliteration: 'La ilaha illallahu wahdahu... Allahumma la mani\'a lima a\'tayt...', meaning: 'Tahlil and dua after the prescribed tasbeeh', target: 1, count: 0, category: 'daily', mode: 'reader', notes: 'After salah (Bukhari, Muslim).' },
  // Sleep protection whitelist
  { id: 'sleep-muawwidhat', title: 'Three Quls before Sleep', arabic: 'قُلْ هُوَ اللَّهُ أَحَدٌ / قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ / قُلْ أَعُوذُ بِرَبِّ النَّاسِ', transliteration: 'Ikhlas, Falaq, Nas', meaning: 'Recite the three Quls, blow into palms, wipe over body', target: 3, count: 0, category: 'protection', notes: 'Before sleep (Bukhari).' },
  // Seasonal seeds
  { id: 'ramadan-iftar', title: 'Dua at Iftar', arabic: 'ذَهَبَ الظَّمَأُ وَابْتَلَّتِ الْعُرُوقُ وَثَبَتَ الْأَجْرُ إِنْ شَاءَ اللَّهُ', transliteration: 'Dhahaba az-zama\'u wabtallatil-\'urooqu wa thabatal-ajru in sha Allah', meaning: 'The thirst is gone, the veins are moistened, and the reward is confirmed, if Allah wills.', target: 1, count: 0, category: 'ramadan', mode: 'reader', specialDay: 'ramadan' },
  { id: 'ramadan-suhoor', title: 'Intention for Fasting', arabic: 'نَوَيْتُ صَوْمَ غَدٍ مِنْ شَهْرِ رَمَضَانَ', transliteration: 'Nawaytu sawma ghadin min shahri Ramadan', meaning: 'I intend to fast tomorrow of Ramadan (intention in the heart is sufficient).', target: 1, count: 0, category: 'ramadan', mode: 'reader', specialDay: 'ramadan' },
  { id: 'laylatul-qadr-dua', title: 'Laylatul Qadr Dua', arabic: 'اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي', transliteration: 'Allahumma innaka \'afuwwun tuhibbul-\'afwa fa\'fu \'anni', meaning: 'O Allah, You are Pardoning and love to pardon, so pardon me.', target: 1, count: 0, category: 'laylatul-qadr', mode: 'reader', specialDay: 'laylatul-qadr' },
  { id: 'hajj-talbiyah', title: 'Talbiyah', arabic: 'لَبَّيْكَ اللَّهُمَّ لَبَّيْكَ، لَبَّيْكَ لَا شَرِيكَ لَكَ لَبَّيْكَ، إِنَّ الْحَمْدَ وَالنِّعْمَةَ لَكَ وَالْمُلْكَ، لَا شَرِيكَ لَكَ', transliteration: 'Labbayk Allahumma labbayk...', meaning: 'Here I am, O Allah, here I am. Here I am, You have no partner, here I am. Indeed all praise, favor, and sovereignty belong to You. You have no partner.', target: 100, count: 0, category: 'hajj-umrah', unlimited: true },
  { id: 'hajj-tawaf-dua', title: 'Between Yemeni Corner & Black Stone', arabic: 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ', transliteration: 'Rabbana atina fid-dunya hasanatan wa fil-akhirati hasanatan wa qina \'adhaban-nar', meaning: 'Our Lord, give us good in this world and good in the Hereafter, and protect us from the punishment of the Fire.', target: 1, count: 0, category: 'hajj-umrah', mode: 'reader' },
{ id: 'wird-latif-morning-ikhlas', title: 'Wird al-Latif: Surah al-Ikhlas', arabic: SURAH_IKHLAS, transliteration: '', meaning: 'Recite 3 times.', target: 3, count: 0, category: 'morning', mode: 'reader', fullText: SURAH_IKHLAS, groupId: 'group-wird-latif-morning', notes: 'Morning Wird al-Latif group. Part of the Wird al-Latif sequence.' },
  { id: 'wird-latif-morning-falaq', title: 'Wird al-Latif: Surah al-Falaq', arabic: SURAH_FALAQ, transliteration: '', meaning: 'Recite 3 times.', target: 3, count: 0, category: 'morning', mode: 'reader', fullText: SURAH_FALAQ, groupId: 'group-wird-latif-morning', notes: 'Morning Wird al-Latif group. Part of the Wird al-Latif sequence.' },
  { id: 'wird-latif-morning-nas', title: 'Wird al-Latif: Surah an-Nas', arabic: SURAH_NAS, transliteration: '', meaning: 'Recite 3 times.', target: 3, count: 0, category: 'morning', mode: 'reader', fullText: SURAH_NAS, groupId: 'group-wird-latif-morning', notes: 'Morning Wird al-Latif group. Part of the Wird al-Latif sequence.' },
  
  { id: 'wird-latif-morning-kalimath', title: 'Wird al-Latif: Perfect Words', arabic: 'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ', transliteration: '', meaning: 'I seek refuge in the perfect words of Allah from the evil of what He created.', target: 3, count: 0, category: 'morning', groupId: 'group-wird-latif-morning', notes: 'Morning Wird al-Latif group.' },
  { id: 'wird-latif-morning-bismillah', title: 'Wird al-Latif: Bismillah Protection', arabic: BISMILLAH_PROTECTION, transliteration: '', meaning: 'In the name of Allah, with whose name nothing can harm in earth or heaven.', target: 3, count: 0, category: 'morning', groupId: 'group-wird-latif-morning', notes: 'Morning Wird al-Latif group.' },
  { id: 'wird-latif-morning-raditu', title: 'Wird al-Latif: Raditu Billah', arabic: 'رَضِيتُ بِاللَّهِ رَبًّا، وَبِالْإِسْلَامِ دِينًا، وَبِمُحَمَّدٍ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ نَبِيًّا وَرَسُولًا', transliteration: '', meaning: 'I am pleased with Allah as Lord, Islam as religion, and Muhammad as Prophet and Messenger.', target: 3, count: 0, category: 'morning', groupId: 'group-wird-latif-morning', notes: 'Morning Wird al-Latif group.' },
  { id: 'wird-latif-morning-hasbi', title: 'Wird al-Latif: Hasbiyallah', arabic: HASBIYALLAH_ARSH, transliteration: 'Hasbiyallahu la ilaha illa Huwa, \'alayhi tawakkaltu, wa Huwa Rabbul-\'Arshil-\'Azeem', meaning: 'Allah is sufficient for me; there is no deity except Him. Upon Him I rely, and He is Lord of the Magnificent Throne.', target: 7, count: 0, category: 'morning', groupId: 'group-wird-latif-morning', notes: 'Morning & evening ×7 (Abu Dawud).' },
  { id: 'wird-latif-evening-ikhlas', title: 'Evening Wird: Surah al-Ikhlas', arabic: SURAH_IKHLAS, transliteration: '', meaning: 'Recite 3 times.', target: 3, count: 0, category: 'evening', mode: 'reader', fullText: SURAH_IKHLAS, groupId: 'group-wird-latif-evening', notes: 'Evening Wird group. Part of the Wird al-Latif sequence.' },
  { id: 'wird-latif-evening-falaq', title: 'Evening Wird: Surah al-Falaq', arabic: SURAH_FALAQ, transliteration: '', meaning: 'Recite 3 times.', target: 3, count: 0, category: 'evening', mode: 'reader', fullText: SURAH_FALAQ, groupId: 'group-wird-latif-evening', notes: 'Evening Wird group. Part of the Wird al-Latif sequence.' },
  { id: 'wird-latif-evening-nas', title: 'Evening Wird: Surah an-Nas', arabic: SURAH_NAS, transliteration: '', meaning: 'Recite 3 times.', target: 3, count: 0, category: 'evening', mode: 'reader', fullText: SURAH_NAS, groupId: 'group-wird-latif-evening', notes: 'Evening Wird group. Part of the Wird al-Latif sequence.' },
  
  { id: 'wird-latif-evening-kalimath', title: 'Evening Wird: Perfect Words', arabic: 'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ', transliteration: '', meaning: 'I seek refuge in the perfect words of Allah from the evil of what He created.', target: 3, count: 0, category: 'evening', groupId: 'group-wird-latif-evening', notes: 'Evening Wird group.' },
  { id: 'wird-latif-evening-bismillah', title: 'Evening Wird: Bismillah Protection', arabic: BISMILLAH_PROTECTION, transliteration: '', meaning: 'In the name of Allah, with whose name nothing can harm in earth or heaven.', target: 3, count: 0, category: 'evening', groupId: 'group-wird-latif-evening', notes: 'Evening Wird group.' },
  { id: 'wird-latif-evening-raditu', title: 'Evening Wird: Raditu Billah', arabic: 'رَضِيتُ بِاللَّهِ رَبًّا، وَبِالْإِسْلَامِ دِينًا، وَبِمُحَمَّدٍ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ نَبِيًّا وَرَسُولًا', transliteration: '', meaning: 'I am pleased with Allah as Lord, Islam as religion, and Muhammad as Prophet and Messenger.', target: 3, count: 0, category: 'evening', groupId: 'group-wird-latif-evening', notes: 'Evening Wird group.' },
  { id: 'wird-latif-evening-hasbi', title: 'Evening Wird: Hasbiyallah', arabic: HASBIYALLAH_ARSH, transliteration: '', meaning: 'Allah is sufficient for me; upon Him I rely.', target: 7, count: 0, category: 'evening', groupId: 'group-wird-latif-evening', notes: 'Evening Wird ×7.' },
];

const DEFAULT_ZIKR_GROUPS: ZikrGroup[] = [
  {
    id: 'group-wird-latif-morning',
    name: 'Wird al-Latif Morning',
    zikrIds: [
      'wird-latif-morning-ikhlas',
      'wird-latif-morning-falaq',
      'wird-latif-morning-nas',
      'wird-latif-morning-kalimath',
      'wird-latif-morning-bismillah',
      'wird-latif-morning-raditu',
      'wird-latif-morning-hasbi',
    ],
    createdAt: 1,
  },
  {
    id: 'group-wird-latif-evening',
    name: 'Wird al-Latif Evening',
    zikrIds: [
      'wird-latif-evening-ikhlas',
      'wird-latif-evening-falaq',
      'wird-latif-evening-nas',
      'wird-latif-evening-kalimath',
      'wird-latif-evening-bismillah',
      'wird-latif-evening-raditu',
      'wird-latif-evening-hasbi',
    ],
    createdAt: 2,
  },
]

const DEFAULT_GROUP_ORDER_INDEX = new Map(
  DEFAULT_ZIKR_GROUPS.flatMap((group) => group.zikrIds.map((id, index) => [id, index] as const)),
)

const CATEGORY_OPTIONS: Category[] = [
  'daily',
  'morning',
  'evening',
  'friday',
  'ramadan',
  'laylatul-qadr',
  'swalath',
  'dua',
  'mowlid',
  'quran',
  'hajj-umrah',
  'protection',
  'custom',
  'arafa',
]

interface HomeTile {
  key: Category | 'favorites' | 'counter' | 'import'
  label: string
  icon: string
  color: string
}

const TILE_ICONS: Record<string, string> = {
  daily: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>',
  morning: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 18a5 5 0 0 0-10 0"/><path d="M12 9V2M4.22 10.22l1.42 1.42M1 18h2M21 18h2M18.36 11.64l1.42-1.42"/><line x1="1" y1="22" x2="23" y2="22"/></svg>',
  evening: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
  swalath: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></svg>',
  dua: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 20l-3 2v-8a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v8l-3-2"/><path d="M9 9V5a3 3 0 0 1 6 0v4"/></svg>',
  mowlid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2C8 6 4 10 4 14a8 8 0 0 0 16 0c0-4-4-8-8-12z"/><path d="M12 22v-6"/></svg>',
  quran: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><line x1="9" y1="7" x2="17" y2="7"/><line x1="9" y1="11" x2="15" y2="11"/></svg>',
  friday: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l2 5h5l-4 3.5 1.5 5L12 13l-4.5 2.5L9 10.5 5 7h5z"/></svg>',
  protection: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
  'hajj-umrah': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="8" width="12" height="14" rx="1"/><path d="M12 2l6 6H6z"/></svg>',
  ramadan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/><path d="M14 9l1-4 1 4M15 2v2"/></svg>',
  'laylatul-qadr': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
  arafa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 22L12 2l8 20H4z"/><path d="M8 12l4-7 4 7H8z"/></svg>',
  favorites: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78z"/></svg>',
  counter: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
  import: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
}

const HOME_TILES: HomeTile[] = [
  { key: 'daily', label: 'Daily Adhkar', icon: 'daily', color: '#27c6ea' },
  { key: 'morning', label: 'Morning', icon: 'morning', color: '#f0b93e' },
  { key: 'evening', label: 'Evening', icon: 'evening', color: '#7a8cff' },
  { key: 'swalath', label: 'Swalath', icon: 'swalath', color: '#38d39f' },
  { key: 'dua', label: 'Dua Collection', icon: 'dua', color: '#e4a853' },
  { key: 'mowlid', label: 'Mowlid / Seera', icon: 'mowlid', color: '#55d8af' },
  { key: 'quran', label: 'Quran Adhkar', icon: 'quran', color: '#6dd8ff' },
  { key: 'friday', label: 'Friday Special', icon: 'friday', color: '#ffd57a' },
  { key: 'protection', label: 'Protection', icon: 'protection', color: '#a78bfa' },
  { key: 'hajj-umrah', label: 'Hajj & Umrah', icon: 'hajj-umrah', color: '#f4c65e' },
  { key: 'ramadan', label: 'Ramadan', icon: 'ramadan', color: '#79e4ff' },
  { key: 'laylatul-qadr', label: 'Laylatul Qadr', icon: 'laylatul-qadr', color: '#ffd886' },
  { key: 'arafa', label: 'Day of Arafa', icon: 'arafa', color: '#1bc78f' },
  { key: 'favorites', label: 'Favorites', icon: 'favorites', color: '#fbbf24' },
  { key: 'counter', label: 'Counter', icon: 'counter', color: '#6dd8ff' },
  { key: 'import', label: 'Import Zikr', icon: 'import', color: '#93aec5' },
]

const HOME_TILE_TRANSLATION_KEYS: Record<HomeTile['key'], keyof typeof TRANSLATIONS['en']> = {
  daily: 'tile_daily',
  morning: 'tile_morning',
  evening: 'tile_evening',
  friday: 'tile_friday',
  ramadan: 'tile_ramadan',
  'laylatul-qadr': 'tile_laylatul_qadr',
  swalath: 'tile_swalath',
  dua: 'tile_dua',
  mowlid: 'tile_mowlid',
  quran: 'tile_quran',
  'hajj-umrah': 'tile_hajj_umrah',
  protection: 'tile_protection',
  arafa: 'tile_arafa',
  custom: 'tile_custom',
  favorites: 'tile_favorites',
  counter: 'tile_counter',
  import: 'tile_import',
}

const DEFAULT_REMINDERS: ReminderPreferences = {
  morning: true,
  fajr: true,
  maghrib: true,
  sleep: false,
  friday: true,
  ramadan: true,
}

const LIBRARY_FILTERS: Array<{ key: LibraryFilter; label: string; icon: string }> = [
  { key: 'all', label: 'All Treasures', icon: 'apps' },
  { key: 'sunnimanzil', label: 'Sunni Manzil', icon: 'auto_stories' },
  { key: 'morning', label: 'Morning Adhkar', icon: 'wb_sunny' },
  { key: 'evening', label: 'Evening Shield', icon: 'nights_stay' },
  { key: 'daily', label: 'Daily Dhikr', icon: 'today' },
  { key: 'swalath', label: 'Salawat', icon: 'favorite' },
  { key: 'dua', label: 'Forgiveness', icon: 'volunteer_activism' },
  { key: 'protection', label: 'Heavy on Scales', icon: 'shield' },
  { key: 'friday', label: 'Friday', icon: 'event' },
  { key: 'ramadan', label: 'Ramadan', icon: 'brightness_2' },
  { key: 'laylatul-qadr', label: 'Laylatul Qadr', icon: 'star' },
  { key: 'quran', label: 'Quran', icon: 'menu_book' },
  { key: 'hajj-umrah', label: 'Hajj/Umrah', icon: 'mosque' },
  { key: 'mowlid', label: 'Mowlid', icon: 'celebration' },
  { key: 'arafa', label: 'Arafa', icon: 'landscape' },
  { key: 'custom', label: 'Custom', icon: 'edit' },
  { key: 'favorites', label: 'Favorites', icon: 'star' },
  { key: 'recent', label: 'Recent', icon: 'history' },
]

const ARABIC_CHAR_REGEX = /[\u0600-\u06FF]/
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩'
const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹'

const COUNTER_PARTICLES = [
  { id: 'ambient-0', left: 12, top: 14, delay: 0.12, duration: 3.6 },
  { id: 'ambient-1', left: 25, top: 24, delay: 0.62, duration: 4.1 },
  { id: 'ambient-2', left: 39, top: 12, delay: 1.02, duration: 4.8 },
  { id: 'ambient-3', left: 52, top: 26, delay: 0.44, duration: 3.9 },
  { id: 'ambient-4', left: 67, top: 15, delay: 1.33, duration: 4.4 },
  { id: 'ambient-5', left: 82, top: 27, delay: 0.22, duration: 3.7 },
  { id: 'ambient-6', left: 14, top: 50, delay: 1.21, duration: 4.7 },
  { id: 'ambient-7', left: 28, top: 63, delay: 0.55, duration: 4.1 },
  { id: 'ambient-8', left: 44, top: 56, delay: 0.84, duration: 3.8 },
  { id: 'ambient-9', left: 58, top: 66, delay: 1.12, duration: 4.6 },
  { id: 'ambient-10', left: 72, top: 58, delay: 0.29, duration: 4.2 },
  { id: 'ambient-11', left: 84, top: 70, delay: 0.95, duration: 3.9 },
  { id: 'ambient-12', left: 19, top: 78, delay: 0.41, duration: 4.3 },
  { id: 'ambient-13', left: 63, top: 80, delay: 1.49, duration: 4.9 },
]

function detectCategoryFromText(text: string): Category {
  const normalized = text.toLowerCase()
  if (normalized.includes('friday') || normalized.includes('jumu')) {
    return 'friday'
  }
  if (normalized.includes('ramadan')) {
    return 'ramadan'
  }
  if (normalized.includes('laylat') || normalized.includes('qadr')) {
    return 'laylatul-qadr'
  }
  if (normalized.includes('morning') || normalized.includes('fajr') || normalized.includes('صباح')) {
    return 'morning'
  }
  if (normalized.includes('evening') || normalized.includes('maghrib') || normalized.includes('sleep') || normalized.includes('مساء')) {
    return 'evening'
  }
  if (normalized.includes('durood') || normalized.includes('swalath') || normalized.includes('salawat') || normalized.includes('صلى') || normalized.includes('صلاة')) {
    return 'swalath'
  }
  if (normalized.includes('mowlid') || normalized.includes('maulid') || normalized.includes('مولد') || normalized.includes('seerah')) {
    return 'mowlid'
  }
  if (normalized.includes('dua') || normalized.includes('دعاء') || normalized.includes('supplication')) {
    return 'dua'
  }
  if (normalized.includes('quran') || normalized.includes('surah') || normalized.includes('ayat') || normalized.includes('قرآن')) {
    return 'quran'
  }
  if (normalized.includes('hajj') || normalized.includes('umrah') || normalized.includes('talbiyah') || normalized.includes('حج') || normalized.includes('عمرة')) {
    return 'hajj-umrah'
  }
  if (normalized.includes('protect') || normalized.includes('ruqyah') || normalized.includes('refuge') || normalized.includes('أعوذ')) {
    return 'protection'
  }
  return 'custom'
}

function buildImportPreviewFromTextLegacy(rawText: string): ImportPreviewItem[] {
  const fallbackCategory = detectCategoryFromText(rawText)
  const lines = rawText
    .split(/\r?\n|[|,؛]/)
    .map((line) => line.trim())
    .filter((line) => line.length > 1)

  const seen = new Set<string>()
  const items: ImportPreviewItem[] = []

  for (const line of lines) {
    const normalized = line.toLowerCase()
    if (seen.has(normalized)) {
      continue
    }
    seen.add(normalized)

    const numberMatch = line.match(/\b(\d{1,4})\b/)
    const target = numberMatch ? Number(numberMatch[1]) : 100
    const hasArabic = ARABIC_CHAR_REGEX.test(line)
    const stripped = line.replace(/\b\d{1,4}\b/g, '').trim()

    items.push({
      id: `import-${items.length + 1}-${Date.now()}`,
      title: hasArabic ? `Imported Zikr ${items.length + 1}` : stripped || `Imported Zikr ${items.length + 1}`,
      arabic: hasArabic ? stripped : '',
      transliteration: hasArabic ? '' : stripped,
      meaning: '',
      target,
      category: fallbackCategory,
    })
  }

  return items
}
void buildImportPreviewFromTextLegacy

function normalizeDigits(input: string): string {
  return input.replace(/[٠-٩۰-۹]/g, (digit) => {
    const arabicIndex = ARABIC_DIGITS.indexOf(digit)
    if (arabicIndex >= 0) {
      return String(arabicIndex)
    }
    const persianIndex = PERSIAN_DIGITS.indexOf(digit)
    return persianIndex >= 0 ? String(persianIndex) : digit
  })
}

function arabicCharCount(input: string): number {
  return (input.match(/[\u0600-\u06FF]/g) || []).length
}

function cleanImportedLine(line: string): string {
  return Array.from(line)
    .filter((character) => character.charCodeAt(0) >= 32)
    .join('')
    .replace(/Page:\s*\d+\s*\/\s*\d+/gi, '')
    .replace(/\bBy:\s*I\.?C\.?F\b/gi, '')
    .replace(/[^\S\r\n]+/g, ' ')
    .trim()
}

function buildImportPreviewFromText(rawText: string): ImportPreviewItem[] {
  const fallbackCategory = detectCategoryFromText(rawText)
  const lines = normalizeDigits(rawText)
    .split(/\r?\n|[|؛]/)
    .map(cleanImportedLine)
    .filter((line) => line.length > 1 && !/^[-–—_ ]+$/.test(line))

  const seen = new Set<string>()
  const items: ImportPreviewItem[] = []

  for (const line of lines) {
    const normalized = line.toLowerCase()
    if (seen.has(normalized)) {
      continue
    }
    seen.add(normalized)

    const numberMatch = line.match(/(?:\(|\[|\s)(\d{1,4})(?:\)|\]|\s|$)/)
    const target = numberMatch ? Number(numberMatch[1]) : 100
    const hasArabic = ARABIC_CHAR_REGEX.test(line)
    const stripped = line
      .replace(/(?:\(|\[)?\b\d{1,4}\b(?:\)|\])?/g, '')
      .replace(/\s+/g, ' ')
      .trim()

    if (!hasArabic && stripped.length < 4) {
      continue
    }

    const lineCategory = detectCategoryFromText(line)
    items.push({
      id: `import-${items.length + 1}-${Date.now()}`,
      title: hasArabic ? `Imported Zikr ${items.length + 1}` : stripped || `Imported Zikr ${items.length + 1}`,
      arabic: hasArabic ? stripped : '',
      transliteration: hasArabic ? '' : stripped,
      meaning: '',
      target,
      category: lineCategory === 'custom' ? fallbackCategory : lineCategory,
      mode: hasArabic && (stripped.length > 80 || stripped.includes('\n')) ? 'reader' : 'counter',
      fullText: hasArabic ? stripped : undefined,
    })
  }

  return items
}

function loadTesseractRuntime(): Promise<TesseractRuntime> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('OCR is only available in browser runtime.'))
  }

  if (window.Tesseract) {
    return Promise.resolve(window.Tesseract)
  }

  const existing = document.getElementById('tesseract-cdn-script') as HTMLScriptElement | null
  if (existing) {
    return new Promise((resolve, reject) => {
      existing.addEventListener('load', () => {
        if (window.Tesseract) {
          resolve(window.Tesseract)
        } else {
          reject(new Error('Tesseract runtime not available after script load.'))
        }
      })
      existing.addEventListener('error', () => reject(new Error('Failed loading OCR runtime script.')))
    })
  }

  return new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.id = 'tesseract-cdn-script'
    script.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/tesseract.min.js'
    script.async = true
    script.onload = () => {
      if (window.Tesseract) {
        resolve(window.Tesseract)
        return
      }
      reject(new Error('OCR runtime loaded, but window.Tesseract is undefined.'))
    }
    script.onerror = () => reject(new Error('Unable to load OCR runtime from CDN.'))
    document.head.appendChild(script)
  })
}

function getInitialState(): InitialState {
  const fallback: InitialState = {
    theme: 'emerald',
    zikrs: BASE_ZIKR_LIST.filter((item) => !DEPRECATED_ZIKR_IDS.has(item.id)),
    zikrGroups: DEFAULT_ZIKR_GROUPS,
    selectedZikrId: BASE_ZIKR_LIST[0].id,
    events: [],
    soundEnabled: true,
    globalClickSoundEnabled: true,
    hapticsEnabled: true,
    hapticIntensity: 'artisanal',
    notificationsEnabled: false,
    reminders: DEFAULT_REMINDERS,
    lastNotifyMap: {},
    authMode: 'guest',
    email: '',
    autoAddStepMs: 900,
    dailyGoal: 1000,
    loadError: '',
  }

  if (typeof window === 'undefined') {
    return fallback
  }

  const saved = window.localStorage.getItem(STORAGE_KEY)
  if (!saved) {
    return fallback
  }

  try {
    const parsed = JSON.parse(saved) as {
      theme?: ThemeName
      zikrs?: Zikr[]
      zikrGroups?: ZikrGroup[]
      selectedZikrId?: string
      events?: RecitationEvent[]
      soundEnabled?: boolean
      globalClickSoundEnabled?: boolean
      hapticsEnabled?: boolean
      hapticIntensity?: HapticIntensity
      notificationsEnabled?: boolean
      reminders?: ReminderPreferences
      lastNotifyMap?: LastNotifyMap
      authMode?: 'guest' | 'email' | 'google'
      email?: string
      autoAddStepMs?: number
      dailyGoal?: number
    }

    const merged = {
      ...fallback,
      ...parsed,
    }

    const defaultZikrs = fallback.zikrs
    const parsedZikrs = Array.isArray(parsed.zikrs) ? parsed.zikrs : []
    const parsedMap = new Map(parsedZikrs.map((item) => [item.id, item]))
    
    const safeZikrs = parsedZikrs.filter((item) => !DEPRECATED_ZIKR_IDS.has(item.id))
    for (const defaultItem of defaultZikrs) {
      if (!parsedMap.has(defaultItem.id)) {
        safeZikrs.push(defaultItem)
      } else {
        const existing = parsedMap.get(defaultItem.id)
        if (existing) {
          const idx = safeZikrs.findIndex((item) => item.id === defaultItem.id)
          if (idx !== -1) {
            safeZikrs[idx] = {
              ...defaultItem,
              ...existing,
              // Keep progress + user customizations; refresh structural defaults only when missing.
              count: typeof existing.count === 'number' ? existing.count : 0,
              isFavorite: Boolean(existing.isFavorite),
              groupId: existing.groupId ?? defaultItem.groupId,
              imageSrc: existing.imageSrc ?? defaultItem.imageSrc,
              customRecitationDataUrl: existing.customRecitationDataUrl,
              customRecitationName: existing.customRecitationName,
              notes: existing.notes ?? defaultItem.notes,
              fullText: existing.fullText ?? defaultItem.fullText,
              arabic: (existing.arabic && existing.arabic.trim()) || defaultItem.arabic,
              title: (existing.title && existing.title.trim()) || defaultItem.title,
              transliteration: existing.transliteration ?? defaultItem.transliteration,
              meaning: existing.meaning ?? defaultItem.meaning,
              target: typeof existing.target === 'number' ? existing.target : defaultItem.target,
              unlimited: existing.unlimited ?? defaultItem.unlimited,
              mode: existing.mode ?? defaultItem.mode,
              category: existing.category ?? defaultItem.category,
            }
          }
        }
      }
    }

    const filteredSafeZikrs = safeZikrs.filter((item) => !DEPRECATED_ZIKR_IDS.has(item.id))

    const safeSelected =
      typeof merged.selectedZikrId === 'string' && filteredSafeZikrs.some((item) => item.id === merged.selectedZikrId)
        ? merged.selectedZikrId
        : filteredSafeZikrs[0].id

    const parsedGroups = Array.isArray(merged.zikrGroups)
      ? merged.zikrGroups.filter((group) => !DEPRECATED_ZIKR_GROUP_IDS.has(group.id))
      : []
    const groupMap = new Map(parsedGroups.map((group) => [group.id, group]))
    const safeGroups = [...parsedGroups]
    for (const defaultGroup of DEFAULT_ZIKR_GROUPS) {
      if (!groupMap.has(defaultGroup.id)) {
        safeGroups.push(defaultGroup)
      } else {
        const index = safeGroups.findIndex((group) => group.id === defaultGroup.id)
        if (index >= 0) {
          safeGroups[index] = {
            ...safeGroups[index],
            name: defaultGroup.name,
            zikrIds: defaultGroup.zikrIds,
          }
        }
      }
    }

    return {
      ...merged,
      authMode: merged.authMode === 'google' ? 'google' : 'guest',
      zikrGroups: safeGroups,
      zikrs: filteredSafeZikrs,
      selectedZikrId: safeSelected,
      hapticIntensity:
        merged.hapticIntensity === 'subtle' ||
        merged.hapticIntensity === 'artisanal' ||
        merged.hapticIntensity === 'resonance'
          ? merged.hapticIntensity
          : fallback.hapticIntensity,
      dailyGoal:
        typeof merged.dailyGoal === 'number' && merged.dailyGoal > 0
          ? Math.min(100000, Math.round(merged.dailyGoal))
          : fallback.dailyGoal,
      loadError: '',
    }
  } catch {
    return {
      ...fallback,
      loadError: 'Saved data was corrupted and could not be loaded.',
    }
  }
}

function getDateKey(date: Date): string {
  const year = date.getFullYear()
  const month = `${date.getMonth() + 1}`.padStart(2, '0')
  const day = `${date.getDate()}`.padStart(2, '0')
  return `${year}-${month}-${day}`
}

function getSmartContext(date: Date): SmartContext {
  const hour = date.getHours()
  let hijriDay = 1
  let hijriMonth = 1
  let hijriYear = 1446
  let hijriLabel = ''

  try {
    const hijriFormatter = new Intl.DateTimeFormat('en-US-u-ca-islamic-umalqura', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
    const parts = hijriFormatter.formatToParts(date)
    hijriDay = Number(parts.find((part) => part.type === 'day')?.value ?? '1')
    hijriMonth = Number(
      new Intl.DateTimeFormat('en-US-u-ca-islamic-umalqura', { month: 'numeric' }).formatToParts(date).find(
        (part) => part.type === 'month',
      )?.value ?? '1',
    )
    hijriYear = Number(parts.find((part) => part.type === 'year')?.value ?? '1446')
    const day = parts.find((part) => part.type === 'day')?.value ?? String(hijriDay)
    const monthName = parts.find((part) => part.type === 'month')?.value ?? ''
    const year = parts.find((part) => part.type === 'year')?.value ?? String(hijriYear)
    hijriLabel = `${day} ${monthName} ${year} AH`.replace(/\s+/g, ' ').trim()
  } catch {
    hijriLabel = 'Hijri date unavailable on this browser'
  }

  const isRamadan = hijriMonth === 9
  const isLaylatulQadrWindow = isRamadan && hijriDay >= 21
  const isLikelyLaylatulQadr = isLaylatulQadrWindow && hijriDay % 2 === 1

  return {
    isFriday: date.getDay() === 5,
    isRamadan,
    isLaylatulQadrWindow,
    isLikelyLaylatulQadr,
    isMorning: hour >= 4 && hour < 11,
    isEvening: hour >= 17 && hour <= 23,
    hijriLabel,
    hijriDay,
    hijriMonth,
    hijriYear,
  }
}

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

let sharedAudioCtx: AudioContext | null = null

function getSharedAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const AudioContextClass = window.AudioContext
  if (!AudioContextClass) return null
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new AudioContextClass()
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume()
  }
  return sharedAudioCtx
}

function playTapSound(): void {
  const ctx = getSharedAudioContext()
  if (!ctx) return
  const now = ctx.currentTime

  const playChimeLayer = (freq: number, startTime: number, duration: number, gainVal: number, type: OscillatorType = 'sine') => {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    const filter = ctx.createBiquadFilter()
    filter.type = 'highpass'
    filter.frequency.value = 200
    osc.type = type
    osc.frequency.setValueAtTime(freq, startTime)
    osc.frequency.exponentialRampToValueAtTime(freq * 0.98, startTime + duration)
    gain.gain.setValueAtTime(0, startTime)
    gain.gain.linearRampToValueAtTime(gainVal, startTime + 0.005)
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration)
    osc.connect(filter)
    filter.connect(gain)
    gain.connect(ctx.destination)
    osc.start(startTime)
    osc.stop(startTime + duration)
  }

  playChimeLayer(880, now, 0.35, 0.09, 'sine')
  playChimeLayer(1760, now, 0.25, 0.05, 'sine')
  playChimeLayer(2640, now, 0.18, 0.025, 'triangle')
  playChimeLayer(1320, now + 0.008, 0.22, 0.04, 'sine')
}

function playUiClickSound(): void {
  const ctx = getSharedAudioContext()
  if (!ctx) return
  const now = ctx.currentTime

  const osc1 = ctx.createOscillator()
  const osc2 = ctx.createOscillator()
  const gain1 = ctx.createGain()
  const gain2 = ctx.createGain()

  osc1.type = 'sine'
  osc1.frequency.setValueAtTime(600, now)
  osc1.frequency.exponentialRampToValueAtTime(480, now + 0.06)
  gain1.gain.setValueAtTime(0.045, now)
  gain1.gain.exponentialRampToValueAtTime(0.0001, now + 0.08)

  osc2.type = 'triangle'
  osc2.frequency.setValueAtTime(1200, now)
  gain2.gain.setValueAtTime(0.02, now)
  gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.05)

  osc1.connect(gain1); gain1.connect(ctx.destination)
  osc2.connect(gain2); gain2.connect(ctx.destination)
  osc1.start(now); osc1.stop(now + 0.09)
  osc2.start(now); osc2.stop(now + 0.06)
}

function playMilestoneSound(milestone: 33 | 66 | 100): void {
  const context = getSharedAudioContext()
  if (!context) return

  const oscillator = context.createOscillator()
  const gain = context.createGain()

  oscillator.type = 'sine'
  oscillator.frequency.value = milestone === 33 ? 560 : milestone === 66 ? 680 : 810
  gain.gain.value = milestone === 100 ? 0.06 : 0.045

  oscillator.connect(gain)
  gain.connect(context.destination)
  const now = context.currentTime
  gain.gain.setValueAtTime(gain.gain.value, now)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18)
  oscillator.start(now)
  oscillator.stop(now + 0.2)
}

function playTargetCompletedSound(): void {
  const context = getSharedAudioContext()
  if (!context) return
  
  const playNote = (freq: number, start: number, duration: number) => {
    const osc = context.createOscillator()
    const gain = context.createGain()
    osc.type = 'sine'
    osc.frequency.value = freq
    gain.gain.setValueAtTime(0.06, start)
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration)
    osc.connect(gain)
    gain.connect(context.destination)
    osc.start(start)
    osc.stop(start + duration)
  }

  const now = context.currentTime
  playNote(523.25, now, 0.4)
  playNote(659.25, now + 0.1, 0.4)
  playNote(783.99, now + 0.2, 0.4)
  playNote(1046.50, now + 0.3, 0.6)
}

function isTargetBasedZikr(zikr: Zikr): boolean {
  return !zikr.unlimited
}

function getEffectiveTarget(zikr: Zikr): number {
  return isTargetBasedZikr(zikr) ? Math.max(1, zikr.target) : 100
}

function getProgressPercent(zikr: Zikr): number {
  const target = getEffectiveTarget(zikr)
  if (isTargetBasedZikr(zikr)) {
    return Math.min(100, Math.round((zikr.count / target) * 100))
  }
  if (zikr.count <= 0) return 0
  const loopCount = zikr.count % target
  const inCycle = loopCount === 0 ? target : loopCount
  return Math.round((inCycle / target) * 100)
}

function parsePrayerTimeToToday(timeLabel: string): Date {
  const clean = timeLabel.split(' ')[0]
  const [hourRaw, minuteRaw] = clean.split(':')
  const hour = Number(hourRaw)
  const minute = Number(minuteRaw)
  const now = new Date()
  const next = new Date(now)
  next.setHours(Number.isFinite(hour) ? hour : 0, Number.isFinite(minute) ? minute : 0, 0, 0)
  return next
}

function formatTimeLeft(milliseconds: number): string {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000))
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  return `${hours}h ${minutes}m`
}

function formatSessionTime(milliseconds: number): string {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000))
  const minutes = `${Math.floor(totalSeconds / 60)}`.padStart(2, '0')
  const seconds = `${totalSeconds % 60}`.padStart(2, '0')
  return `${minutes}:${seconds}`
}

function getSmartAutoDelayMs(item: Zikr): number {
  const source = [
    item.fullText,
    item.arabic,
    item.transliteration,
    item.title,
  ].filter(Boolean).join(' ')
  const compactText = source
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  const words = compactText ? compactText.split(' ').length : 1
  const characters = compactText.replace(/\s/g, '').length || item.title.length
  const estimatedMs = 760 + characters * 58 + words * 160
  return Math.min(9000, Math.max(900, Math.round(estimatedMs)))
}

function calculateStats(events: RecitationEvent[], zikrs: Zikr[]): DashboardStats {
  const now = Date.now()
  const oneWeekAgo = now - 7 * 24 * 60 * 60 * 1000
  const oneMonthAgo = now - 30 * 24 * 60 * 60 * 1000
  const todayKey = getDateKey(new Date())

  let todayTotal = 0
  let weeklyTotal = 0
  let monthlyTotal = 0

  const byZikr: Record<string, number> = {}
  const byDay: Record<string, number> = {}

  for (const entry of events) {
    byZikr[entry.zikrId] = (byZikr[entry.zikrId] ?? 0) + entry.amount
    byDay[entry.dayKey] = (byDay[entry.dayKey] ?? 0) + entry.amount

    if (entry.dayKey === todayKey) {
      todayTotal += entry.amount
    }
    if (entry.timestamp >= oneWeekAgo) {
      weeklyTotal += entry.amount
    }
    if (entry.timestamp >= oneMonthAgo) {
      monthlyTotal += entry.amount
    }
  }

  let mostRecitedTitle = 'None yet'
  let highestCount = 0
  for (const [zikrId, total] of Object.entries(byZikr)) {
    if (total > highestCount) {
      const matched = zikrs.find((item) => item.id === zikrId)
      if (matched) {
        mostRecitedTitle = matched.title
        highestCount = total
      }
    }
  }

  let streak = 0
  const cursor = new Date()
  const todayKey2 = getDateKey(cursor)
  // If today has no counts yet, start from yesterday so midnight doesn't wipe the streak display.
  if ((byDay[todayKey2] ?? 0) <= 0) {
    cursor.setDate(cursor.getDate() - 1)
  }

  while (true) {
    const key = getDateKey(cursor)
    if ((byDay[key] ?? 0) <= 0) {
      break
    }
    streak += 1
    cursor.setDate(cursor.getDate() - 1)
  }

  return {
    todayTotal,
    weeklyTotal,
    monthlyTotal,
    streak,
    mostRecitedTitle,
  }
}

function getSevenDayBars(events: RecitationEvent[]): Array<{ label: string; value: number }> {
  const now = new Date()
  const dayTotals: Array<{ label: string; value: number }> = []

  for (let offset = 6; offset >= 0; offset -= 1) {
    const date = new Date(now)
    date.setDate(now.getDate() - offset)
    const dayKey = getDateKey(date)
    const label = date.toLocaleDateString(undefined, { weekday: 'short' })
    const value = events
      .filter((entry) => entry.dayKey === dayKey)
      .reduce((sum, entry) => sum + entry.amount, 0)
    dayTotals.push({ label, value })
  }

  return dayTotals
}

function getGreeting(hour: number, lang: LangType): string {
  if (hour < 12) {
    return lang === 'ml' ? 'അസ്സലാമു അലൈക്കും, സുപ്രഭാതം' : 'Assalamu Alaikum, good morning'
  }
  if (hour < 17) {
    return lang === 'ml' ? 'അസ്സലാമു അലൈക്കും, ശുഭ ഉച്ചനേരം' : 'Assalamu Alaikum, peaceful afternoon'
  }
  return lang === 'ml' ? 'അസ്സലാമു അലൈക്കും, ശുഭ സായാഹ്നം' : 'Assalamu Alaikum, blessed evening'
}

function App() {
  const [initialState] = useState<InitialState>(() => getInitialState())
  const [language, setLanguage] = useState<LangType>(() => {
    if (typeof window !== 'undefined') {
      return (localStorage.getItem('etsabeeh_language') as LangType) || 'en'
    }
    return 'en'
  })
  const t = useCallback((key: keyof typeof TRANSLATIONS['en']) => {
    return TRANSLATIONS[language][key] || TRANSLATIONS['en'][key] || key
  }, [language])

  const speakTargetCompleted = useCallback((lang: LangType) => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return

    const speakWithVoices = (voices: SpeechSynthesisVoice[]) => {
      const pickVoice = (langs: string[]) =>
        voices.find((v) => langs.some((l) => v.lang.toLowerCase().startsWith(l)))

      if (lang === 'ml') {
        const mlVoice = pickVoice(['ml'])
        if (!mlVoice) return
        const utterance = new SpeechSynthesisUtterance('മാഷാ അള്ളാഹ്')
        utterance.voice = mlVoice
        utterance.lang = mlVoice.lang || 'ml-IN'
        utterance.rate = 0.92
        utterance.pitch = 1
        window.speechSynthesis.cancel()
        window.speechSynthesis.speak(utterance)
        return
      }

      const arabicVoice =
        pickVoice(['ar-sa', 'ar-eg', 'ar']) ||
        voices.find((v) => /maged|tarik|naayf|youssef|khalid|saudi|arabic/i.test(v.name))

      // No Arabic voice → stay silent (chime already celebrates). Never use en-US on Arabic.
      if (!arabicVoice) return

      const utterance = new SpeechSynthesisUtterance('مَاشَاءَ ٱللَّٰه')
      utterance.voice = arabicVoice
      utterance.lang = arabicVoice.lang.toLowerCase().startsWith('ar') ? arabicVoice.lang : 'ar-SA'
      utterance.rate = 0.78
      utterance.pitch = 0.95
      window.speechSynthesis.cancel()
      window.speechSynthesis.speak(utterance)
    }

    const voices = window.speechSynthesis.getVoices()
    if (voices.length > 0) {
      speakWithVoices(voices)
      return
    }

    const onReady = () => {
      window.speechSynthesis.removeEventListener('voiceschanged', onReady)
      speakWithVoices(window.speechSynthesis.getVoices())
    }
    window.speechSynthesis.addEventListener('voiceschanged', onReady)
    window.setTimeout(() => {
      window.speechSynthesis.removeEventListener('voiceschanged', onReady)
      speakWithVoices(window.speechSynthesis.getVoices())
    }, 400)
  }, [])

  const [usthadhReciting, setUsthadhReciting] = useState<boolean>(false)
  const [usthadhGenerating] = useState<boolean>(false)
  const usthadhUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null)
  const usthadhAudioRef = useRef<HTMLAudioElement | null>(null)

  const playRecitationAudio = useCallback((audioDataUrl: string): void => {
    window.speechSynthesis?.cancel()
    const audio = new Audio(audioDataUrl)
    usthadhAudioRef.current = audio
    audio.onplay = () => setUsthadhReciting(true)
    audio.onended = () => {
      setUsthadhReciting(false)
      usthadhAudioRef.current = null
    }
    audio.onerror = () => {
      setUsthadhReciting(false)
      usthadhAudioRef.current = null
      setToast('Could not play the generated recitation audio.')
    }
    setUsthadhReciting(true)
    void audio.play()
    if (navigator.vibrate) navigator.vibrate([15, 30, 15])
  }, [])

  const speakUsthadh = useCallback(async (item: Zikr) => {
    if (typeof window === 'undefined') return

    if (usthadhReciting) {
      window.speechSynthesis?.cancel()
      if (usthadhAudioRef.current) {
        usthadhAudioRef.current.pause()
        usthadhAudioRef.current.currentTime = 0
      }
      setUsthadhReciting(false)
      usthadhUtteranceRef.current = null
      return
    }

    if (item.customRecitationDataUrl) {
      playRecitationAudio(item.customRecitationDataUrl)
      return
    }

    if (!window.speechSynthesis) {
      setToast('Voice playback is not supported on this device.')
      return
    }

    const textToSpeak = (item.fullText || item.arabic || item.title || '').trim()
    if (!textToSpeak) return

    window.speechSynthesis.cancel()

    const doSpeak = (voices: SpeechSynthesisVoice[]) => {
      const utterance = new SpeechSynthesisUtterance(textToSpeak)
      utterance.lang = 'ar-SA'
      utterance.rate = 0.72    // medium ustadh pace
      utterance.pitch = 0.92   // slightly deeper, dignified
      utterance.volume = 1.0

      const arabicVoices = voices.filter((voice) => voice.lang.toLowerCase().startsWith('ar'))
      const arabicMaleVoice =
        arabicVoices.find((voice) => /male|maged|tarik|naayf|youssef|khalid|saudi/i.test(voice.name)) ||
        arabicVoices.find((voice) => voice.lang === 'ar-SA') ||
        arabicVoices.find((voice) => voice.lang === 'ar-EG') ||
        arabicVoices[0]
      if (arabicMaleVoice) {
        utterance.voice = arabicMaleVoice
      } else {
        setToast('Arabic voice not found on this device. Using the closest available voice.')
      }

      utterance.onstart = () => setUsthadhReciting(true)
      utterance.onend   = () => { setUsthadhReciting(false); usthadhUtteranceRef.current = null }
      utterance.onerror = () => { setUsthadhReciting(false); usthadhUtteranceRef.current = null }

      usthadhUtteranceRef.current = utterance

      // Set state immediately so the UI shows active right away
      setUsthadhReciting(true)
      window.speechSynthesis.speak(utterance)
      if (navigator.vibrate) navigator.vibrate([15, 30, 15])
    }

    // getVoices() is async on first load — wait for voiceschanged if empty
    const voices = window.speechSynthesis.getVoices()
    if (voices.length > 0) {
      doSpeak(voices)
    } else {
      const onVoices = () => {
        window.speechSynthesis.removeEventListener('voiceschanged', onVoices)
        doSpeak(window.speechSynthesis.getVoices())
      }
      window.speechSynthesis.addEventListener('voiceschanged', onVoices)
      // Fallback: speak without a specific voice after short delay if event never fires
      setTimeout(() => {
        if (!usthadhUtteranceRef.current) {
          window.speechSynthesis.removeEventListener('voiceschanged', onVoices)
          doSpeak([])
        }
      }, 500)
    }
  }, [playRecitationAudio, usthadhReciting])
  const [tab, setTab] = useState<TabName>('home')
  const [theme, setTheme] = useState<ThemeName>(initialState.theme)
  const [zikrs, setZikrs] = useState<Zikr[]>(initialState.zikrs)
  const [zikrGroups, setZikrGroups] = useState<ZikrGroup[]>(initialState.zikrGroups)
  const [selectedZikrId, setSelectedZikrId] = useState<string>(initialState.selectedZikrId)
  const [events, setEvents] = useState<RecitationEvent[]>(initialState.events)
  const [soundEnabled, setSoundEnabled] = useState<boolean>(initialState.soundEnabled)
  const [globalClickSoundEnabled, setGlobalClickSoundEnabled] = useState<boolean>(initialState.globalClickSoundEnabled)
  const [hapticsEnabled, setHapticsEnabled] = useState<boolean>(initialState.hapticsEnabled)
  const [hapticIntensity, setHapticIntensity] = useState<HapticIntensity>(initialState.hapticIntensity)
  const [notificationsEnabled, setNotificationsEnabled] = useState<boolean>(initialState.notificationsEnabled)
  const [reminders, setReminders] = useState<ReminderPreferences>(initialState.reminders)
  const [lastNotifyMap, setLastNotifyMap] = useState<LastNotifyMap>(initialState.lastNotifyMap)
  const [searchText, setSearchText] = useState<string>('')
  const [activeLibraryFilter, setActiveLibraryFilter] = useState<LibraryFilter>('all')
  const [libraryPane, setLibraryPane] = useState<'browse' | 'circles'>('browse')

  useEffect(() => {
    let cancelled = false
    loadSunnimanzilCatalog().then((catalog) => {
      if (cancelled || catalog.length === 0) return
      setZikrs((current) => {
        const nonSm = current.filter(
          (z) => z.collection !== 'sunnimanzil' && !z.id.startsWith('sm-'),
        )
        const merged = mergeSunnimanzilProgress(catalog, current)
        return [...nonSm, ...merged]
      })
    })
    return () => {
      cancelled = true
    }
  }, [])
  const [authMode, setAuthMode] = useState<'guest' | 'email' | 'google'>(initialState.authMode)
  const [email, setEmail] = useState<string>(initialState.email)
  const [authUser, setAuthUser] = useState<AuthUser | null>(null)
  const [authBusy, setAuthBusy] = useState(false)
  const [vaultPassphrase, setVaultPassphraseState] = useState(() => readVaultPassphrase())
  const [cloudBusy, setCloudBusy] = useState(false)
  const [cloudLastSynced, setCloudLastSynced] = useState<number | null>(null)
  const [volumeCountEnabled, setVolumeCountEnabled] = useState(false)
  const [voiceCountEnabled, setVoiceCountEnabled] = useState(false)
  const [liveRoomOpen, setLiveRoomOpen] = useState(false)
  const [liveRoomTitle, setLiveRoomTitle] = useState('Group Dhikr')
  const [activeLiveRoomCode, setActiveLiveRoomCode] = useState<string | null>(null)
  const [qrSheet, setQrSheet] = useState<{
    open: boolean
    mode: 'share' | 'join'
    name: string
    items: Zikr[]
  }>({ open: false, mode: 'join', name: '', items: [] })
  const [pendingInvite, setPendingInvite] = useState<CircleInvitePayload | null>(null)
  const activeLiveRoomCodeRef = useRef<string | null>(null)
  const authUserRef = useRef<AuthUser | null>(null)
  const [autoAddStepMs, setAutoAddStepMs] = useState<number>(() => {
    if (initialState.autoAddStepMs <= 1800) return 1800
    if (initialState.autoAddStepMs >= 5000) return 5000
    return 3200
  })
  const [dailyGoal, setDailyGoal] = useState<number>(initialState.dailyGoal || 1000)
  const [autoAddEnabled, setAutoAddEnabled] = useState<boolean>(false)
  const [zenMode, setZenMode] = useState<boolean>(false)
  const [tapBursts, setTapBursts] = useState<Array<{ id: string; x: number; y: number }>>([])
  const [milestoneHit, setMilestoneHit] = useState<33 | 66 | 100 | null>(null)
  const [isCelebrating, setIsCelebrating] = useState<boolean>(false)
  const [toast, setToast] = useState<string>(initialState.loadError)
  const [newGroupName, setNewGroupName] = useState<string>('')
  const [activeGroupFilter, setActiveGroupFilter] = useState<string>('all')
  const [geoLocation, setGeoLocation] = useState<Coordinates | null>(null)
  const [, setGeoLoading] = useState<boolean>(false)
  const [geoError, setGeoError] = useState<string>('')
  const [qiblaDirection, setQiblaDirection] = useState<number | null>(null)
  const [prayerTimings, setPrayerTimings] = useState<PrayerTimings | null>(null)
  const [prayerConvention, setPrayerConvention] = useState<PrayerConvention>(() => {
    try {
      const saved = localStorage.getItem('etsabeeh_prayer_convention')
      if (saved && PRAYER_CONVENTIONS.some((c) => c.key === saved)) {
        return saved as PrayerConvention
      }
    } catch {
      /* ignore */
    }
    return 'UmmAlQura'
  })
  const [asrSchool, setAsrSchool] = useState<AsrSchool>(() => {
    try {
      const saved = localStorage.getItem('etsabeeh_asr_school')
      if (saved === 'Hanafi' || saved === 'Shafii') return saved
    } catch {
      /* ignore */
    }
    return 'Shafii'
  })
  const [nextPrayerName, setNextPrayerName] = useState<string>('')
  const [nextPrayerTime, setNextPrayerTime] = useState<string>('')
  const [nextPrayerLeft, setNextPrayerLeft] = useState<string>('')
  const [showAddModal, setShowAddModal] = useState<boolean>(false)
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [isInstallable, setIsInstallable] = useState<boolean>(false)
  const [isStandalone, setIsStandalone] = useState<boolean>(false)
  const [showInstallInstructions, setShowInstallInstructions] = useState<boolean>(false)
  const [detectedOS, setDetectedOS] = useState<'ios' | 'android' | 'desktop'>('desktop')
  const [showIslamicDayModal, setShowIslamicDayModal] = useState<boolean>(false)
  const [islamicEvent, setIslamicEvent] = useState<IslamicEvent | null>(null)
  const [manualAddAmount, setManualAddAmount] = useState<string>('')
  const [sessionStartedAt, setSessionStartedAt] = useState<number>(() => Date.now())
  const [currentTime, setCurrentTime] = useState<Date>(() => new Date())
  const [isEditingCount, setIsEditingCount] = useState<boolean>(false)
  const [editingCountValue, setEditingCountValue] = useState<string>('')
  const [editingZikrId, setEditingZikrId] = useState<string>('')
  const [bulkPasteText, setBulkPasteText] = useState<string>('')
  const [isPreviewOpen, setIsPreviewOpen] = useState<boolean>(false)
  const [previewItems, setPreviewItems] = useState<ImportPreviewItem[]>([])
  const [ocrLoading, setOcrLoading] = useState<boolean>(false)
  const [ocrSourceName, setOcrSourceName] = useState<string>('')
  const [importSourceName, setImportSourceName] = useState<string>('')
  const [importDefaultCategory, setImportDefaultCategory] = useState<Category>('morning')
  const [customTitle, setCustomTitle] = useState<string>('')
  const [customArabic, setCustomArabic] = useState<string>('')
  const [customTransliteration, setCustomTransliteration] = useState<string>('')
  const [customMeaning, setCustomMeaning] = useState<string>('')
  const [customTarget, setCustomTarget] = useState<string>('100')
  const [customCategory, setCustomCategory] = useState<Category>('custom')
  const [customReminderTime, setCustomReminderTime] = useState<string>('')
  const [customUnlimited, setCustomUnlimited] = useState<boolean>(true)
  const [customNotes, setCustomNotes] = useState<string>('')
  const [customMode, setCustomMode] = useState<ZikrMode>('counter')
  const [customFullText, setCustomFullText] = useState<string>('')
  const [contextMenuZikrId, setContextMenuZikrId] = useState<string>('')
  const [readerZikrId, setReaderZikrId] = useState<string>('')
  const [readerTextScale, setReaderTextScale] = useState(1)
  const [morningRoutineActive, setMorningRoutineActive] = useState(false)
  const [isRecordingRecitation, setIsRecordingRecitation] = useState<boolean>(false)
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const longPressOpenedRef = useRef(false)

  const now = currentTime
  const smartContext = getSmartContext(now)
  const zikrsRef = useRef<Zikr[]>(zikrs)
  const zikrGroupsRef = useRef<ZikrGroup[]>(zikrGroups)
  const lastNotifyMapRef = useRef<LastNotifyMap>(lastNotifyMap)
  const imageInputRef = useRef<HTMLInputElement | null>(null)
  const pdfInputRef = useRef<HTMLInputElement | null>(null)
  const recitationInputRef = useRef<HTMLInputElement | null>(null)
  const pointerStartRef = useRef<{ x: number; y: number; time: number } | null>(null)
  const recitationRecorderRef = useRef<MediaRecorder | null>(null)
  const recitationChunksRef = useRef<Blob[]>([])

  const selectedZikr = useMemo(() => {
    const found = zikrs.find((item) => item.id === selectedZikrId)
    return found ?? zikrs[0]
  }, [selectedZikrId, zikrs])

  const dashboardStats = useMemo(() => calculateStats(events, zikrs), [events, zikrs])
  const sevenDayBars = useMemo(() => getSevenDayBars(events), [events])

  const recent = useMemo(() => {
    const recentIds: string[] = []
    for (let index = events.length - 1; index >= 0; index -= 1) {
      const zikrId = events[index].zikrId
      if (!recentIds.includes(zikrId)) {
        recentIds.push(zikrId)
      }
      if (recentIds.length >= 4) {
        break
      }
    }
    return recentIds
      .map((id) => zikrs.find((item) => item.id === id))
      .filter((item): item is Zikr => Boolean(item))
  }, [events, zikrs])

  const filteredLibrary = useMemo(() => {
    const recentIdSet = new Set(recent.map((item) => item.id))

    const byFilter = zikrs.filter((item) => {
      if (activeGroupFilter !== 'all' && item.groupId !== activeGroupFilter) {
        return false
      }
      if (activeLibraryFilter === 'all') {
        return true
      }
      if (activeLibraryFilter === 'favorites') {
        return Boolean(item.isFavorite)
      }
      if (activeLibraryFilter === 'recent') {
        return recentIdSet.has(item.id)
      }
      if (activeLibraryFilter === 'sunnimanzil') {
        return item.collection === 'sunnimanzil' || item.id.startsWith('sm-')
      }
      return item.category === activeLibraryFilter
    })

    const sorted = [...byFilter].sort((a, b) => {
      const aDefaultIndex = DEFAULT_GROUP_ORDER_INDEX.get(a.id)
      const bDefaultIndex = DEFAULT_GROUP_ORDER_INDEX.get(b.id)
      if (typeof aDefaultIndex === 'number' && typeof bDefaultIndex === 'number' && a.groupId === b.groupId) {
        return aDefaultIndex - bDefaultIndex
      }
      if (a.isFavorite && !b.isFavorite) {
        return -1
      }
      if (!a.isFavorite && b.isFavorite) {
        return 1
      }
      if (b.count !== a.count) {
        return b.count - a.count
      }
      const aTime = a.createdAt || 0
      const bTime = b.createdAt || 0
      return bTime - aTime
    })

    if (!searchText.trim()) {
      return sorted
    }

    return sorted.filter((item) => matchesSearch(zikrSearchHaystack(item), searchText))
  }, [activeGroupFilter, activeLibraryFilter, recent, searchText, zikrs])

  const libraryFilterCounts = useMemo(() => {
    const counts: Partial<Record<LibraryFilter, number>> = {
      all: zikrs.length,
      favorites: zikrs.filter((item) => item.isFavorite).length,
      recent: recent.length,
      sunnimanzil: zikrs.filter(
        (item) => item.collection === 'sunnimanzil' || item.id.startsWith('sm-'),
      ).length,
    }
    for (const item of zikrs) {
      counts[item.category] = (counts[item.category] ?? 0) + 1
    }
    return counts
  }, [recent.length, zikrs])

  const effectiveTarget = selectedZikr ? getEffectiveTarget(selectedZikr) : 100

  const completionPercent = selectedZikr ? getProgressPercent(selectedZikr) : 0

  const getLibraryFilterLabel = (filter: { key: LibraryFilter; label: string }): string => {
    const filterLabel = t(`${filter.key}_filter` as keyof typeof TRANSLATIONS['en'])
    if (filterLabel !== `${filter.key}_filter`) {
      return filterLabel
    }
    const tileLabel = t(`tile_${filter.key}` as keyof typeof TRANSLATIONS['en'])
    if (tileLabel !== `tile_${filter.key}`) {
      return tileLabel
    }
    return filter.label
  }

  useEffect(() => {
    zikrsRef.current = zikrs
  }, [zikrs])

  useEffect(() => {
    lastNotifyMapRef.current = lastNotifyMap
  }, [lastNotifyMap])

  useEffect(() => {
    zikrGroupsRef.current = zikrGroups
  }, [zikrGroups])

  useEffect(() => {
    activeLiveRoomCodeRef.current = activeLiveRoomCode
  }, [activeLiveRoomCode])

  useEffect(() => {
    authUserRef.current = authUser
  }, [authUser])

  useEffect(() => {
    void completeGoogleRedirect().then((user) => {
      if (user) {
        setAuthUser(user)
        setAuthMode('google')
        setEmail(user.email)
      }
    })
    return subscribeAuth((user) => {
      setAuthUser(user)
      if (user) {
        setAuthMode('google')
        setEmail(user.email)
        void peekBackupMeta(user.uid).then((meta) => {
          if (meta?.updatedAt) setCloudLastSynced(meta.updatedAt)
        })
      } else {
        setAuthMode('guest')
      }
    })
  }, [])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const inviteCode = params.get('invite')
    const fromHash = parseLocalInviteHash(window.location.hash)
    if (fromHash) {
      setPendingInvite(fromHash)
      return
    }
    if (inviteCode) {
      void fetchCloudInvite(inviteCode).then((payload) => {
        if (payload) setPendingInvite(payload)
      })
    }
  }, [])

  const setVaultPassphrase = (value: string) => {
    setVaultPassphraseState(value)
    if (value.trim()) stashVaultPassphrase(value)
    else clearVaultPassphrase()
  }

  useEffect(() => {
    const payload = {
      theme,
      zikrs: zikrs.map(slimZikrForStorage),
      zikrGroups,
      selectedZikrId,
      events,
      soundEnabled,
      globalClickSoundEnabled,
      hapticsEnabled,
      hapticIntensity,
      notificationsEnabled,
      reminders,
      lastNotifyMap,
      authMode,
      email,
      autoAddStepMs,
      dailyGoal,
    }

    const persist = (data: typeof payload) => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    }

    try {
      const prunedEvents =
        events.length > 4000 ? events.slice(events.length - 4000) : events
      persist({ ...payload, events: prunedEvents })
    } catch (error) {
      const isQuota =
        error instanceof DOMException &&
        (error.name === 'QuotaExceededError' || error.code === 22 || error.code === 1014)
      if (!isQuota) return

      setToast('Storage full — remove custom audio or free space, then try again.')
      try {
        const stripped = {
          ...payload,
          zikrs: payload.zikrs.map((zikr) => {
            const { customRecitationDataUrl: _audio, ...rest } = zikr
            void _audio
            return rest
          }),
        }
        persist(stripped)
      } catch {
        setToast('Could not save — device storage is full.')
      }
    }
  }, [
    authMode,
    autoAddStepMs,
    dailyGoal,
    email,
    events,
    globalClickSoundEnabled,
    hapticsEnabled,
    lastNotifyMap,
    notificationsEnabled,
    reminders,
    selectedZikrId,
    soundEnabled,
    theme,
    hapticIntensity,
    zikrGroups,
    zikrs,
  ])

  useEffect(() => {
    configureHaptics({ enabled: hapticsEnabled, intensity: hapticIntensity })
  }, [hapticsEnabled, hapticIntensity])

  useEffect(() => {
    try {
      const saved = localStorage.getItem('etsabeeh_glow')
      document.documentElement.setAttribute(
        'data-glow',
        saved === 'off' ? 'off' : 'on',
      )
    } catch {
      document.documentElement.setAttribute('data-glow', 'on')
    }
  }, [])

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    const meta = document.querySelector('meta[name="theme-color"]')
    const colors: Record<ThemeName, string> = {
      dark: '#091613',
      light: '#f7f4ec',
      gold: '#2a2114',
      emerald: '#0b2e24',
    }
    if (meta) meta.setAttribute('content', colors[theme] ?? '#091613')
  }, [theme])

  useEffect(() => {
    document.documentElement.lang = language === 'ml' ? 'ml' : 'en'
    document.documentElement.dir = 'ltr'
  }, [language])

  useEffect(() => {
    const tick = () => setCurrentTime(new Date())
    tick()
    const msToNextMinute = 60000 - (Date.now() % 60000) + 50
    let intervalId = 0
    const timeoutId = window.setTimeout(() => {
      tick()
      intervalId = window.setInterval(tick, 30000)
    }, msToNextMinute)
    return () => {
      window.clearTimeout(timeoutId)
      if (intervalId) window.clearInterval(intervalId)
    }
  }, [])

  useEffect(() => {
    setSessionStartedAt(Date.now())
    setManualAddAmount('')
  }, [selectedZikrId])

  useEffect(() => {
    setShowAddModal(false)
    setIsPreviewOpen(false)
    setShowIslamicDayModal(false)
    setShowInstallInstructions(false)
    setContextMenuZikrId('')
    if (tab !== 'library') {
      setReaderZikrId('')
    }
  }, [tab])

  useEffect(() => {
    const lockScroll =
      showAddModal ||
      isPreviewOpen ||
      showIslamicDayModal ||
      showInstallInstructions ||
      liveRoomOpen ||
      qrSheet.open ||
      Boolean(readerZikrId) ||
      Boolean(contextMenuZikrId)

    if (lockScroll) {
      document.body.classList.add('modal-open')
      document.documentElement.classList.add('modal-open')
    } else {
      document.body.classList.remove('modal-open')
      document.documentElement.classList.remove('modal-open')
    }
    return () => {
      document.body.classList.remove('modal-open')
      document.documentElement.classList.remove('modal-open')
    }
  }, [
    showAddModal,
    isPreviewOpen,
    showIslamicDayModal,
    showInstallInstructions,
    liveRoomOpen,
    qrSheet.open,
    readerZikrId,
    contextMenuZikrId,
  ])

  useEffect(() => {
    if (!toast) {
      return
    }
    const longLived = /fail|error|corrupt|full|denied|could not|check passphrase/i.test(toast)
    const timeout = window.setTimeout(() => setToast(''), longLived ? 6000 : 2400)
    return () => window.clearTimeout(timeout)
  }, [toast])

  const tabHistoryRef = useRef<TabName[]>(['home'])

  const navigateTab = useCallback((next: TabName) => {
    setTab((current) => {
      if (current === next) return current
      const history = tabHistoryRef.current
      const last = history[history.length - 1]
      if (last !== next) {
        tabHistoryRef.current = [...history, next].slice(-32)
      }
      try {
        window.history.pushState({ etsabeehNav: true, tab: next }, '')
      } catch {
        /* ignore */
      }
      window.requestAnimationFrame(() => {
        document.querySelector('.san-shell')?.scrollTo({ top: 0 })
      })
      return next
    })
  }, [])

  const goBack = useCallback((): boolean => {
    if (isPreviewOpen) {
      setIsPreviewOpen(false)
      return true
    }
    if (showAddModal) {
      setShowAddModal(false)
      return true
    }
    if (showInstallInstructions) {
      setShowInstallInstructions(false)
      return true
    }
    if (showIslamicDayModal) {
      setShowIslamicDayModal(false)
      return true
    }
    if (contextMenuZikrId) {
      setContextMenuZikrId('')
      return true
    }
    if (readerZikrId) {
      setReaderZikrId('')
      return true
    }

    const history = tabHistoryRef.current
    if (history.length > 1) {
      const nextHistory = history.slice(0, -1)
      const prev = nextHistory[nextHistory.length - 1] ?? 'home'
      tabHistoryRef.current = nextHistory.length ? nextHistory : ['home']
      setTab(prev)
      return true
    }

    if (tab !== 'home') {
      tabHistoryRef.current = ['home']
      setTab('home')
      return true
    }

    return false
  }, [
    contextMenuZikrId,
    isPreviewOpen,
    readerZikrId,
    showAddModal,
    showInstallInstructions,
    showIslamicDayModal,
    tab,
  ])

  const goBackRef = useRef(goBack)
  useEffect(() => {
    goBackRef.current = goBack
  }, [goBack])

  const edgeSwipe = useEdgeSwipeBack({
    // Touch phones only — desktop wheel scroll must stay untouched.
    enabled: typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches,
    onBack: () => goBackRef.current(),
  })

  useEffect(() => {
    try {
      window.history.replaceState({ etsabeehNav: true }, '')
    } catch {
      /* ignore */
    }

    const onPopState = () => {
      if (goBackRef.current()) {
        try {
          window.history.pushState({ etsabeehNav: true }, '')
        } catch {
          /* ignore */
        }
      }
      // If goBack is false, allow the browser to leave — do not re-trap history.
    }

    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  useEffect(() => {
    if (!notificationsEnabled || typeof Notification === 'undefined') {
      return
    }

    const schedule: Record<keyof ReminderPreferences, string> = {
      morning: '07:00',
      fajr: prayerTimings?.fajr || '05:30',
      maghrib: prayerTimings?.maghrib || '18:30',
      sleep: '22:30',
      friday: '10:00',
      ramadan: '20:00',
    }

    const labels: Record<keyof ReminderPreferences, string> = {
      morning: 'Morning Adhkar',
      fajr: 'After Fajr Dhikr',
      maghrib: 'After Maghrib Dhikr',
      sleep: 'Before Sleep Adhkar',
      friday: 'Friday Dhikr',
      ramadan: 'Ramadan Dhikr',
    }

    const checkReminders = (): void => {
      if (Notification.permission !== 'granted') {
        return
      }

      const checkTime = new Date()
      const hh = `${checkTime.getHours()}`.padStart(2, '0')
      const mm = `${checkTime.getMinutes()}`.padStart(2, '0')
      const timeNow = `${hh}:${mm}`
      const dateNow = getDateKey(checkTime)
      const context = getSmartContext(checkTime)

      let didNotify = false
      const nextMap: LastNotifyMap = { ...lastNotifyMapRef.current }

      for (const key of Object.keys(reminders) as Array<keyof ReminderPreferences>) {
        if (!reminders[key]) {
          continue
        }
        if (schedule[key] !== timeNow) {
          continue
        }
        if (nextMap[key] === dateNow) {
          continue
        }
        if (key === 'friday' && !context.isFriday) {
          continue
        }
        if (key === 'ramadan' && !context.isRamadan) {
          continue
        }

        new Notification(`Etsabeeh Reminder: ${labels[key]}`, {
          body: 'Your dhikr moment is here. Keep your heart alive with remembrance.',
          icon: '/favicon.svg',
        })
        nextMap[key] = dateNow
        didNotify = true
      }

      // Per-zikr custom reminderTime (HH:MM) while the app is open.
      for (const zikr of zikrsRef.current) {
        const rt = zikr.reminderTime?.trim()
        if (!rt || rt !== timeNow) continue
        const customKey = `zikr:${zikr.id}` as keyof LastNotifyMap
        if ((nextMap as Record<string, string>)[customKey] === dateNow) continue
        new Notification(`Etsabeeh: ${zikr.title}`, {
          body: 'Time for your set reminder.',
          icon: '/favicon.svg',
        })
        ;(nextMap as Record<string, string>)[customKey] = dateNow
        didNotify = true
      }

      if (didNotify) {
        setLastNotifyMap(nextMap)
      }
    }

    checkReminders()
    const interval = window.setInterval(checkReminders, 60000)

    return () => {
      window.clearInterval(interval)
    }
  }, [notificationsEnabled, reminders, prayerTimings])

  const requestGeoLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoError('Geolocation is not supported on this device.')
      return
    }

    setGeoLoading(true)
    setGeoError('')
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGeoLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        })
        setGeoLoading(false)
        setGeoError('')
      },
      (error) => {
        setGeoLoading(false)
        setGeoError(error.code === 1
          ? 'Location access denied. Enable location for qiblah and prayer times.'
          : 'Could not determine your location. Try again.')
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
      },
    )
  }, [])

  useEffect(() => {
    if (tab === 'qibla' && !geoLocation) {
      requestGeoLocation()
    }
  }, [tab, geoLocation, requestGeoLocation])

  useEffect(() => {
    if (!geoLocation) {
      return
    }

    const method =
      PRAYER_CONVENTIONS.find((c) => c.key === prayerConvention)?.method ?? 4
    const school = asrSchool === 'Hanafi' ? 1 : 0
    let cancelled = false

    const loadPrayerAndQiblah = async (): Promise<void> => {
      try {
        const { latitude, longitude } = geoLocation
        const [qiblaResponse, prayerResponse] = await Promise.all([
          fetch(`https://api.aladhan.com/v1/qibla/${latitude}/${longitude}`),
          fetch(
            `https://api.aladhan.com/v1/timings?latitude=${latitude}&longitude=${longitude}&method=${method}&school=${school}`,
          ),
        ])

        if (cancelled) return

        const qiblaJson = await qiblaResponse.json()
        const prayerJson = await prayerResponse.json()
        if (cancelled) return

        if (Number.isFinite(Number(qiblaJson?.data?.direction))) {
          setQiblaDirection(Number(qiblaJson.data.direction))
        }

        const raw = prayerJson?.data?.timings
        if (raw) {
          setPrayerTimings({
            fajr: String(raw.Fajr ?? '').split(' ')[0],
            sunrise: String(raw.Sunrise ?? '').split(' ')[0] || undefined,
            dhuhr: String(raw.Dhuhr ?? '').split(' ')[0],
            asr: String(raw.Asr ?? '').split(' ')[0],
            maghrib: String(raw.Maghrib ?? '').split(' ')[0],
            isha: String(raw.Isha ?? '').split(' ')[0],
          })
        }
      } catch {
        if (!cancelled) {
          setGeoError('Unable to fetch qiblah and prayer times right now.')
        }
      }
    }

    void loadPrayerAndQiblah()
    return () => {
      cancelled = true
    }
  }, [geoLocation, prayerConvention, asrSchool])

  useEffect(() => {
    try {
      localStorage.setItem('etsabeeh_prayer_convention', prayerConvention)
    } catch {
      /* ignore */
    }
  }, [prayerConvention])

  useEffect(() => {
    try {
      localStorage.setItem('etsabeeh_asr_school', asrSchool)
    } catch {
      /* ignore */
    }
  }, [asrSchool])

  useEffect(() => {
    if (!prayerTimings) {
      return
    }

    const prayerOrder: Array<{ key: keyof PrayerTimings; label: string }> = [
      { key: 'fajr', label: 'Fajr' },
      { key: 'dhuhr', label: 'Dhuhr' },
      { key: 'asr', label: 'Asr' },
      { key: 'maghrib', label: 'Maghrib' },
      { key: 'isha', label: 'Isha' },
    ]

    const updateNextPrayer = (): void => {
      const nowDate = new Date()
      const entries = prayerOrder.map((entry) => ({
        label: entry.label,
        when: parsePrayerTimeToToday(prayerTimings[entry.key] || '00:00'),
      }))

      let next = entries.find((entry) => entry.when.getTime() > nowDate.getTime())
      if (!next) {
        const tomorrowFajr = parsePrayerTimeToToday(prayerTimings.fajr)
        tomorrowFajr.setDate(tomorrowFajr.getDate() + 1)
        next = {
          label: 'Fajr',
          when: tomorrowFajr,
        }
      }

      setNextPrayerName(next.label)
      setNextPrayerTime(next.when.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))
      setNextPrayerLeft(formatTimeLeft(next.when.getTime() - nowDate.getTime()))
    }

    updateNextPrayer()
    const interval = window.setInterval(updateNextPrayer, 30000)
    return () => {
      window.clearInterval(interval)
    }
  }, [prayerTimings])

  const getOrderedGroupItems = useCallback((groupId: string): Zikr[] => {
    const group = zikrGroupsRef.current.find((item) => item.id === groupId)
    const groupItems = zikrsRef.current.filter((item) => item.groupId === groupId)
    if (!group) {
      return groupItems
    }

    const groupItemMap = new Map(groupItems.map((item) => [item.id, item]))
    const ordered = group.zikrIds
      .map((id) => groupItemMap.get(id))
      .filter((item): item is Zikr => Boolean(item))
    const orderedIds = new Set(ordered.map((item) => item.id))
    const missing = groupItems.filter((item) => !orderedIds.has(item.id))
    return [...ordered, ...missing]
  }, [])

  const advanceToNextInGroup = useCallback((zikrId: string): void => {
    const source = zikrsRef.current.find((item) => item.id === zikrId)
    if (!source?.groupId) {
      return
    }
    const ordered = getOrderedGroupItems(source.groupId)
    const index = ordered.findIndex((item) => item.id === zikrId)
      const next = index >= 0 ? ordered[index + 1] : null
      if (!next) {
        setToast('Group completed. MashaAllah.')
        return
      }
    setSelectedZikrId(next.id)
    setReaderZikrId((current) => (current === zikrId ? next.id : current))
    setSessionStartedAt(Date.now())
    setToast(`Next in group: ${next.title}`)
  }, [getOrderedGroupItems])

  const setCountById = useCallback((zikrId: string, newCount: number): void => {
    const targetZikr = zikrsRef.current.find((item) => item.id === zikrId)
    if (!targetZikr) {
      return
    }

    const updatedCount = Math.max(0, newCount)
    if (updatedCount === targetZikr.count) {
      return
    }

    setZikrs((current) =>
      current.map((item) =>
        item.id === zikrId
          ? {
              ...item,
              count: updatedCount,
            }
          : item,
      ),
    )

    if (isTargetBasedZikr(targetZikr) && targetZikr.count < targetZikr.target && updatedCount >= targetZikr.target) {
      setIsCelebrating(true)
      const text = language === 'ml' ? 'മാഷാ അള്ളാഹ്' : 'ما شاء الله'
      setToast(text)
      if (soundEnabled) {
        playTargetCompletedSound()
      }
      speakTargetCompleted(language)
      window.setTimeout(() => advanceToNextInGroup(zikrId), 950)
      window.setTimeout(() => {
        setIsCelebrating(false)
      }, 2500)
    }

    const diff = updatedCount - targetZikr.count
    if (diff > 0) {
      setEvents((current) => [
        ...current,
        {
          id: makeId('event'),
          zikrId,
          amount: diff,
          timestamp: Date.now(),
          dayKey: getDateKey(new Date()),
        },
      ])
    } else if (diff < 0) {
      setEvents((current) => [
        ...current,
        {
          id: makeId('event'),
          zikrId,
          amount: diff,
          timestamp: Date.now(),
          dayKey: getDateKey(new Date()),
        },
      ])
    }

    // Keep ref in sync for rapid manual edits overlapping taps.
    zikrsRef.current = zikrsRef.current.map((item) =>
      item.id === zikrId ? { ...item, count: updatedCount } : item,
    )
  }, [advanceToNextInGroup, language, soundEnabled, speakTargetCompleted])

  const updateCountDirectly = (newCount: number): void => {
    if (!selectedZikr) {
      return
    }
    setCountById(selectedZikr.id, newCount)
  }

  const incrementById = useCallback((zikrId: string, amount: number): void => {
    const targetZikr = zikrsRef.current.find((item) => item.id === zikrId)
    if (!targetZikr) {
      return
    }

    const previousCount = targetZikr.count
    const updatedCount = Math.max(0, previousCount + amount)
    if (updatedCount === previousCount) {
      return
    }

    // Keep ref in sync immediately so rapid taps don't both read the same stale count.
    zikrsRef.current = zikrsRef.current.map((item) =>
      item.id === zikrId ? { ...item, count: updatedCount } : item,
    )

    setZikrs((current) =>
      current.map((item) =>
        item.id === zikrId
          ? {
              ...item,
              count: updatedCount,
            }
          : item,
      ),
    )

    const justCompleted =
      isTargetBasedZikr(targetZikr) &&
      previousCount < targetZikr.target &&
      updatedCount >= targetZikr.target

    if (justCompleted) {
      setIsCelebrating(true)
      const text = language === 'ml' ? 'മാഷാ അള്ളാഹ്' : 'ما شاء الله'
      setToast(text)
      haptic('success')
      if (soundEnabled) {
        playTargetCompletedSound()
      }
      speakTargetCompleted(language)
      window.setTimeout(() => advanceToNextInGroup(zikrId), 950)
      window.setTimeout(() => {
        setIsCelebrating(false)
      }, 2500)
    }

    if (amount > 0) {
      setEvents((current) => [
        ...current,
        {
          id: makeId('event'),
          zikrId,
          amount,
          timestamp: Date.now(),
          dayKey: getDateKey(new Date()),
        },
      ])

      const loopValue = updatedCount % 100
      const milestone: 33 | 66 | 100 | null =
        updatedCount === 33 || loopValue === 33
          ? 33
          : updatedCount === 66 || loopValue === 66
            ? 66
            : updatedCount > 0 && (updatedCount === 100 || loopValue === 0)
              ? 100
              : null

      if (milestone) {
        setMilestoneHit(milestone)
        if (soundEnabled) playMilestoneSound(milestone)
        if (!justCompleted) haptic('milestone')
        window.setTimeout(() => setMilestoneHit(null), 900)
      } else if (!justCompleted) {
        haptic('bead')
      }
    } else if (amount < 0) {
      setEvents((current) => [
        ...current,
        {
          id: makeId('event'),
          zikrId,
          amount,
          timestamp: Date.now(),
          dayKey: getDateKey(new Date()),
        },
      ])
      haptic('impact')
    }

    if (amount > 0 && soundEnabled) {
      playTapSound()
    }
  }, [advanceToNextInGroup, soundEnabled, language, speakTargetCompleted])

  const stopCounterTapPropagation = (event: React.PointerEvent<HTMLElement>): void => {
    event.stopPropagation()
  }

  const handleAppPointerDown = (event: React.PointerEvent<HTMLDivElement>): void => {
    if (!globalClickSoundEnabled) {
      return
    }
    const target = event.target as HTMLElement
    if (target.closest('[data-silent-click="true"]')) {
      return
    }
    try {
      playUiClickSound()
    } catch {
      // Audio permissions and browser autoplay policies must never block UI actions.
    }
  }

  const handleCounterPointerDown = (event: React.PointerEvent<HTMLElement>): void => {
    const target = event.target as HTMLElement
    if (target.closest('[data-counter-control="true"]')) {
      return
    }
    pointerStartRef.current = {
      x: event.clientX,
      y: event.clientY,
      time: Date.now(),
    }
  }

  const handleCounterPointerUp = (event: React.PointerEvent<HTMLElement>): void => {
    if (!pointerStartRef.current) {
      return
    }
    const start = pointerStartRef.current
    pointerStartRef.current = null

    const target = event.target as HTMLElement
    if (target.closest('[data-counter-control="true"]')) {
      return
    }
    if (!selectedZikr) {
      return
    }

    const dx = event.clientX - start.x
    const dy = event.clientY - start.y
    const distance = Math.sqrt(dx * dx + dy * dy)
    const elapsed = Date.now() - start.time

    // If they moved the cursor by more than 12px or held it for more than 400ms, assume drag/scroll
    if (distance > 12 || elapsed > 400) {
      return
    }

    const rect = event.currentTarget.getBoundingClientRect()
    const burstId = makeId('tap')
    const x = event.clientX - rect.left
    const y = event.clientY - rect.top

    setTapBursts((current) => [...current.slice(-6), { id: burstId, x, y }])
    incrementById(selectedZikr.id, 1)

    window.setTimeout(() => {
      setTapBursts((current) => current.filter((item) => item.id !== burstId))
    }, 700)
  }

  const updateCount = useCallback((amount: number): void => {
    const selected = zikrsRef.current.find((z) => z.id === selectedZikrId)
    if (!selected) {
      return
    }
    incrementById(selected.id, amount)
    if (amount > 0 && activeLiveRoomCodeRef.current && authUserRef.current) {
      void beatLiveRoom(activeLiveRoomCodeRef.current, authUserRef.current.uid, amount).catch(() => {
        /* offline — local count still saved */
      })
    }
  }, [incrementById, selectedZikrId])

  useVolumeCount({
    enabled: volumeCountEnabled,
    active: tab === 'counter',
    onIncrement: () => updateCount(1),
  })

  useVoiceCount({
    enabled: voiceCountEnabled,
    active: tab === 'counter',
    phrases: selectedZikr
      ? [selectedZikr.arabic, selectedZikr.transliteration || ''].filter(Boolean)
      : undefined,
    onIncrement: () => updateCount(1),
  })

  const handleGoogleSignIn = async (): Promise<void> => {
    setAuthBusy(true)
    try {
      const user = await signInWithGoogle()
      setAuthUser(user)
      setAuthMode('google')
      setEmail(user.email)
      setToast(`Signed in as ${user.displayName}`)
      haptic('success')
    } catch (error) {
      if (error instanceof Error && error.message === 'redirect') {
        setToast('Redirecting to Google…')
        return
      }
      setToast(error instanceof Error ? error.message : 'Google sign-in failed')
    } finally {
      setAuthBusy(false)
    }
  }

  const handleSignOut = async (): Promise<void> => {
    setAuthBusy(true)
    try {
      await signOutUser()
      setAuthUser(null)
      setAuthMode('guest')
      clearVaultPassphrase()
      setVaultPassphraseState('')
      setCloudLastSynced(null)
      setActiveLiveRoomCode(null)
      setLiveRoomOpen(false)
      setToast('Signed out — data stays on this device')
    } catch {
      setToast('Could not sign out')
    } finally {
      setAuthBusy(false)
    }
  }

  const handleCloudBackup = async (): Promise<void> => {
    if (!authUser) {
      setToast('Sign in with Google to use cloud backup')
      return
    }
    const phrase = vaultPassphrase.trim()
    if (!phrase) {
      setToast('Enter a vault passphrase first')
      return
    }
    setCloudBusy(true)
    try {
      const plaintext = localStorage.getItem(STORAGE_KEY) || '{}'
      await pushEncryptedBackup(authUser.uid, plaintext, phrase, authUser.email)
      const now = Date.now()
      setCloudLastSynced(now)
      stashVaultPassphrase(phrase)
      setToast('Encrypted backup saved to cloud')
      haptic('success')
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Cloud backup failed')
    } finally {
      setCloudBusy(false)
    }
  }

  const handleCloudRestore = async (): Promise<void> => {
    if (!authUser) {
      setToast('Sign in with Google to restore')
      return
    }
    const phrase = vaultPassphrase.trim()
    if (!phrase) {
      setToast('Enter your vault passphrase')
      return
    }
    if (
      !window.confirm(
        'Restore will replace all dhikr, history, and settings on this device with the cloud vault. Continue?',
      )
    ) {
      return
    }
    setCloudBusy(true)
    try {
      const { json, meta } = await pullEncryptedBackup(authUser.uid, phrase)
      const parsed = JSON.parse(json) as {
        zikrs?: Zikr[]
        zikrGroups?: ZikrGroup[]
        events?: RecitationEvent[]
        selectedZikrId?: string
        theme?: ThemeName
        dailyGoal?: number
      }
      if (!Array.isArray(parsed.zikrs) || parsed.zikrs.length === 0) {
        throw new Error('Backup has no zikrs')
      }
      setZikrs(parsed.zikrs)
      if (Array.isArray(parsed.zikrGroups)) setZikrGroups(parsed.zikrGroups)
      if (Array.isArray(parsed.events)) setEvents(parsed.events)
      if (parsed.selectedZikrId) setSelectedZikrId(parsed.selectedZikrId)
      if (parsed.theme) setTheme(parsed.theme)
      if (typeof parsed.dailyGoal === 'number') setDailyGoal(parsed.dailyGoal)
      localStorage.setItem(STORAGE_KEY, json)
      if (meta.updatedAt) setCloudLastSynced(meta.updatedAt)
      stashVaultPassphrase(phrase)
      setToast('Cloud vault restored to this device')
      haptic('success')
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Restore failed — check passphrase')
    } finally {
      setCloudBusy(false)
    }
  }

  const importCircleInvite = (payload: CircleInvitePayload): void => {
    const allowed = new Set([
      'daily',
      'morning',
      'evening',
      'friday',
      'ramadan',
      'laylatul-qadr',
      'swalath',
      'dua',
      'mowlid',
      'quran',
      'hajj-umrah',
      'protection',
      'arafa',
      'custom',
    ])
    const groupId = makeId('group')
    const nextZikrs: Zikr[] = payload.zikrs.map((item, index) => {
      const category =
        item.category && allowed.has(item.category) ? (item.category as Category) : 'custom'
      return {
        id: makeId('invite'),
        title: item.title || `Dhikr ${index + 1}`,
        arabic: item.arabic || '',
        transliteration: item.transliteration || '',
        meaning: item.meaning || '',
        target: Math.max(1, Number(item.target) || 33),
        count: 0,
        category,
        unlimited: Boolean(item.unlimited),
        mode: item.mode === 'reader' ? 'reader' : 'counter',
        fullText: item.fullText,
        groupId,
        notes: `Imported from invite · ${payload.name}`,
      }
    })
    if (nextZikrs.length === 0) {
      setToast('Invite had no dhikr to import')
      setPendingInvite(null)
      return
    }
    const group: ZikrGroup = {
      id: groupId,
      name: payload.name || 'Shared Circle',
      zikrIds: nextZikrs.map((z) => z.id),
      createdAt: Date.now(),
    }
    setZikrs((current) => [...nextZikrs, ...current])
    setZikrGroups((current) => [group, ...current])
    setLibraryPane('circles')
    navigateTab('library')
    setPendingInvite(null)
    setToast(`Imported circle “${group.name}”`)
    try {
      const url = new URL(window.location.href)
      url.searchParams.delete('invite')
      url.hash = ''
      window.history.replaceState({}, '', url.pathname + url.search)
    } catch {
      /* ignore */
    }
  }

  const handleRecitationUpload = (event: React.ChangeEvent<HTMLInputElement>): void => {
    const file = event.target.files?.[0]
    if (!file || !selectedZikr) {
      return
    }
    if (!file.type.startsWith('audio/')) {
      setToast('Please choose an audio file.')
      event.target.value = ''
      return
    }
    if (file.size > 4 * 1024 * 1024) {
      setToast('Use a short audio clip under 4 MB for offline storage.')
      event.target.value = ''
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : ''
      if (!result) {
        setToast('Could not read that audio file.')
        return
      }
      updateZikr(selectedZikr.id, {
        customRecitationDataUrl: result,
        customRecitationName: file.name,
      })
      setToast('Custom reciter audio saved for this zikr.')
    }
    reader.onerror = () => setToast('Could not read that audio file.')
    reader.readAsDataURL(file)
    event.target.value = ''
  }

  const startRecitationRecording = async (): Promise<void> => {
    if (!selectedZikr) {
      return
    }
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setToast('Voice recording is not supported in this browser.')
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      recitationChunksRef.current = []
      const recorder = new MediaRecorder(stream)
      recitationRecorderRef.current = recorder

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          recitationChunksRef.current.push(event.data)
        }
      }

      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop())
        const blob = new Blob(recitationChunksRef.current, { type: recorder.mimeType || 'audio/webm' })
        if (blob.size > 4 * 1024 * 1024) {
          setToast('Recording is too long. Keep it under 4 MB.')
          setIsRecordingRecitation(false)
          return
        }

        const reader = new FileReader()
        reader.onload = () => {
          const result = typeof reader.result === 'string' ? reader.result : ''
          if (!result) {
            setToast('Could not save the recording.')
            return
          }
          updateZikr(selectedZikr.id, {
            customRecitationDataUrl: result,
            customRecitationName: `${AUTHORIZED_RECITER_NAME} recording - ${selectedZikr.title}`,
          })
          setToast(`${AUTHORIZED_RECITER_NAME} recording saved for this zikr.`)
        }
        reader.onerror = () => setToast('Could not save the recording.')
        reader.readAsDataURL(blob)
        setIsRecordingRecitation(false)
      }

      recorder.start()
      setIsRecordingRecitation(true)
      setToast(`Recording ${selectedZikr.title}. Use the approved ${AUTHORIZED_RECITER_NAME} voice, then tap Stop.`)
    } catch {
      setToast('Microphone permission was not granted.')
      setIsRecordingRecitation(false)
    }
  }

  const stopRecitationRecording = (): void => {
    const recorder = recitationRecorderRef.current
    if (!recorder || recorder.state === 'inactive') {
      setIsRecordingRecitation(false)
      return
    }
    recorder.stop()
  }

  const removeCustomRecitation = (): void => {
    if (!selectedZikr) {
      return
    }
    updateZikr(selectedZikr.id, {
      customRecitationDataUrl: undefined,
      customRecitationName: undefined,
    })
    setToast('Custom reciter audio removed.')
  }

  const addManualAmount = (): void => {
    const amount = Number(manualAddAmount)
    if (!Number.isFinite(amount) || amount <= 0) {
      setToast('Enter a number greater than 0.')
      return
    }
    updateCount(Math.round(amount))
    setManualAddAmount('')
  }

  useEffect(() => {
    if (!autoAddEnabled || tab !== 'counter' || !selectedZikrId) {
      return
    }

    let timeoutId = 0
    const tick = () => {
      const latest = zikrsRef.current.find((item) => item.id === selectedZikrId)
      if (!latest) {
        return
      }
      if (isTargetBasedZikr(latest) && latest.count >= latest.target) {
        setAutoAddEnabled(false)
        return
      }
      incrementById(selectedZikrId, 1)
      const adjustedDelay = Math.max(900, Math.round(getSmartAutoDelayMs(latest) * (autoAddStepMs / 3200)))
      timeoutId = window.setTimeout(tick, adjustedDelay)
    }

    const latest = zikrsRef.current.find((item) => item.id === selectedZikrId)
    const initialDelay = latest
      ? Math.max(900, Math.round(getSmartAutoDelayMs(latest) * (autoAddStepMs / 3200)))
      : autoAddStepMs
    timeoutId = window.setTimeout(tick, initialDelay)

    return () => {
      window.clearTimeout(timeoutId)
    }
  }, [autoAddEnabled, autoAddStepMs, incrementById, selectedZikrId, tab])

  const [confirmResetOpen, setConfirmResetOpen] = useState(false)

  const resetSelected = (): void => {
    if (!selectedZikr) return
    setConfirmResetOpen(true)
  }

  const confirmReset = (): void => {
    if (!selectedZikr) return
    const cleared = selectedZikr.count
    setZikrs((current) =>
      current.map((item) =>
        item.id === selectedZikr.id ? { ...item, count: 0 } : item,
      ),
    )
    if (cleared > 0) {
      setEvents((current) => [
        ...current,
        {
          id: makeId('event'),
          zikrId: selectedZikr.id,
          amount: -cleared,
          timestamp: Date.now(),
          dayKey: getDateKey(new Date()),
        },
      ])
    }
    setConfirmResetOpen(false)
    setToast('Counter reset.')
  }

  const toggleFavorite = (id: string): void => {
    const target = zikrs.find((item) => item.id === id)
    const nextFavorite = !target?.isFavorite
    setZikrs((current) =>
      current.map((item) =>
        item.id === id
          ? {
              ...item,
              isFavorite: nextFavorite,
            }
          : item,
      ),
    )
    if (target) {
      setToast(nextFavorite ? `Pinned: ${target.title}` : `Unpinned: ${target.title}`)
    }
  }

  const updateZikr = (id: string, patch: Partial<Zikr>): void => {
    setZikrs((current) => current.map((item) => (item.id === id ? { ...item, ...patch } : item)))
  }

  const assignZikrToGroup = (zikrId: string, groupId?: string): void => {
    setZikrs((current) => current.map((item) => (item.id === zikrId ? { ...item, groupId } : item)))
    setZikrGroups((current) =>
      current.map((group) => {
        const withoutItem = group.zikrIds.filter((id) => id !== zikrId)
        if (group.id !== groupId) {
          return { ...group, zikrIds: withoutItem }
        }
        return { ...group, zikrIds: [...withoutItem, zikrId] }
      }),
    )
  }

  const createGroupFromZikr = (item: Zikr): void => {
    const suggested = `${item.category === 'evening' ? 'Evening' : item.category === 'morning' ? 'Morning' : 'Zikr'} Group`
    const name = window.prompt('Group name', suggested)?.trim()
    if (!name) {
      return
    }
    const nextGroup: ZikrGroup = {
      id: makeId('group'),
      name,
      zikrIds: [item.id],
      createdAt: Date.now(),
    }
    setZikrGroups((current) => [nextGroup, ...current])
    setZikrs((current) => current.map((zikr) => (zikr.id === item.id ? { ...zikr, groupId: nextGroup.id } : zikr)))
    setActiveGroupFilter(nextGroup.id)
    setToast('Group created and zikr added.')
  }

  const moveZikrInGroup = (zikrId: string, direction: -1 | 1): void => {
    const item = zikrsRef.current.find((zikr) => zikr.id === zikrId)
    if (!item?.groupId) {
      setToast('Add this zikr to a group first.')
      return
    }
    const orderedIds = getOrderedGroupItems(item.groupId).map((zikr) => zikr.id)
    const index = orderedIds.indexOf(zikrId)
    const nextIndex = index + direction
    if (index < 0 || nextIndex < 0 || nextIndex >= orderedIds.length) {
      setToast('Already at the edge of this group.')
      return
    }
    const nextOrder = [...orderedIds]
    const [moved] = nextOrder.splice(index, 1)
    nextOrder.splice(nextIndex, 0, moved)
    setZikrGroups((current) =>
      current.map((group) => (group.id === item.groupId ? { ...group, zikrIds: nextOrder } : group)),
    )
    setToast(direction < 0 ? 'Moved earlier in group.' : 'Moved later in group.')
  }

  const handleCreateGroup = (overrideName?: string): string | undefined => {
    const name = (overrideName ?? newGroupName).trim()
    if (!name) {
      setToast('Please enter a group name.')
      return undefined
    }
    const exists = zikrGroups.some((group) => group.name.toLowerCase() === name.toLowerCase())
    if (exists) {
      setToast('A group with this name already exists.')
      return undefined
    }

    const nextGroup: ZikrGroup = {
      id: makeId('group'),
      name,
      zikrIds: [],
      createdAt: Date.now(),
    }
    setZikrGroups((current) => [nextGroup, ...current])
    setNewGroupName('')
    setActiveGroupFilter(nextGroup.id)
    setToast(`Created dhikr circle: “${name}”`)
    return nextGroup.id
  }

  const launchCircleSequence = (items: Zikr[], title: string): void => {
    if (!items.length) {
      setToast('This circle is empty — add dhikr first.')
      return
    }
    const nextItem =
      items.find((item) => {
        if (item.unlimited) return item.count <= 0
        return item.count < Math.max(1, item.target)
      }) ?? items[0]
    haptic('navigation')
    setToast(`Opening ${title}`)
    if (nextItem.mode === 'reader') {
      setReaderZikrId(nextItem.id)
      return
    }
    setSelectedZikrId(nextItem.id)
    navigateTab('counter')
  }

  const handleDeleteGroup = (id: string): void => {
    setZikrGroups((current) => current.filter((group) => group.id !== id))
    setZikrs((current) => current.map((item) => (item.groupId === id ? { ...item, groupId: undefined } : item)))
    if (activeGroupFilter === id) {
      setActiveGroupFilter('all')
    }
    setToast('Group deleted.')
  }

  const deleteZikr = (id: string): void => {
    const currentItems = zikrsRef.current
    if (currentItems.length <= 1) {
      setToast('At least one zikr must remain in your library.')
      return
    }
    const target = currentItems.find((item) => item.id === id)
    if (!window.confirm(`Remove “${target?.title ?? 'this dhikr'}” from your library?`)) {
      return
    }
    const nextItems = currentItems.filter((item) => item.id !== id)
    setZikrs(nextItems)
    setEvents((current) => current.filter((entry) => entry.zikrId !== id))
    setZikrGroups((current) =>
      current.map((group) => ({
        ...group,
        zikrIds: group.zikrIds.filter((zikrId) => zikrId !== id),
      })),
    )
    if (!nextItems.some((item) => item.id === selectedZikrId)) {
      setSelectedZikrId(nextItems[0].id)
    }
    setToast('Zikr removed from library.')
  }

  const contextMenuZikr = useMemo(() => zikrs.find((z) => z.id === contextMenuZikrId) ?? null, [contextMenuZikrId, zikrs])
  const readerZikr = useMemo(() => zikrs.find((z) => z.id === readerZikrId) ?? null, [readerZikrId, zikrs])
  const readerGroupItems = useMemo(() => (readerZikr?.groupId ? getOrderedGroupItems(readerZikr.groupId) : []), [getOrderedGroupItems, readerZikr])
  const readerSequenceItems = morningRoutineActive && readerZikr?.category === 'morning'
    ? zikrs.filter((item) => item.category === 'morning')
    : readerGroupItems
  const readerGroupIndex = readerZikr ? readerSequenceItems.findIndex((item) => item.id === readerZikr.id) : -1
  const readerPrevious = readerGroupIndex > 0 ? readerSequenceItems[readerGroupIndex - 1] : null
  const readerNext = readerGroupIndex >= 0 ? readerSequenceItems[readerGroupIndex + 1] : null
  const readerInSequence = Boolean(readerZikr && (readerZikr.groupId || morningRoutineActive) && readerSequenceItems.length > 0)
  const readerProgressPct =
    readerInSequence && readerSequenceItems.length > 0
      ? Math.round(((Math.max(readerGroupIndex, 0) + 1) / readerSequenceItems.length) * 100)
      : readerZikr && readerZikr.target > 0
        ? Math.min(100, Math.round((readerZikr.count / readerZikr.target) * 100))
        : 0
  const readerLines = useMemo(() => {
    if (!readerZikr) return [] as string[]
    const raw = (readerZikr.fullText || readerZikr.arabic || '').trim()
    if (!raw) return []
    return raw.split(/\r?\n/)
  }, [readerZikr])

  const readerMlLines = useMemo(() => {
    if (!readerZikr) return [] as string[]
    const raw = (readerZikr.fullTextMl || '').trim()
    if (!raw) return []
    return raw.split(/\r?\n/)
  }, [readerZikr])

  const readerDisplayTitle =
    language === 'ml' && readerZikr?.titleMl
      ? readerZikr.titleMl
      : readerZikr?.title || ''

  const completeReaderStep = (): void => {
    if (!readerZikr) return
    const fresh = zikrsRef.current.find((item) => item.id === readerZikr.id) ?? readerZikr
    const nextCount = fresh.count < fresh.target ? fresh.count + 1 : fresh.count
    if (fresh.count < fresh.target) {
      incrementById(fresh.id, 1)
    }
    if (nextCount < fresh.target) return
    if (morningRoutineActive) {
      advanceMorningRoutine(fresh.id)
    } else if (readerNext) {
      openMorningRoutineItem(readerNext)
    } else {
      setReaderZikrId('')
      setMorningRoutineActive(false)
      setToast('Completed. MashaAllah.')
    }
  }

  const handleLongPressStart = (id: string) => () => {
    longPressOpenedRef.current = false
    longPressTimerRef.current = setTimeout(() => {
      longPressOpenedRef.current = true
      setContextMenuZikrId(id)
      haptic('selection')
    }, 500)
  }

  const handleLongPressEnd = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current)
      longPressTimerRef.current = null
    }
  }

  const handleOpenZikrFromLibrary = (item: Zikr) => {
    // Long-press opened the context menu — ignore the click that follows.
    if (longPressOpenedRef.current || contextMenuZikrId) {
      longPressOpenedRef.current = false
      return
    }
    setMorningRoutineActive(false)
    if (item.mode === 'reader') {
      setReaderZikrId(item.id)
      return
    }
    setSelectedZikrId(item.id)
    navigateTab('counter')
  }

  const handleHomeTileTap = (tile: HomeTile) => {
    if (tile.key === 'counter') {
      navigateTab('counter')
      return
    }
    if (tile.key === 'favorites') {
      setActiveLibraryFilter('favorites')
      navigateTab('library')
      return
    }
    if (tile.key === 'import') {
      navigateTab('library')
      return
    }
    setActiveLibraryFilter(tile.key as LibraryFilter)
    navigateTab('library')
  }

  const openEditZikr = (item: Zikr): void => {
    setEditingZikrId(item.id)
    setCustomTitle(item.title)
    setCustomArabic(item.arabic)
    setCustomTransliteration(item.transliteration)
    setCustomMeaning(item.meaning)
    setCustomTarget(String(item.target))
    setCustomCategory(item.category)
    setCustomReminderTime(item.reminderTime ?? '')
    setCustomUnlimited(Boolean(item.unlimited))
    setCustomNotes(item.notes ?? '')
    setCustomMode(item.mode ?? 'counter')
    setCustomFullText(item.fullText ?? '')
    setShowAddModal(true)
  }

  const openCreateZikrModal = (opts?: { target?: number | 'unlimited' }): void => {
    setEditingZikrId('')
    setCustomTitle('')
    setCustomArabic('')
    setCustomTransliteration('')
    setCustomMeaning('')

    // Dynamically pre-select category if we are filtering by one in the library
    const initialCategory: Category = CATEGORY_OPTIONS.includes(activeLibraryFilter as Category)
      ? (activeLibraryFilter as Category)
      : 'custom'
    setCustomCategory(initialCategory)

    setCustomReminderTime('')
    if (opts?.target === 'unlimited') {
      setCustomUnlimited(true)
      setCustomTarget('100')
    } else if (typeof opts?.target === 'number') {
      setCustomUnlimited(false)
      setCustomTarget(String(opts.target))
    } else {
      setCustomTarget('100')
      setCustomUnlimited(true)
    }
    setCustomNotes('')
    setCustomMode('counter')
    setCustomFullText('')
    setShowAddModal(true)
  }

  const openBulkPreview = (): void => {
    const items = buildImportPreviewFromText(bulkPasteText)
    if (items.length === 0) {
      setToast('No valid zikr lines were detected from pasted text.')
      return
    }
    setImportSourceName('Pasted Zikr')
    setPreviewItems(items)
    setIsPreviewOpen(true)
  }

  const savePreviewItems = (): void => {
    if (previewItems.length === 0) {
      setToast('Nothing to save from preview.')
      return
    }

    const normalizedKeys = new Set(
      zikrsRef.current.map((item) => `${item.title.toLowerCase()}|${item.arabic.toLowerCase()}|${item.category}`),
    )

    const freshItems: Zikr[] = []
    for (const preview of previewItems) {
      const key = `${preview.title.toLowerCase()}|${preview.arabic.toLowerCase()}|${preview.category}`
      if (normalizedKeys.has(key)) {
        continue
      }
      normalizedKeys.add(key)
      freshItems.push({
        id: makeId('imported'),
        title: preview.title.trim() || 'Imported zikr',
        arabic: preview.arabic.trim(),
        transliteration: preview.transliteration.trim(),
        meaning: preview.meaning.trim(),
        target: Math.max(1, Math.round(preview.target || 100)),
        count: 0,
        category: preview.category,
        mode: preview.mode ?? (preview.fullText || preview.arabic.includes('\n') || preview.arabic.length > 80 ? 'reader' : 'counter'),
        fullText: (preview.fullText || preview.arabic).trim() || undefined,
        unlimited: Boolean(preview.unlimited),
        createdAt: Date.now(),
      })
    }

    if (freshItems.length === 0) {
      setToast('Detected zikr are already in your library.')
      return
    }

    const groupedFresh = [...freshItems]
    const newGroups: ZikrGroup[] = []
    if (groupedFresh.length > 1) {
      const categories = Array.from(new Set(groupedFresh.map((item) => item.category)))
      for (const category of categories) {
        const categoryItems = groupedFresh.filter((item) => item.category === category)
        if (categoryItems.length < 2) {
          continue
        }
        const groupId = makeId('group')
        const groupNameBase = importSourceName || 'Imported Zikr'
        newGroups.push({
          id: groupId,
          name: `${groupNameBase} ${category}`,
          zikrIds: categoryItems.map((item) => item.id),
          createdAt: Date.now(),
        })
        for (const item of categoryItems) {
          item.groupId = groupId
        }
      }
    }

    if (newGroups.length > 0) {
      setZikrGroups((current) => [...newGroups, ...current])
    }
    setActiveGroupFilter('all')
    setZikrs((current) => [...groupedFresh, ...current])
    setActiveLibraryFilter('all')
    setIsPreviewOpen(false)
    setBulkPasteText('')
    setImportSourceName('')
    setToast(`${freshItems.length} zikr imported successfully${newGroups.length ? ' as ordered groups' : ''}.`)
  }

  const launchImageScan = (): void => {
    imageInputRef.current?.click()
  }

  const launchPdfImport = (): void => {
    pdfInputRef.current?.click()
  }

  const handleImageScan = async (event: React.ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = event.target.files?.[0]
    if (!file) {
      return
    }

    setOcrLoading(true)
    setOcrSourceName(file.name)

    try {
      const tesseract = await loadTesseractRuntime()
      const worker = await tesseract.createWorker('ara+eng')
      const result = await worker.recognize(file)
      await worker.terminate()

      const parsed = buildImportPreviewFromText(result.data.text)
      if (parsed.length === 0) {
        setToast('No recognizable zikr text detected. Try a clearer image.')
      } else {
        setPreviewItems(parsed)
        setIsPreviewOpen(true)
        setToast(`${parsed.length} zikr detected from image.`)
      }
    } catch {
      setToast('Image scan failed. Please try another image or use paste import.')
    } finally {
      setOcrLoading(false)
      event.target.value = ''
    }
  }

  const handlePdfImport = async (event: React.ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = event.target.files?.[0]
    if (!file) {
      return
    }

    setOcrLoading(true)
    setOcrSourceName(file.name)
    setImportSourceName(file.name.replace(/\.pdf$/i, ''))

    try {
      const pdfjsLib = await import('pdfjs-dist')
      pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl
      const tesseract = await loadTesseractRuntime()
      const worker = await tesseract.createWorker('ara+eng')
      const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise
      const pageTexts: string[] = []

      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
        setToast(`Reading PDF page ${pageNumber}/${pdf.numPages}...`)
        const page = await pdf.getPage(pageNumber)
        const textContent = await page.getTextContent()
        const directText = textContent.items
          .map((item) => ('str' in item ? item.str : ''))
          .join('\n')

        if (arabicCharCount(directText) > 40) {
          pageTexts.push(directText)
          continue
        }

        const viewport = page.getViewport({ scale: 2.4 })
        const canvas = document.createElement('canvas')
        const context = canvas.getContext('2d')
        if (!context) {
          continue
        }
        canvas.width = viewport.width
        canvas.height = viewport.height
        await page.render({ canvas, canvasContext: context, viewport }).promise
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
        if (!blob) {
          continue
        }
        const result = await worker.recognize(blob)
        pageTexts.push(result.data.text)
      }

      await worker.terminate()

      const parsed = buildImportPreviewFromText(pageTexts.join('\n\n')).map((item) => {
        const longText = item.arabic.includes('\n') || item.arabic.length > 80 || Boolean(item.fullText)
        return {
          ...item,
          category: item.category === 'custom' ? importDefaultCategory : item.category,
          mode: (longText ? 'reader' : 'counter') as ZikrMode,
          fullText: longText ? item.arabic : item.fullText,
        }
      })

      if (parsed.length === 0) {
        setToast('PDF read finished, but no clean zikr text was detected. Try Scan from Photo for clearer pages.')
      } else {
        setPreviewItems(parsed)
        setIsPreviewOpen(true)
        setToast(`${parsed.length} zikr detected from PDF.`)
      }
    } catch (error) {
      console.error(error)
      setToast('PDF import failed. Try a clearer PDF or use photo scan.')
    } finally {
      setOcrLoading(false)
      event.target.value = ''
    }
  }

  const updatePreviewItem = (id: string, patch: Partial<ImportPreviewItem>): void => {
    setPreviewItems((current) => current.map((item) => (item.id === id ? { ...item, ...patch } : item)))
  }

  const removePreviewItem = (id: string): void => {
    setPreviewItems((current) => current.filter((item) => item.id !== id))
  }

  const playPronunciation = (item: Zikr): void => {
    if (typeof window === 'undefined' || !window.speechSynthesis) {
      setToast('Voice playback is not supported in this browser.')
      return
    }
    const utterance = new SpeechSynthesisUtterance(item.arabic || item.transliteration || item.title)
    utterance.lang = item.arabic ? 'ar-SA' : 'en-US'
    utterance.rate = 0.88
    utterance.pitch = 1
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(utterance)
  }

  const addCustomZikr = (): void => {
    const trimmedTitle = customTitle.trim()
    const targetValue = customUnlimited ? 100 : Number(customTarget)

    if (!trimmedTitle || (!customUnlimited && (isNaN(targetValue) || targetValue <= 0))) {
      setToast('Please provide a title and a valid target count.')
      return
    }

    const payload = {
      title: trimmedTitle,
      arabic: customArabic.trim(),
      transliteration: customTransliteration.trim(),
      meaning: customMeaning.trim(),
      target: Math.round(targetValue),
      category: customCategory,
      unlimited: customUnlimited,
      notes: customNotes.trim(),
      reminderTime: customReminderTime,
      mode: customMode,
      fullText: customFullText.trim() || undefined,
    }

    if (editingZikrId) {
      setZikrs((current) =>
        current.map((item) =>
          item.id === editingZikrId
            ? {
                ...item,
                ...payload,
              }
            : item,
        ),
      )
      setToast('Zikr updated successfully.')
    } else {
      const customZikr: Zikr = {
        id: makeId('custom'),
        count: 0,
        createdAt: Date.now(),
        ...payload,
      }
      setZikrs((current) => [customZikr, ...current])
      setSelectedZikrId(customZikr.id)
      setToast('Custom zikr added successfully.')
      navigateTab('counter')
    }

    setShowAddModal(false)
    setEditingZikrId('')
    setCustomTitle('')
    setCustomArabic('')
    setCustomTransliteration('')
    setCustomMeaning('')
    setCustomTarget('100')
    setCustomCategory('custom')
    setCustomReminderTime('')
    setCustomUnlimited(true)
    setCustomNotes('')
  }

  useEffect(() => {
    const standaloneNavigator = window.navigator as Navigator & { standalone?: boolean }
    const isStandaloneMode = window.matchMedia('(display-mode: standalone)').matches
      || Boolean(standaloneNavigator.standalone)
      || document.referrer.includes('android-app://');
    setIsStandalone(isStandaloneMode);

    const ua = window.navigator.userAgent.toLowerCase();
    if (/iphone|ipad|ipod/.test(ua)) {
      setDetectedOS('ios');
    } else if (/android/.test(ua)) {
      setDetectedOS('android');
    } else {
      setDetectedOS('desktop');
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setIsInstallable(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const triggerPWAInstall = async (): Promise<void> => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setDeferredPrompt(null);
        setIsInstallable(false);
        setToast('Thank you for installing Etsabeeh!');
      }
    } else {
      setShowInstallInstructions(true);
    }
  }

  const startRecommendedZikr = (item: RecommendedZikrItem): void => {
    const existing = zikrsRef.current.find(
      (z) => z.arabic.trim() === item.arabic.trim() || z.title.trim().toLowerCase() === item.title.trim().toLowerCase()
    )

    if (existing) {
      setSelectedZikrId(existing.id)
    } else {
      const newZikr: Zikr = {
        id: makeId('custom'),
        title: item.title,
        arabic: item.arabic,
        transliteration: '',
        meaning: '',
        target: item.target,
        count: 0,
        category: item.category as Category,
        unlimited: item.unlimited,
        mode: item.mode,
        createdAt: Date.now()
      }
      setZikrs((current) => [newZikr, ...current])
      setSelectedZikrId(newZikr.id)
    }
    
    navigateTab('counter')
    setShowIslamicDayModal(false)
    
    const nowLocal = new Date()
    const todayStr = getDateKey(nowLocal)
    if (islamicEvent) {
      localStorage.setItem('dismissed_islamic_event_' + islamicEvent.key, todayStr)
    }
    setToast('Started: ' + item.title)
  }

  const dismissIslamicModal = (): void => {
    setShowIslamicDayModal(false)
    const todayStr = getDateKey(new Date())
    if (islamicEvent) {
      localStorage.setItem('dismissed_islamic_event_' + islamicEvent.key, todayStr)
    }
  }

  const shareApp = async (): Promise<void> => {
    const shareData = {
      title: 'Etsabeeh - Dhikr & Tasbeeh Tracker',
      text: 'Track your daily dhikr, prayers, and spiritual progress with Etsabeeh.',
      url: window.location.origin
    }
    try {
      if (navigator.share && navigator.canShare && navigator.canShare(shareData)) {
        await navigator.share(shareData)
      } else {
        await navigator.clipboard.writeText(window.location.origin)
        setToast('App link copied to clipboard!')
      }
    } catch (err) {
      console.log('Share failed:', err)
    }
  }

  useEffect(() => {
    const nowLocal = new Date()
    const smart = getSmartContext(nowLocal)
    const event = getIslamicEvent(smart.hijriMonth, smart.hijriDay, smart.isFriday, language)
    
    if (event) {
      const todayStr = getDateKey(nowLocal)
      const dismissed = localStorage.getItem('dismissed_islamic_event_' + event.key)
      
      if (dismissed !== todayStr) {
        setIslamicEvent(event)
        setShowIslamicDayModal(true)
      } else {
        setIslamicEvent(event)
      }
    }
  }, [language])

  const requestNotificationPermission = async (): Promise<void> => {
    if (typeof Notification === 'undefined') {
      setToast('Notifications are not supported on this browser.')
      return
    }

    const permission = await Notification.requestPermission()
    if (permission === 'granted') {
      setNotificationsEnabled(true)
      setToast('In-app reminders enabled while Etsabeeh is open.')
      return
    }

    setNotificationsEnabled(false)
    setToast('Notification permission was not granted.')
  }


  const morningZikrs = useMemo(() => zikrs.filter((item) => item.category === 'morning'), [zikrs])
  const openMorningRoutineItem = (item: Zikr): void => {
    if (item.mode === 'reader') {
      setReaderZikrId(item.id)
    } else {
      setReaderZikrId('')
      setSelectedZikrId(item.id)
      navigateTab('counter')
    }
  }
  const advanceMorningRoutine = (currentId: string): void => {
    const index = morningZikrs.findIndex((item) => item.id === currentId)
    const next = morningZikrs[index + 1]
    if (next) {
      openMorningRoutineItem(next)
    } else {
      setReaderZikrId('')
      setMorningRoutineActive(false)
      navigateTab('library')
      setToast('You reached the end of Morning Fortress.')
    }
  }
  const activeZikrCount = useMemo(
    () => zikrs.filter((item) => item.count > 0 && item.mode !== 'reader').length,
    [zikrs],
  )
  const sessionMinutes = Math.max(1, Math.round((now.getTime() - sessionStartedAt) / 60000))
  const fajrProgressPercent = useMemo(() => {
    if (morningZikrs.length === 0) return 0
    const done = morningZikrs.filter((item) =>
      item.unlimited ? item.count > 0 : item.count >= item.target,
    ).length
    return Math.round((done / morningZikrs.length) * 100)
  }, [morningZikrs])

  const advanceToNextZikr = (): void => {
    const list = zikrs.filter((item) => item.mode !== 'reader')
    if (list.length === 0) return
    const index = list.findIndex((item) => item.id === selectedZikrId)
    const next = list[(index + 1 + list.length) % list.length]
    if (next) {
      setSelectedZikrId(next.id)
      setToast(`Next: ${next.title}`)
    }
  }

  const shareHadith = async (): Promise<void> => {
    const textToShare =
      "Two words are light on the tongue, heavy on the balance, and beloved to the Most Merciful: 'Subhan-Allahi wa bihamdihi' and 'Subhan-Allahil-Azim'. — Sahih al-Bukhari 6406"
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Hadith — Bukhari 6406', text: textToShare })
      } else {
        await navigator.clipboard.writeText(textToShare)
        setToast('Hadith copied to clipboard')
      }
    } catch {
      /* user cancelled */
    }
  }

  const exportLocalData = (): void => {
    try {
      const payload = localStorage.getItem(STORAGE_KEY) || '{}'
      const blob = new Blob([payload], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = 'etsabeeh-backup.json'
      anchor.click()
      URL.revokeObjectURL(url)
      setToast('Local data exported')
    } catch {
      setToast('Could not export data')
    }
  }

  const weeklyMax = Math.max(...sevenDayBars.map((bar) => bar.value), 1)
  const ringRadius = 148
  const ringCircumference = 2 * Math.PI * ringRadius
  const progressDashOffset = ringCircumference - (completionPercent / 100) * ringCircumference
  const currentDateLabel = now.toLocaleDateString(language === 'ml' ? 'ml-IN' : 'en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
  const currentClockLabel = now.toLocaleTimeString(language === 'ml' ? 'ml-IN' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
  })
  const sessionTimeLabel = formatSessionTime(now.getTime() - sessionStartedAt)
  const remainingCount = selectedZikr?.unlimited ? null : Math.max(0, effectiveTarget - (selectedZikr?.count ?? 0))
  const sessionPace = Math.max(1, Math.round(((selectedZikr?.count ?? 0) / Math.max(1, (now.getTime() - sessionStartedAt) / 60000))))
  const smartAutoDelayLabel = selectedZikr
    ? `${(Math.max(900, Math.round(getSmartAutoDelayMs(selectedZikr) * (autoAddStepMs / 3200))) / 1000).toFixed(1)}s`
    : 'smart'

  const counterParticles = COUNTER_PARTICLES

  // Retain handlers/state used by legacy surfaces / future sanctuary panels (tsc noUnusedLocals).
  void [
    TILE_ICONS,
    HOME_TILES,
    usthadhGenerating,
    tapBursts,
    milestoneHit,
    nextPrayerTime,
    isEditingCount,
    setIsEditingCount,
    editingCountValue,
    setEditingCountValue,
    isRecordingRecitation,
    recitationInputRef,
    updateCountDirectly,
    handleRecitationUpload,
    startRecitationRecording,
    stopRecitationRecording,
    removeCustomRecitation,
    addManualAmount,
    assignZikrToGroup,
    createGroupFromZikr,
    moveZikrInGroup,
    handleCreateGroup,
    handleDeleteGroup,
    handleHomeTileTap,
    shareApp,
    weeklyMax,
    progressDashOffset,
    currentDateLabel,
    currentClockLabel,
    remainingCount,
    sessionPace,
    smartAutoDelayLabel,
    counterParticles,
    manualAddAmount,
  ]

  return (
    <div className="app-shell san-shell" data-sanctuary onPointerDownCapture={handleAppPointerDown}>
      <div
        className="san-edge-swipe-hint"
        aria-hidden="true"
        data-active={edgeSwipe.active ? 'true' : undefined}
        style={{ opacity: edgeSwipe.progress }}
      />
      <div className="ambient-gradient" />

      {!readerZikr && <AppHeader
        tab={tab}
        hijriLabel={smartContext.hijriLabel}
        hijriDay={smartContext.hijriDay}
        hijriMonth={smartContext.hijriMonth}
        hijriYear={smartContext.hijriYear}
        qiblaDirection={qiblaDirection}
        geoError={geoError}
        soundEnabled={soundEnabled}
        onSoundscapeClick={() => setSoundEnabled((v) => !v)}
        onProfileClick={() => navigateTab('settings')}
        onQiblaClick={() => navigateTab('qibla')}
      />}

      <main className="app-main san-main">
        <AnimatePresence mode="wait">
          <motion.section
            key={tab}
            initial={typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? undefined : { opacity: 0, y: -12 }}
            transition={{ duration: typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 0.25, ease: 'easeOut' }}
          >
            {tab === 'home' && (
              <HomeTab
                greeting={getGreeting(now.getHours(), language)}
                hijriLabel={smartContext.hijriLabel}
                selectedZikr={selectedZikr ?? null}
                dashboardStats={dashboardStats}
                prayerTimings={prayerTimings}
                nextPrayerName={nextPrayerName}
                nextPrayerLeft={nextPrayerLeft}
                activeZikrCount={activeZikrCount}
                sessionMinutes={sessionMinutes}
                fajrProgressPercent={fajrProgressPercent}
                dailyGoal={dailyGoal}
                onTap={() => {
                  if (selectedZikr) {
                    updateCount(1)
                  } else {
                    navigateTab('library')
                  }
                }}
                onSpeak={() => {
                  if (selectedZikr) void speakUsthadh(selectedZikr)
                }}
                onOpen={(filter) => {
                  setActiveLibraryFilter(filter)
                  navigateTab('library')
                }}
                onShare={() => {
                  void shareHadith()
                }}
                onViewAll={() => {
                  setActiveLibraryFilter('all')
                  navigateTab('library')
                }}
                onOpenQibla={() => navigateTab('qibla')}
              />
            )}

            {tab === 'counter' && (
              <CounterTab
                selectedZikr={selectedZikr ?? null}
                zikrs={zikrs}
                soundEnabled={soundEnabled}
                hapticsEnabled={hapticsEnabled}
                zenMode={zenMode}
                autoAddEnabled={autoAddEnabled}
                isCelebrating={isCelebrating}
                sessionTimeLabel={sessionTimeLabel}
                streak={dashboardStats.streak}
                volumeCountEnabled={volumeCountEnabled}
                voiceCountEnabled={voiceCountEnabled}
                voiceSupported={isVoiceCountSupported()}
                liveRoomActive={Boolean(activeLiveRoomCode)}
                onSelectZikr={setSelectedZikrId}
                onIncrement={() => updateCount(1)}
                onDecrement={() => updateCount(-1)}
                onReset={resetSelected}
                onAdvance={morningRoutineActive ? () => advanceMorningRoutine(selectedZikrId) : advanceToNextZikr}
                advanceLabel={morningRoutineActive ? 'Next morning zikr' : undefined}
                onToggleSound={() => {
                  haptic('toggle')
                  setSoundEnabled((v) => !v)
                }}
                onToggleHaptics={() => {
                  setHapticsEnabled((v) => {
                    const next = !v
                    configureHaptics({ enabled: next, intensity: hapticIntensity })
                    if (next) haptic('toggle')
                    return next
                  })
                }}
                onToggleZen={() => {
                  haptic('toggle')
                  setZenMode((v) => !v)
                }}
                onToggleAutoAdd={() => {
                  haptic('toggle')
                  setAutoAddEnabled((v) => !v)
                }}
                onToggleVolumeCount={() => {
                  haptic('toggle')
                  setVolumeCountEnabled((v) => {
                    const next = !v
                    if (next) setToast('Volume + counts as a bead')
                    return next
                  })
                }}
                onToggleVoiceCount={() => {
                  if (!isVoiceCountSupported()) {
                    setToast('Voice counting needs browser speech support')
                    return
                  }
                  haptic('toggle')
                  setVoiceCountEnabled((v) => {
                    const next = !v
                    if (next) setToast('Say SubhanAllah / سبحان الله to count')
                    return next
                  })
                }}
                onOpenLiveRoom={() => {
                  setLiveRoomTitle(selectedZikr?.title || 'Group Dhikr')
                  setLiveRoomOpen(true)
                }}
                onSpeak={() => {
                  if (selectedZikr) void speakUsthadh(selectedZikr)
                }}
                onGoLibrary={() => navigateTab('library')}
                onPointerDown={handleCounterPointerDown}
                onPointerUp={handleCounterPointerUp}
                stopPropagation={stopCounterTapPropagation}
              />
            )}

            {tab === 'qibla' && (
              <QiblaTab
                hijriLabel={smartContext.hijriLabel}
                geoLocation={geoLocation}
                geoError={geoError}
                qiblaDirection={qiblaDirection}
                prayerTimings={prayerTimings}
                nextPrayerName={nextPrayerName}
                nextPrayerLeft={nextPrayerLeft}
                convention={prayerConvention}
                asrSchool={asrSchool}
                onConventionChange={setPrayerConvention}
                onAsrSchoolChange={setAsrSchool}
                onRefreshLocation={() => {
                  haptic('selection')
                  requestGeoLocation()
                }}
                soundEnabled={soundEnabled}
                onToggleSound={() => setSoundEnabled((v) => !v)}
              />
            )}

            {tab === 'library' && (
              <div className="stack library-shell san-coll-shell">
                <div className="san-lib-pane-switch" role="tablist" aria-label="Library views">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={libraryPane === 'browse'}
                    data-active={libraryPane === 'browse'}
                    onClick={() => {
                      haptic('selection')
                      setLibraryPane('browse')
                    }}
                  >
                    <MsIcon name="menu_book" className="text-[18px]" />
                    Library
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={libraryPane === 'circles'}
                    data-active={libraryPane === 'circles'}
                    onClick={() => {
                      haptic('selection')
                      setLibraryPane('circles')
                    }}
                  >
                    <MsIcon name="auto_stories" className="text-[18px]" />
                    Awrad Circles
                  </button>
                </div>

                {libraryPane === 'browse' ? (
                  <LibraryTab
                    searchText={searchText}
                    onSearchChange={setSearchText}
                    filters={LIBRARY_FILTERS}
                    activeFilter={activeLibraryFilter}
                    onFilterChange={setActiveLibraryFilter}
                    getFilterLabel={getLibraryFilterLabel}
                    items={filteredLibrary}
                    morningItems={morningZikrs}
                    filterCounts={libraryFilterCounts}
                    onOpenZikr={handleOpenZikrFromLibrary}
                    onStartMorning={(item) => {
                      setMorningRoutineActive(true)
                      openMorningRoutineItem(item)
                    }}
                    onToggleFavorite={toggleFavorite}
                    onSpeak={(item) => playPronunciation(item)}
                    onCreate={() => openCreateZikrModal()}
                    onCreateWithTarget={(t) => openCreateZikrModal({ target: t })}
                    getProgressPercent={getProgressPercent}
                    onContextMenu={(item) => setContextMenuZikrId(item.id)}
                    onLongPressStart={(id) => {
                      handleLongPressStart(id)()
                    }}
                    onLongPressEnd={handleLongPressEnd}
                    groups={zikrGroups.map((g) => ({ id: g.id, name: g.name }))}
                    activeGroupFilter={activeGroupFilter}
                    onGroupFilterChange={setActiveGroupFilter}
                    language={language}
                  />
                ) : (
                  <CollectionsTab
                    zikrs={zikrs}
                    groups={zikrGroups}
                    todayTotal={dashboardStats.todayTotal}
                    dailyGoal={dailyGoal}
                    nextPrayerLeft={nextPrayerLeft}
                    nextPrayerName={nextPrayerName}
                    onOpenZikr={handleOpenZikrFromLibrary}
                    onIncrement={(zikrId) => {
                      haptic('tap')
                      incrementById(zikrId, 1)
                    }}
                    onSpeak={(item) => playPronunciation(item)}
                    onLaunchCircle={launchCircleSequence}
                    onCreateCircle={(name) => handleCreateGroup(name)}
                    onCreateZikr={() => openCreateZikrModal()}
                    onDeleteCircle={handleDeleteGroup}
                    onShareCircleQr={(_id, title, items) => {
                      setQrSheet({ open: true, mode: 'share', name: title, items })
                    }}
                    onJoinCircleQr={() => {
                      setQrSheet({ open: true, mode: 'join', name: '', items: [] })
                    }}
                    onStartLiveRoom={(title) => {
                      setLiveRoomTitle(title)
                      setLiveRoomOpen(true)
                    }}
                    onAssignToGroup={assignZikrToGroup}
                    onRemoveFromGroup={(zikrId) => assignZikrToGroup(zikrId, undefined)}
                  />
                )}

                {libraryPane === 'browse' ? (
                <article className="glass-card bulk-import-card san-card" style={{ marginTop: '1rem' }}>
                  <div className="import-head">
                    <h3>{t('import_zikr_title')}</h3>
                    <p className="muted">{t('import_zikr_desc')}</p>
                  </div>
                  <textarea
                    className="text-input bulk-paste"
                    placeholder={t('import_placeholder')}
                    value={bulkPasteText}
                    onChange={(event) => setBulkPasteText(event.target.value)}
                  />
                  <div className="import-default-row">
                    <label htmlFor="import-default-category">Import to</label>
                    <select
                      id="import-default-category"
                      className="select-input"
                      value={importDefaultCategory}
                      onChange={(event) => {
                        const nextCategory = event.target.value as Category
                        setImportDefaultCategory(nextCategory)
                        setPreviewItems((current) => current.map((item) => ({ ...item, category: nextCategory })))
                      }}
                    >
                      {CATEGORY_OPTIONS.map((category) => (
                        <option key={category} value={category}>{category}</option>
                      ))}
                    </select>
                  </div>
                  <div className="bulk-buttons-row">
                    <button type="button" className="button-secondary" onClick={openBulkPreview}>
                      {language === 'ml' ? 'പ്രിവ്യൂ കാണുക' : 'Preview Pasted'}
                    </button>
                    <button type="button" className="scan-photo-button pdf-import-button" onClick={launchPdfImport}>
                      Import PDF
                    </button>
                    <button type="button" className="scan-photo-button" onClick={launchImageScan}>
                      {language === 'ml' ? 'ഫോട്ടോ സ്കാൻ ചെയ്യുക' : 'Scan from Photo'}
                    </button>
                  </div>
                  <input
                    ref={imageInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden-input"
                    onChange={handleImageScan}
                  />
                  <input
                    ref={pdfInputRef}
                    type="file"
                    accept="application/pdf,.pdf"
                    className="hidden-input"
                    onChange={handlePdfImport}
                  />
                  {(ocrLoading || ocrSourceName) && (
                    <p className="muted">
                      {ocrLoading
                        ? (language === 'ml' ? 'OCR ഉപയോഗിച്ച് ചിത്രം സ്കാൻ ചെയ്യുന്നു...' : 'Scanning image with OCR...')
                        : (language === 'ml' ? `അവസാനം സ്കാൻ ചെയ്ത ഫയൽ: ${ocrSourceName}` : `Last OCR source: ${ocrSourceName}`)}
                    </p>
                  )}
                </article>
                ) : null}

                {createPortal(<AnimatePresence>
                  {readerZikr && (
                    <motion.div
                      className="reader-overlay"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.22 }}
                    >
                      <div
                        className="reader-container"
                        style={{ ['--reader-scale' as string]: String(readerTextScale) }}
                      >
                        <div className="reader-atmosphere" aria-hidden="true" />
                        <header className="reader-header">
                          <button
                            type="button"
                            className="reader-icon-btn"
                            onClick={() => {
                              haptic('back')
                              setReaderZikrId('')
                              // Keep morningRoutineActive so Continue can resume the sequence.
                            }}
                            aria-label="Close reader"
                          >
                            <MsIcon name="arrow_back" className="text-[22px]" />
                          </button>
                          <div className="reader-header-text">
                            <p className="reader-kicker">
                              {readerZikr.collection === 'sunnimanzil'
                                ? language === 'ml'
                                  ? 'സുന്നി മൻസിൽ'
                                  : 'Sunni Manzil'
                                : t(HOME_TILE_TRANSLATION_KEYS[readerZikr.category])}
                              {readerInSequence ? ` · ${readerGroupIndex + 1} of ${readerSequenceItems.length}` : ''}
                              {readerZikr.smCategory ? ` · ${readerZikr.smCategory}` : ''}
                            </p>
                            <h2 title={readerZikr.title}>{readerDisplayTitle}</h2>
                            {language === 'ml' && readerZikr.titleMl && readerZikr.title !== readerZikr.titleMl ? (
                              <p className="reader-subtitle muted">{readerZikr.title}</p>
                            ) : null}
                          </div>
                          <div className="reader-header-actions">
                            <button
                              type="button"
                              className="reader-icon-btn"
                              aria-label="Smaller text"
                              disabled={readerTextScale <= 0.9}
                              onClick={() => setReaderTextScale((s) => Math.max(0.9, Number((s - 0.1).toFixed(2))))}
                            >
                              <span className="reader-aa reader-aa-sm">A</span>
                            </button>
                            <button
                              type="button"
                              className="reader-icon-btn"
                              aria-label="Larger text"
                              disabled={readerTextScale >= 1.35}
                              onClick={() => setReaderTextScale((s) => Math.min(1.35, Number((s + 0.1).toFixed(2))))}
                            >
                              <span className="reader-aa reader-aa-lg">A</span>
                            </button>
                            <button
                              type="button"
                              className="reader-icon-btn"
                              aria-label="Listen to zikr"
                              onClick={() => playPronunciation(readerZikr)}
                            >
                              <MsIcon name="volume_up" className="text-[22px]" />
                            </button>
                          </div>
                        </header>

                        <div className="reader-progress-track" aria-hidden="true">
                          <div className="reader-progress-fill" style={{ width: `${readerProgressPct}%` }} />
                        </div>

                        <div className="reader-scroll">
                          {readerZikr.imageSrc ? (
                            <div className="reader-pdf-page-wrap">
                              <img className="reader-pdf-page" src={readerZikr.imageSrc} alt={readerZikr.title} />
                            </div>
                          ) : readerZikr.sections && readerZikr.sections.length > 0 ? (
                            <div className="reader-page reader-sections">
                              {readerZikr.sections.map((sec) => (
                                <article key={sec.index} className="reader-section-block">
                                  <header className="reader-section-head">
                                    <span>
                                      {language === 'ml' ? 'ഭാഗം' : 'Section'} {sec.index}
                                    </span>
                                    {typeof sec.target === 'number' ? (
                                      <em>× {sec.target}</em>
                                    ) : null}
                                  </header>
                                  {sec.malayalam ? (
                                    <p className="reader-ml-line" dir="ltr" lang="ml">
                                      {sec.malayalam}
                                    </p>
                                  ) : null}
                                  {sec.arabic ? (
                                    <div className="reader-arabic-block">
                                      {sec.arabic.split(/\r?\n/).map((line, i) => (
                                        <p
                                          key={i}
                                          className={`reader-arabic-line${line.trim() === '' ? ' reader-gap' : ''}`}
                                        >
                                          {line}
                                        </p>
                                      ))}
                                    </div>
                                  ) : null}
                                  {sec.english ? (
                                    <p className="reader-en-line muted">{sec.english}</p>
                                  ) : null}
                                </article>
                              ))}
                            </div>
                          ) : readerLines.length > 0 ? (
                            <div className="reader-page">
                              <div className="reader-arabic-block">
                                {readerLines.map((line, i) => (
                                  <p
                                    key={i}
                                    className={`reader-arabic-line${line.trim() === '' ? ' reader-gap' : ''}`}
                                  >
                                    {line}
                                  </p>
                                ))}
                              </div>
                              {readerMlLines.length > 0 ? (
                                <div className="reader-ml-block">
                                  {readerMlLines.map((line, i) => (
                                    <p key={i} className="reader-ml-line" dir="ltr" lang="ml">
                                      {line}
                                    </p>
                                  ))}
                                </div>
                              ) : null}
                            </div>
                          ) : (
                            <div className="reader-empty-notice">
                              <MsIcon name="menu_book" className="text-[28px]" />
                              <p>{language === 'ml' ? 'പൂർണ്ണമായ വരികൾ ചേർത്തിട്ടില്ല.' : 'Full text not yet added.'}</p>
                              <p className="muted">
                                {language === 'ml'
                                  ? 'ഈ ഇനത്തിൽ ലോങ്ങ്-പ്രസ്സ് ചെയ്ത് പൂർണ്ണമായ അറബിക് വരികൾ ചേർക്കാവുന്നതാണ്.'
                                  : 'Long-press this item in the library to edit and paste the full Arabic text.'}
                              </p>
                            </div>
                          )}

                          {(readerZikr.transliteration || readerZikr.meaning || readerZikr.meaningMl) && (
                            <div className="reader-meta-panel">
                              {readerZikr.transliteration ? (
                                <div className="reader-section">
                                  <h4>{language === 'ml' ? 'ഉച്ചാരണം' : 'Transliteration'}</h4>
                                  <p className="reader-translit">{readerZikr.transliteration}</p>
                                </div>
                              ) : null}
                              {(language === 'ml' ? readerZikr.meaningMl || readerZikr.meaning : readerZikr.meaning) ? (
                                <div className="reader-section">
                                  <h4>{language === 'ml' ? 'അർത്ഥം' : 'Meaning'}</h4>
                                  <p>
                                    {language === 'ml'
                                      ? readerZikr.meaningMl || readerZikr.meaning
                                      : readerZikr.meaning}
                                  </p>
                                </div>
                              ) : null}
                            </div>
                          )}

                          {readerZikr.notes ? (
                            <div className="reader-section reader-notes">
                              <h4>{language === 'ml' ? 'കുറിപ്പുകൾ' : 'Notes'}</h4>
                              <p>{readerZikr.notes}</p>
                            </div>
                          ) : null}
                        </div>

                        <footer className={`reader-sequence-bar ${readerInSequence ? 'is-sequence' : 'is-solo'}`}>
                          {readerInSequence ? (
                            <button
                              type="button"
                              className="reader-nav-btn reader-nav-prev"
                              disabled={!readerPrevious}
                              onClick={() => readerPrevious && openMorningRoutineItem(readerPrevious)}
                            >
                              <MsIcon name="chevron_left" className="text-[22px]" />
                              <span>Previous</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="reader-nav-btn reader-nav-prev"
                              onClick={() => {
                                haptic('back')
                                setReaderZikrId('')
                              }}
                            >
                              <MsIcon name="close" className="text-[20px]" />
                              <span>Close</span>
                            </button>
                          )}

                          <div className="reader-step-pill" aria-label={readerInSequence ? `Step ${readerGroupIndex + 1} of ${readerSequenceItems.length}` : 'Reader'}>
                            {readerInSequence ? (
                              <>
                                <strong>{readerGroupIndex + 1}</strong>
                                <span>/</span>
                                <em>{readerSequenceItems.length}</em>
                              </>
                            ) : (
                              <strong>{Math.min(readerZikr.count, readerZikr.target)}/{readerZikr.target}</strong>
                            )}
                          </div>

                          <button type="button" className="reader-nav-btn reader-nav-next" onClick={completeReaderStep}>
                            <span>
                              {readerZikr.count + 1 < readerZikr.target
                                ? `Mark read (${readerZikr.count}/${readerZikr.target})`
                                : readerNext
                                  ? 'Complete & next'
                                  : 'Finish'}
                            </span>
                            <MsIcon name={readerNext || readerZikr.count + 1 < readerZikr.target ? 'arrow_forward' : 'check'} className="text-[20px]" />
                          </button>
                        </footer>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>, document.body)}

                {createPortal(
                <AnimatePresence>
                  {contextMenuZikr && (
                    <motion.div className="ctx-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setContextMenuZikrId('')}>
                      <motion.article
                        className="ctx-sheet"
                        initial={{ opacity: 0, y: 80 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 60 }}
                        transition={{ type: 'spring', damping: 28, stiffness: 350 }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="ctx-handle" aria-hidden="true" />
                        <div className="ctx-head">
                          <h3>{contextMenuZikr.title}</h3>
                          <p className="ctx-arabic" dir="rtl">{truncateArabic(contextMenuZikr.arabic, 80)}</p>
                        </div>
                        <div className="ctx-actions">
                          {contextMenuZikr.mode === 'reader' ? (
                            <button type="button" onClick={() => { setReaderZikrId(contextMenuZikr.id); setContextMenuZikrId('') }}>
                              <MsIcon name="menu_book" className="text-[18px]" /> Open Reader
                            </button>
                          ) : (
                            <button type="button" onClick={() => { setSelectedZikrId(contextMenuZikr.id); navigateTab('counter'); setContextMenuZikrId('') }}>
                              <MsIcon name="radio_button_checked" className="text-[18px]" /> Quick Count
                            </button>
                          )}
                          <button type="button" onClick={() => { incrementById(contextMenuZikr.id, 1); setContextMenuZikrId('') }}>
                            <MsIcon name="add" className="text-[18px]" /> Add +1
                          </button>
                          <button type="button" onClick={() => { playPronunciation(contextMenuZikr); setContextMenuZikrId('') }}>
                            <MsIcon name="volume_up" className="text-[18px]" /> Listen
                          </button>
                          <button type="button" onClick={() => { toggleFavorite(contextMenuZikr.id); setContextMenuZikrId('') }}>
                            <MsIcon name={contextMenuZikr.isFavorite ? 'bookmark' : 'bookmark_border'} className="text-[18px]" />
                            {contextMenuZikr.isFavorite ? 'Unfavorite' : 'Favorite'}
                          </button>
                          <button type="button" onClick={() => { openEditZikr(contextMenuZikr); setContextMenuZikrId('') }}>
                            <MsIcon name="edit" className="text-[18px]" /> Edit
                          </button>
                          <button type="button" className="ctx-danger" onClick={() => { deleteZikr(contextMenuZikr.id); setContextMenuZikrId('') }}>
                            <MsIcon name="delete" className="text-[18px]" /> Delete
                          </button>
                        </div>
                      </motion.article>
                    </motion.div>
                  )}
                </AnimatePresence>, document.body)}

                {createPortal(
                <AnimatePresence>
                  {confirmResetOpen && selectedZikr && (
                    <motion.div className="ctx-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setConfirmResetOpen(false)}>
                      <motion.div
                        className="confirm-popup"
                        initial={{ opacity: 0, scale: 0.92 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <MsIcon name="restart_alt" className="text-[28px] text-[var(--san-secondary)]" />
                        <h3>Reset counter?</h3>
                        <p>This will set <strong>{selectedZikr.title}</strong> back to 0.</p>
                        <div className="confirm-btns">
                          <button type="button" className="confirm-cancel" onClick={() => setConfirmResetOpen(false)}>Cancel</button>
                          <button type="button" className="confirm-ok" onClick={confirmReset}>Reset</button>
                        </div>
                      </motion.div>
                    </motion.div>
                  )}
                </AnimatePresence>, document.body)}

              </div>
            )}

            {tab === 'history' && (
              <HistoryTab
                dashboardStats={dashboardStats}
                sevenDayBars={sevenDayBars}
                events={events}
                zikrs={zikrs}
                hijriMonth={smartContext.hijriMonth}
                hijriDay={smartContext.hijriDay}
                dailyGoal={dailyGoal}
                onExport={exportLocalData}
              />
            )}

            {tab === 'settings' && (
              <SettingsTab
                email={email}
                setEmail={setEmail}
                authMode={authMode}
                setAuthMode={setAuthMode}
                authUser={authUser}
                onGoogleSignIn={() => {
                  void handleGoogleSignIn()
                }}
                onSignOut={() => {
                  void handleSignOut()
                }}
                authBusy={authBusy}
                vaultPassphrase={vaultPassphrase}
                setVaultPassphrase={setVaultPassphrase}
                onCloudBackup={() => {
                  void handleCloudBackup()
                }}
                onCloudRestore={() => {
                  void handleCloudRestore()
                }}
                cloudLastSynced={cloudLastSynced}
                cloudBusy={cloudBusy}
                streak={dashboardStats.streak}
                theme={theme}
                setTheme={setTheme}
                soundEnabled={soundEnabled}
                setSoundEnabled={setSoundEnabled}
                globalClickSoundEnabled={globalClickSoundEnabled}
                setGlobalClickSoundEnabled={setGlobalClickSoundEnabled}
                hapticsEnabled={hapticsEnabled}
                setHapticsEnabled={setHapticsEnabled}
                hapticIntensity={hapticIntensity}
                setHapticIntensity={setHapticIntensity}
                autoAddStepMs={autoAddStepMs}
                setAutoAddStepMs={setAutoAddStepMs}
                dailyGoal={dailyGoal}
                setDailyGoal={setDailyGoal}
                notificationsEnabled={notificationsEnabled}
                reminders={reminders}
                setReminders={setReminders}
                onRequestNotifications={() => { void requestNotificationPermission() }}
                language={language}
                setLanguage={(lang) => {
                  setLanguage(lang)
                  localStorage.setItem('etsabeeh_language', lang)
                }}
                isStandalone={isStandalone}
                isInstallable={isInstallable}
                detectedOS={detectedOS}
                onInstall={() => { void triggerPWAInstall() }}
                onShowInstallInstructions={() => setShowInstallInstructions(true)}
                prayerMethodLabel={
                  PRAYER_CONVENTIONS.find((c) => c.key === prayerConvention)?.label.split('(')[0].trim() ||
                  'Umm al-Qura'
                }
                onExport={exportLocalData}
              />
            )}
          </motion.section>
        </AnimatePresence>
      </main>

      {!readerZikr && (
        <BottomDock
          tab={tab}
          setTab={navigateTab}
          labels={{
            home: t('tab_home'),
            library: t('tab_library'),
            history: t('tab_history'),
            settings: t('tab_settings'),
            counter: t('tab_counter'),
            qibla: 'Qibla',
          }}
        />
      )}

      <LiveRoomSheet
        key={authUser?.uid ?? 'guest'}
        open={liveRoomOpen}
        onClose={() => setLiveRoomOpen(false)}
        user={authUser}
        onSignIn={() => {
          void handleGoogleSignIn()
        }}
        defaultTitle={liveRoomTitle}
        onToast={setToast}
        onActiveChange={(code) => {
          setActiveLiveRoomCode(code)
        }}
      />

      <QrInviteSheet
        open={qrSheet.open}
        mode={qrSheet.mode}
        user={authUser}
        circleName={qrSheet.name}
        circleItems={qrSheet.items}
        onClose={() => {
          setQrSheet((s) => ({ ...s, open: false }))
          setPendingInvite(null)
        }}
        onImport={(payload) => {
          importCircleInvite(payload)
          setQrSheet((s) => ({ ...s, open: false }))
        }}
        onToast={setToast}
      />

      {pendingInvite && !qrSheet.open ? (
        <div className="san-feat-backdrop" role="presentation">
          <div className="san-feat-sheet" role="dialog" aria-modal="true">
            <h3 className="text-lg font-semibold mb-1">Circle invite</h3>
            <p className="san-arabic text-sm text-[var(--san-primary)] mb-2">{pendingInvite.name}</p>
            <p className="text-xs text-[var(--san-on-surface-variant)] mb-3">
              {pendingInvite.zikrs.length} dhikr ready to import into your library.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                className="san-coll-ghost flex-1 justify-center"
                onClick={() => setPendingInvite(null)}
              >
                Dismiss
              </button>
              <button
                type="button"
                className="san-cta flex-1"
                onClick={() => importCircleInvite(pendingInvite)}
              >
                Import
              </button>
            </div>
          </div>
        </div>
      ) : null}

<AnimatePresence>
                  {isPreviewOpen && (
                    <motion.div className="overlay-modal" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                      <motion.article
                        className="glass-card import-preview-modal"
                        initial={{ opacity: 0, y: 18 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 12 }}
                      >
                        <h3>Bulk Import Preview</h3>
                        <p className="muted">Detected zikr. Review, edit, delete, then save all.</p>
                        <div className="preview-toolbar">
                          <label htmlFor="preview-category-all">Move all to</label>
                          <select
                            id="preview-category-all"
                            className="select-input"
                            value={importDefaultCategory}
                            onChange={(event) => {
                              const nextCategory = event.target.value as Category
                              setImportDefaultCategory(nextCategory)
                              setPreviewItems((current) => current.map((item) => ({ ...item, category: nextCategory })))
                            }}
                          >
                            {CATEGORY_OPTIONS.map((category) => (
                              <option key={category} value={category}>{category}</option>
                            ))}
                          </select>
                        </div>
                        <div className="preview-list">
                          {previewItems.map((preview) => (
                            <div key={preview.id} className="preview-item">
                              <input type="text" className="text-input" value={preview.title} onChange={(event) => updatePreviewItem(preview.id, { title: event.target.value })} placeholder="Title" />
                              <textarea className="text-input preview-arabic-full" value={preview.fullText || preview.arabic} onChange={(event) => updatePreviewItem(preview.id, { arabic: event.target.value, fullText: event.target.value, mode: 'reader' })} placeholder="Full Arabic text" rows={4} />
                              <div className="preview-inline">
                                <select className="text-input" value={preview.category} onChange={(event) => updatePreviewItem(preview.id, { category: event.target.value as Category })}>
                                  {CATEGORY_OPTIONS.map((category) => (
                                    <option key={category} value={category}>{category}</option>
                                  ))}
                                </select>
                                <input type="number" min={1} className="text-input" value={preview.target} onChange={(event) => updatePreviewItem(preview.id, { target: Number(event.target.value || 1) })} placeholder="Target" />
                              </div>
                              <button type="button" className="button-secondary" onClick={() => removePreviewItem(preview.id)}>Delete</button>
                            </div>
                          ))}
                        </div>
                        <div className="row-actions">
                          <button type="button" className="button-secondary" onClick={() => setIsPreviewOpen(false)}>Close</button>
                          <button type="button" className="button-primary" onClick={savePreviewItems}>Save All</button>
                        </div>
                      </motion.article>
                    </motion.div>
                  )}
                </AnimatePresence>

                {createPortal(
                <AnimatePresence>
                  {showAddModal && (
                    <motion.div className="ctx-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowAddModal(false)}>
                      <motion.article
                        className="add-sheet"
                        initial={{ opacity: 0, y: 50 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 40 }}
                        transition={{ type: 'spring', damping: 28, stiffness: 350 }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="ctx-handle" aria-hidden="true" />
                        <h3 className="add-sheet-title">{editingZikrId ? 'Edit Zikr' : 'New Zikr'}</h3>

                        <div className="add-fields">
                          <label className="add-field">
                            <span>Title</span>
                            <input type="text" placeholder="e.g. SubhanAllah" value={customTitle} onChange={(e) => setCustomTitle(e.target.value)} />
                          </label>

                          <label className="add-field">
                            <span>Arabic</span>
                            <textarea placeholder="سُبْحَانَ ٱللَّٰهِ" dir="rtl" value={customArabic} onChange={(e) => setCustomArabic(e.target.value)} rows={2} />
                          </label>

                          <div className="add-row-2">
                            <label className="add-field">
                              <span>Transliteration</span>
                              <input type="text" placeholder="SubhanAllah" value={customTransliteration} onChange={(e) => setCustomTransliteration(e.target.value)} />
                            </label>
                            <label className="add-field">
                              <span>Meaning</span>
                              <input type="text" placeholder="Glory be to Allah" value={customMeaning} onChange={(e) => setCustomMeaning(e.target.value)} />
                            </label>
                          </div>

                          <div className="add-row-2">
                            <label className="add-field">
                              <span>Category</span>
                              <select value={customCategory} onChange={(e) => setCustomCategory(e.target.value as Category)}>
                                {CATEGORY_OPTIONS.map((c) => (
                                  <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1).replace('-', ' ')}</option>
                                ))}
                              </select>
                            </label>
                            <label className="add-field">
                              <span>Mode</span>
                              <select value={customMode} onChange={(e) => setCustomMode(e.target.value as ZikrMode)}>
                                <option value="counter">Counter</option>
                                <option value="reader">Reader</option>
                              </select>
                            </label>
                          </div>

                          {customMode === 'counter' && (
                            <div className="add-row-2">
                              <label className="add-field add-field-check">
                                <input type="checkbox" checked={customUnlimited} onChange={(e) => setCustomUnlimited(e.target.checked)} />
                                <span>No limit (free chant)</span>
                              </label>
                              {!customUnlimited && (
                                <label className="add-field">
                                  <span>Target</span>
                                  <input type="number" min={1} placeholder="100" value={customTarget} onChange={(e) => setCustomTarget(e.target.value)} />
                                </label>
                              )}
                            </div>
                          )}

                          {customMode === 'reader' && (
                            <label className="add-field">
                              <span>Full Text</span>
                              <textarea placeholder="Paste full Arabic text…" dir="rtl" value={customFullText} onChange={(e) => setCustomFullText(e.target.value)} rows={4} />
                            </label>
                          )}

                          <label className="add-field">
                            <span>Notes (optional)</span>
                            <textarea placeholder="Virtues, source…" value={customNotes} onChange={(e) => setCustomNotes(e.target.value)} rows={2} />
                          </label>

                          {zikrGroups.length > 0 && editingZikrId && (
                            <label className="add-field">
                              <span>Add to Group</span>
                              <select value={zikrs.find((z) => z.id === editingZikrId)?.groupId || ''} onChange={(e) => {
                                const gid = e.target.value
                                if (gid) assignZikrToGroup(editingZikrId, gid)
                              }}>
                                <option value="">None</option>
                                {zikrGroups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                              </select>
                            </label>
                          )}
                        </div>

                        <div className="add-btns">
                          <button type="button" className="add-btn-cancel" onClick={() => setShowAddModal(false)}>Cancel</button>
                          <button type="button" className="add-btn-save" onClick={addCustomZikr}>{editingZikrId ? 'Save' : 'Add Zikr'}</button>
                        </div>
                      </motion.article>
                    </motion.div>
                  )}
                </AnimatePresence>, document.body)}

      <AnimatePresence>
        {showIslamicDayModal && islamicEvent && (
          <motion.div className="overlay-modal" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.article
              className="glass-card islamic-day-modal"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
            >
              <h3>Today's Spiritual Importance 🌟</h3>
              <div className="form-sections">
                <div className="islamic-event-card">
                  <h4 className="event-badge">{islamicEvent.title}</h4>
                  <p className="event-explanation">{islamicEvent.significance}</p>
                </div>
                
                <div className="recommended-dhikr-section">
                  <h4 className="section-title">Recommended Dhikr</h4>
                  <div className="recommended-dhikr-list">
                    {islamicEvent.recommendedZikrs.map((item, idx) => (
                      <div key={idx} className="recommended-dhikr-item">
                        <div className="dhikr-info">
                          <h5>{item.title}</h5>
                          <p className="arabic-text">{item.arabic}</p>
                        </div>
                        <button
                          type="button"
                          className="button-primary-mini"
                          onClick={() => startRecommendedZikr(item)}
                        >
                          Start Reciting
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              
              <div className="row-actions">
                <button type="button" className="button-secondary wide" onClick={dismissIslamicModal}>
                  Dismiss
                </button>
              </div>
            </motion.article>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showInstallInstructions && (
          <motion.div className="overlay-modal" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.article
              className="glass-card install-instructions-modal"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
            >
              <h3>How to Install Etsabeeh</h3>
              <div className="form-sections">
                {detectedOS === 'ios' ? (
                  <div className="install-steps">
                    <p className="install-intro">Follow these simple steps on Safari browser:</p>
                    <div className="step-item">
                      <span className="step-num">1</span>
                      <p>Tap the <strong>Share</strong> button at the bottom of Safari (<span className="icon-safari-share">⎙</span>).</p>
                    </div>
                    <div className="step-item">
                      <span className="step-num">2</span>
                      <p>Scroll and tap <strong>Add to Home Screen</strong>.</p>
                    </div>
                    <div className="step-item">
                      <span className="step-num">3</span>
                      <p>Tap <strong>Add</strong> to install Etsabeeh.</p>
                    </div>
                  </div>
                ) : detectedOS === 'android' ? (
                  <div className="install-steps">
                    <p className="install-intro">In Chrome:</p>
                    <div className="step-item">
                      <span className="step-num">1</span>
                      <p>Open the browser menu (⋮).</p>
                    </div>
                    <div className="step-item">
                      <span className="step-num">2</span>
                      <p>Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</p>
                    </div>
                  </div>
                ) : (
                  <div className="install-steps">
                    <p className="install-intro">On desktop Chrome/Edge:</p>
                    <div className="step-item">
                      <span className="step-num">1</span>
                      <p>Look for the install icon in the address bar, or open the browser menu.</p>
                    </div>
                    <div className="step-item">
                      <span className="step-num">2</span>
                      <p>Choose <strong>Install Etsabeeh</strong>. Reminders work while the app is open.</p>
                    </div>
                  </div>
                )}
              </div>
              <div className="row-actions">
                <button type="button" className="button-secondary wide" onClick={() => setShowInstallInstructions(false)}>
                  Close
                </button>
              </div>
            </motion.article>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {toast && (
          <motion.div
            className="toast"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default App
