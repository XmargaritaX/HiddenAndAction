import type { Card, CardMechanic, Legend } from './types'

export type SeenCounts = Record<string, number>
export interface RiftboundDataCache {
  cards: Card[]
  legends: Legend[]
}

interface CacheEnvelope {
  savedAt: number
  data: unknown
}

const COUNTS_KEY = 'hidden-and-action-counts'
const DATA_CACHE_KEY = 'hidden-and-action-riftbound-data-v9'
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

export function saveSeenCounts(counts: SeenCounts): void {
  try {
    localStorage.setItem(COUNTS_KEY, JSON.stringify(counts))
  } catch (error) {
    console.error('Could not save card counters.', error)
  }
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
