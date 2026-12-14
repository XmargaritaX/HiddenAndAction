import type { Card, CardMechanic, Legend } from './types'

export type SeenCounts = Record<string, number>
export type ColorTheme = 'dark' | 'light'
export interface CardTrackingRecord {
  hidden: number
  reactions: number
  favorite: boolean
}

export interface CardTrackingFile {
  version: 1
  legends: Record<string, Record<string, CardTrackingRecord>>
}

export interface RiftboundDataCache {
  cards: Card[]
  legends: Legend[]
}

interface CacheEnvelope {
  savedAt: number
  data: unknown
}

const COUNTS_KEY = 'hidden-and-action-counts'
const COUNTS_MIGRATED_KEY = 'hidden-and-action-counts-migrated-to-browser'
const THEME_KEY = 'hidden-and-action-theme'
const TRACKING_KEY = 'hidden-and-action-tracking-v1'
const DATA_CACHE_KEY = 'hidden-and-action-riftbound-data-v13'
const DATA_CACHE_TTL = 6 * 60 * 60 * 1000

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function loadSeenCounts(): SeenCounts {
  try {
    const saved = localStorage.getItem(COUNTS_KEY)
    if (!saved) return {}

    const parsed: unknown = JSON.parse(saved)
    if (!isRecord(parsed)) return {}

    return Object.fromEntries(
      Object.entries(parsed).filter(
        ([, value]) => typeof value === 'number' && Number.isInteger(value) && value >= 0,
      ),
    ) as SeenCounts
  } catch (error) {
    console.error('Could not load saved counters.', error)
    return {}
  }
}

export function hasMigratedSeenCounts(): boolean {
  try {
    return localStorage.getItem(COUNTS_MIGRATED_KEY) === 'true'
  } catch (error) {
    console.error('Could not check the saved-counter migration status.', error)
    return false
  }
}

export function markSeenCountsMigrated(): void {
  try {
    localStorage.setItem(COUNTS_MIGRATED_KEY, 'true')
  } catch (error) {
    console.error('Could not save the counter migration status.', error)
  }
}

export function loadColorTheme(): ColorTheme {
  try {
    return localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark'
  } catch (error) {
    console.error('Could not load the saved color theme.', error)
    return 'dark'
  }
}

export function saveColorTheme(theme: ColorTheme): void {
  try {
    localStorage.setItem(THEME_KEY, theme)
  } catch (error) {
    console.error('Could not save the selected color theme.', error)
  }
}

export function createEmptyCardTrackingFile(): CardTrackingFile {
  return { version: 1, legends: {} }
}

function normalizeCardTrackingFile(value: unknown): CardTrackingFile | undefined {
  if (!isRecord(value) || value.version !== 1 || !isRecord(value.legends)) return undefined

  const legends: CardTrackingFile['legends'] = {}
  for (const [legendId, cards] of Object.entries(value.legends)) {
    if (!isRecord(cards)) return undefined
    const records: Record<string, CardTrackingRecord> = {}
    for (const [cardId, record] of Object.entries(cards)) {
      if (!isRecord(record)) return undefined
      const hidden = record.hidden
      const reactions = record.reactions
      if (typeof hidden !== 'number' || !Number.isInteger(hidden) || hidden < 0
        || typeof reactions !== 'number' || !Number.isInteger(reactions) || reactions < 0
        || typeof record.favorite !== 'boolean') return undefined
      records[cardId] = { hidden, reactions, favorite: record.favorite }
    }
    legends[legendId] = records
  }

  return { version: 1, legends }
}

export function loadCardTracking(): CardTrackingFile {
  const saved = localStorage.getItem(TRACKING_KEY)
  if (!saved) return createEmptyCardTrackingFile()

  const data: unknown = JSON.parse(saved)
  const tracking = normalizeCardTrackingFile(data)
  if (!tracking) throw new Error('The saved browser tracking data has an invalid format.')
  return tracking
}

export function saveCardTracking(tracking: CardTrackingFile): void {
  localStorage.setItem(TRACKING_KEY, JSON.stringify(tracking))
}

export function importLegacySeenCounts(
  tracking: CardTrackingFile,
  counts: SeenCounts,
): boolean {
  let hasImportedCounts = false
  for (const [key, count] of Object.entries(counts)) {
    const firstSeparator = key.indexOf(':')
    const secondSeparator = key.indexOf(':', firstSeparator + 1)
    if (firstSeparator < 1 || secondSeparator < 0) continue

    const legendId = key.slice(0, firstSeparator)
    const mechanic = key.slice(firstSeparator + 1, secondSeparator)
    const cardId = key.slice(secondSeparator + 1)
    if (!cardId || (mechanic !== 'Hidden' && mechanic !== 'Reaction')) continue

    const records = tracking.legends[legendId] ??= {}
    const record = records[cardId] ??= { hidden: 0, reactions: 0, favorite: false }
    const field = mechanic === 'Hidden' ? 'hidden' : 'reactions'
    record[field] = Math.max(record[field], count)
    hasImportedCounts = true
  }
  return hasImportedCounts
}

export function loadCachedRiftboundData(
  isValid: (value: unknown) => value is RiftboundDataCache,
): RiftboundDataCache | undefined {
  try {
    const saved = localStorage.getItem(DATA_CACHE_KEY)
    if (!saved) return undefined

    const envelope: unknown = JSON.parse(saved)
    if (!isRecord(envelope)
      || typeof envelope.savedAt !== 'number'
      || Date.now() - envelope.savedAt >= DATA_CACHE_TTL
      || !isValid(envelope.data)) {
      localStorage.removeItem(DATA_CACHE_KEY)
      return undefined
    }

    return envelope.data
  } catch (error) {
    console.warn('Could not read the cached Riftbound data.', error)
    return undefined
  }
}

export function saveCachedRiftboundData(data: RiftboundDataCache): void {
  const envelope: CacheEnvelope = { savedAt: Date.now(), data }
  try {
    localStorage.setItem(DATA_CACHE_KEY, JSON.stringify(envelope))
  } catch (error) {
    console.warn('Could not cache the Riftbound data locally.', error)
  }
}

export function seenCountKey(legendId: string, mechanic: CardMechanic, cardId: string): string {
  return `${legendId}:${mechanic}:${cardId}`
}
