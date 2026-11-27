/** Normalize Arabic + Latin for reliable dhikr search. */
export function normalizeForSearch(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '') // harakat
    .replace(/[ٱ]/g, 'ا')
    .replace(/[أإآ]/g, 'ا')
    .replace(/[ى]/g, 'ي')
    .replace(/[ة]/g, 'ه')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

export function zikrSearchHaystack(item: {
  title: string
  arabic: string
  transliteration?: string
  meaning?: string
  category?: string
  notes?: string
  fullText?: string
  titleMl?: string
  meaningMl?: string
  fullTextMl?: string
  smCategory?: string
}): string {
  const strippedTitle = item.title
    .replace(/^Wird al-Latif:\s*/i, '')
    .replace(/^Evening Wird:\s*/i, '')
  return normalizeForSearch(
    [
      item.title,
      strippedTitle,
      item.titleMl || '',
      item.arabic,
      item.transliteration || '',
      item.meaning || '',
      item.meaningMl || '',
      item.category || '',
      item.smCategory || '',
      item.notes || '',
      item.fullText || '',
      item.fullTextMl || '',
    ].join(' '),
  )
}

export function matchesSearch(haystack: string, query: string): boolean {
  const q = normalizeForSearch(query)
  if (!q) return true
  const tokens = q.split(' ').filter(Boolean)
  if (tokens.length === 0) return true
  return tokens.every((token) => haystack.includes(token))
}
