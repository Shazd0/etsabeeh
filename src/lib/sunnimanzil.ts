import type { Zikr } from '../types'

type CatalogIndex = {
  version: number
  collection: string
  total: number
  categories: Record<string, number>
  files: string[]
}

type CategoryFile = {
  category: string
  items: Zikr[]
}

type AllFile = {
  collection: string
  items: Zikr[]
}

let cachedItems: Zikr[] | null = null
let loadPromise: Promise<Zikr[]> | null = null

function normalizeItem(raw: Zikr): Zikr {
  return {
    ...raw,
    count: typeof raw.count === 'number' ? raw.count : 0,
    target: typeof raw.target === 'number' && raw.target > 0 ? raw.target : 1,
    collection: 'sunnimanzil',
    transliteration: raw.transliteration || '',
    meaning: raw.meaning || raw.title || '',
  }
}

/** Load Sunni Manzil catalog from /content/sunnimanzil (cached). */
export async function loadSunnimanzilCatalog(): Promise<Zikr[]> {
  if (cachedItems) return cachedItems
  if (loadPromise) return loadPromise

  loadPromise = (async () => {
    try {
      const allRes = await fetch('/content/sunnimanzil/all.json')
      if (allRes.ok) {
        const data = (await allRes.json()) as AllFile
        cachedItems = (data.items || []).map(normalizeItem)
        return cachedItems
      }

      const indexRes = await fetch('/content/sunnimanzil/index.json')
      if (!indexRes.ok) return []
      const index = (await indexRes.json()) as CatalogIndex
      const batches = await Promise.all(
        (index.files || []).map(async (file) => {
          const res = await fetch(`/content/sunnimanzil/${file}`)
          if (!res.ok) return [] as Zikr[]
          const data = (await res.json()) as CategoryFile
          return (data.items || []).map(normalizeItem)
        }),
      )
      cachedItems = batches.flat()
      return cachedItems
    } catch {
      return []
    } finally {
      loadPromise = null
    }
  })()

  return loadPromise
}

/** Progress-only fields kept in localStorage for sm-* items (avoid quota). */
export function slimZikrForStorage(zikr: Zikr): Zikr {
  if (zikr.collection !== 'sunnimanzil' && !zikr.id.startsWith('sm-')) {
    return zikr
  }
  return {
    id: zikr.id,
    title: zikr.title,
    arabic: '',
    transliteration: '',
    meaning: '',
    target: zikr.target,
    count: zikr.count,
    category: zikr.category,
    mode: zikr.mode,
    collection: 'sunnimanzil',
    isFavorite: zikr.isFavorite,
    reminderTime: zikr.reminderTime,
    unlimited: zikr.unlimited,
    groupId: zikr.groupId,
    createdAt: zikr.createdAt,
    specialDay: zikr.specialDay,
  }
}

export function mergeSunnimanzilProgress(catalog: Zikr[], existing: Zikr[]): Zikr[] {
  const progress = new Map(
    existing
      .filter((z) => z.collection === 'sunnimanzil' || z.id.startsWith('sm-'))
      .map((z) => [z.id, z]),
  )
  return catalog.map((item) => {
    const prev = progress.get(item.id)
    if (!prev) return item
    return {
      ...item,
      count: prev.count ?? 0,
      isFavorite: prev.isFavorite,
      reminderTime: prev.reminderTime,
      groupId: prev.groupId,
    }
  })
}
