export type PrayerConvention =
  | 'UmmAlQura'
  | 'Egyptian'
  | 'MWL'
  | 'ISNA'
  | 'Karachi'

export type AsrSchool = 'Shafii' | 'Hanafi'

export const PRAYER_CONVENTIONS: Array<{
  key: PrayerConvention
  label: string
  note: string
  method: number
}> = [
  { key: 'UmmAlQura', label: 'Umm Al-Qura (Makkah)', note: 'Fajr 18.5° · Isha 90m', method: 4 },
  { key: 'Egyptian', label: 'Egyptian General Auth', note: 'Fajr 19.5° · Isha 17.5°', method: 5 },
  { key: 'MWL', label: 'Muslim World League', note: 'Fajr 18° · Isha 17°', method: 3 },
  { key: 'ISNA', label: 'ISNA (North America)', note: 'Fajr 15° · Isha 15°', method: 2 },
  { key: 'Karachi', label: 'Univ. Islamic Sciences', note: 'Fajr 18° · Isha 18°', method: 1 },
]
