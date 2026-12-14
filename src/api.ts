import type { Card, CardMechanic, DomainColor, Legend } from './types'
import {
  loadCachedRiftboundData,
  saveCachedRiftboundData,
  type RiftboundDataCache,
} from './storage'

const API_URL = 'https://riftbound-api.kalimbapro.workers.dev/cards'
const PAGE_SIZE = 100

interface ApiCard {
  id: string
  riftbound_id: string
  collector_number: number
  name: string
  banned?: boolean
  attributes: { energy: number | null; might: number | null; power: number | null }
  classification: { type: string; supertype: string | null; rarity: string; domain: string[] }
  text: { plain: string | null; flavour: string | null }
  media: { image_url: string | null; artist: string | null }
  set: { set_id: string; label: string }
  tags: string[]
  metadata: { alternate_art: boolean; signature: boolean }
}

interface ApiPage {
  items: ApiCard[]
  pages: number
}

export type RiftboundData = RiftboundDataCache

const domainColors: DomainColor[] = ['Fury', 'Calm', 'Mind', 'Body', 'Chaos', 'Order']
let memoryCache: RiftboundData | undefined
let pendingRequest: Promise<RiftboundData> | undefined

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item: unknown) => typeof item === 'string')
}

function isNullableNumber(value: unknown): value is number | null {
  return value === null || typeof value === 'number'
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string'
}

function parseApiCard(value: unknown): ApiCard {
  if (!isRecord(value) || !isRecord(value.attributes) || !isRecord(value.classification)
    || !isRecord(value.text) || !isRecord(value.media) || !isRecord(value.set)
    || !isRecord(value.metadata)) {
    throw new Error('The card API returned a card with an invalid format.')
  }

  const { attributes, classification, text, media, set, metadata } = value
  if (typeof value.id !== 'string' || typeof value.riftbound_id !== 'string'
    || typeof value.collector_number !== 'number'
    || typeof value.name !== 'string'
    || (value.banned !== undefined && typeof value.banned !== 'boolean')
    || !isNullableNumber(attributes.energy)
    || !isNullableNumber(attributes.might)
    || !isNullableNumber(attributes.power)
    || typeof classification.type !== 'string'
    || (classification.supertype !== null && typeof classification.supertype !== 'string')
    || typeof classification.rarity !== 'string'
    || !isStringArray(classification.domain)
    || !isNullableString(text.plain)
    || !isNullableString(text.flavour)
    || !isNullableString(media.image_url)
    || !isNullableString(media.artist)
    || typeof set.set_id !== 'string'
    || typeof set.label !== 'string'
    || !isStringArray(value.tags)
    || typeof metadata.alternate_art !== 'boolean'
    || typeof metadata.signature !== 'boolean') {
    throw new Error('The card API returned a card with invalid fields.')
  }

  return {
    id: value.id,
    riftbound_id: value.riftbound_id,
    collector_number: value.collector_number,
    name: value.name,
    ...(value.banned === undefined ? {} : { banned: value.banned }),
    attributes: { energy: attributes.energy, might: attributes.might, power: attributes.power },
    classification: {
      type: classification.type,
      supertype: classification.supertype,
      rarity: classification.rarity,
      domain: classification.domain,
    },
    text: { plain: text.plain, flavour: text.flavour },
    media: { image_url: media.image_url, artist: media.artist },
    set: { set_id: set.set_id, label: set.label },
    tags: value.tags,
    metadata: {
      alternate_art: metadata.alternate_art,
      signature: metadata.signature,
    },
  }
}

function slug(value: string): string {
  return value.toLocaleLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

function domainList(domains: string[]): DomainColor[] {
  return domains.filter((color): color is DomainColor =>
    domainColors.includes(color as DomainColor),
  )
}

function canonicalCardId(card: ApiCard): string {
  const name = card.name
    .replace(/\s*(?:\([^)]*\)\s*)+$/, '')
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
  return JSON.stringify([
    card.classification.type.toLowerCase(),
    card.classification.supertype?.toLowerCase() ?? '',
    name,
    [...card.classification.domain].sort().join(','),
    isApiSignature(card),
  ])
}

function cardPreference(card: ApiCard): number {
  const rulesText = card.text.plain?.trim() ?? ''
  const hasUsableText = rulesText !== '' && rulesText.toLocaleUpperCase() !== '[NO TEXT]'
  return (card.metadata.alternate_art ? 0 : 1_000_000)
    + (hasUsableText ? rulesText.length : 0)
    + (card.media.image_url ? 1 : 0)
}

function isApiSignature(card: ApiCard): boolean {
  return card.metadata.signature
    || card.classification.supertype?.toLowerCase() === 'signature'
}

export function mapApiLegendToLegend(card: ApiCard, signatureCardId?: string): Legend {
  const name = card.tags.at(-1)
  if (!name) throw new Error(`The legend "${card.name}" has no name tag.`)

  return {
    id: slug(name),
    name,
    colors: domainList(card.classification.domain),
    imageUrl: card.media.image_url ?? '',
    ...(signatureCardId ? { signatureCardId } : {}),
  }
}

export function mapApiCardToCard(card: ApiCard, legendTags: ReadonlySet<string> = new Set()): Card {
  const text = card.text.plain ?? ''
  const rulesText = text.replace(/&quot;[\s\S]*?&quot;/gi, '')
  const mechanics: CardMechanic[] = []
  if (/\[Hidden\]\s*\(Hide now for\s+(?::rb_rune_rainbow:|!\[rainbow\]\([^)]*\))\s+to react with later for\s+(?::rb_energy_0:|0)\.\)/i.test(rulesText)) {
    mechanics.push('Hidden')
  }
  if (/\[Action\]\s*\(Play on your turn or in showdowns\.\)|You may play me as a \[Action\]/i.test(rulesText)) {
    mechanics.push('Action')
  }
  if (/\[Reaction\]\s*\(Play any time, even before spells and abilities resolve\.\)|You may play me as a \[Reaction\]/i.test(rulesText)) {
    mechanics.push('Reaction')
  }

  const signatureTag = isApiSignature(card)
    ? card.tags.find((tag) => legendTags.has(tag.toLocaleLowerCase()))
    : undefined

  return {
    id: card.id,
    cardType: card.classification.type,
    isSignature: isApiSignature(card),
    isBanned: card.banned ?? false,
    name: card.name,
    rarity: card.classification.rarity,
    cost: card.attributes.energy ?? 0,
    ...(card.attributes.power === null ? {} : { powerCost: card.attributes.power }),
    ...(card.attributes.might === null ? {} : { might: card.attributes.might }),
    ...(card.text.flavour === null ? {} : { flavorText: card.text.flavour }),
    ...(card.media.artist === null ? {} : { artist: card.media.artist }),
    setCode: card.set.set_id,
    setLabel: card.set.label,
    collectorNumber: card.collector_number,
    tags: card.tags,
    colors: domainList(card.classification.domain),
    mechanics,
    effect: text,
    imageUrl: card.media.image_url ?? '',
    ...(signatureTag ? { isSignatureOf: slug(signatureTag) } : {}),
  }
}

function isRiftboundData(value: unknown): value is RiftboundData {
  if (!isRecord(value) || !Array.isArray(value.cards) || !Array.isArray(value.legends)) return false
  const validMechanics = new Set<CardMechanic>(['Hidden', 'Action', 'Reaction'])
  const validDomains = new Set<DomainColor>(domainColors)
  return value.cards.every((item: unknown) =>
    isRecord(item)
    && typeof item.id === 'string'
    && typeof item.cardType === 'string'
    && typeof item.isSignature === 'boolean'
    && typeof item.isBanned === 'boolean'
    && typeof item.name === 'string'
    && (item.rarity === undefined || typeof item.rarity === 'string')
    && typeof item.cost === 'number'
    && Number.isFinite(item.cost)
    && (item.powerCost === undefined || typeof item.powerCost === 'number')
    && (item.might === undefined || typeof item.might === 'number')
    && (item.flavorText === undefined || typeof item.flavorText === 'string')
    && (item.artist === undefined || typeof item.artist === 'string')
    && (item.setCode === undefined || typeof item.setCode === 'string')
    && (item.setLabel === undefined || typeof item.setLabel === 'string')
    && (item.collectorNumber === undefined || typeof item.collectorNumber === 'number')
    && (item.tags === undefined || isStringArray(item.tags))
    && typeof item.effect === 'string'
    && typeof item.imageUrl === 'string'
    && (item.isSignatureOf === undefined || typeof item.isSignatureOf === 'string')
    && Array.isArray(item.colors)
    && item.colors.every((color: unknown) => typeof color === 'string' && validDomains.has(color as DomainColor))
    && Array.isArray(item.mechanics)
    && item.mechanics.every((mechanic: unknown) => typeof mechanic === 'string' && validMechanics.has(mechanic as CardMechanic)),
  ) && value.legends.every((item: unknown) =>
    isRecord(item)
    && typeof item.id === 'string'
    && typeof item.name === 'string'
    && typeof item.imageUrl === 'string'
    && (item.signatureCardId === undefined || typeof item.signatureCardId === 'string')
    && Array.isArray(item.colors)
    && item.colors.every((color: unknown) => typeof color === 'string' && validDomains.has(color as DomainColor)),
  )
}

async function fetchPage(page: number): Promise<ApiPage> {
  const url = new URL(API_URL)
  url.searchParams.set('size', String(PAGE_SIZE))
  url.searchParams.set('page', String(page))
  url.searchParams.set('sort', 'name')

  const response = await fetch(url)
  if (!response.ok) throw new Error(`The card API responded with status ${response.status}.`)

  const value: unknown = await response.json()
  if (!isRecord(value) || !Array.isArray(value.items)
    || typeof value.pages !== 'number' || !Number.isInteger(value.pages) || value.pages < 1) {
    throw new Error('The card API returned an invalid response.')
  }

  return { items: value.items.map(parseApiCard), pages: value.pages }
}

async function fetchAndMapRiftboundData(): Promise<RiftboundData> {
  const firstPage = await fetchPage(1)
  const remainingPages: ApiPage[] = []

  for (let firstPageNumber = 2; firstPageNumber <= firstPage.pages; firstPageNumber += 4) {
    const pageNumbers = Array.from(
      { length: Math.min(4, firstPage.pages - firstPageNumber + 1) },
      (_, index) => firstPageNumber + index,
    )
    remainingPages.push(...await Promise.all(pageNumbers.map(fetchPage)))
  }

  const allCards = [firstPage, ...remainingPages].flatMap((page) => page.items)
  const uniqueCards = new Map<string, ApiCard>()
  for (const card of allCards) {
    const key = canonicalCardId(card)
    const existing = uniqueCards.get(key)
    if (!existing || cardPreference(card) > cardPreference(existing)) {
      uniqueCards.set(key, card)
    }
  }

  const apiCards = [...uniqueCards.values()]
  const legendCards = apiCards.filter((card) =>
    card.classification.type.toLowerCase() === 'legend',
  )
  const legendsById = new Map<string, Legend>()

  for (const apiLegend of legendCards) {
    const legend = mapApiLegendToLegend(apiLegend)
    const existing = legendsById.get(legend.id)
    if (existing) {
      existing.colors = [...new Set([...existing.colors, ...legend.colors])]
      if (!existing.imageUrl && legend.imageUrl) existing.imageUrl = legend.imageUrl
    } else {
      legendsById.set(legend.id, legend)
    }
  }

  const legends = [...legendsById.values()]
  const legendTags = new Set(legends.map((legend) => legend.name.toLocaleLowerCase()))
  const cards = apiCards.map((card) => mapApiCardToCard(card, legendTags))

  for (const legend of legends) {
    const signature = apiCards.find((card) =>
      isApiSignature(card)
      && card.tags.some((tag) => tag.toLocaleLowerCase() === legend.name.toLocaleLowerCase()),
    )
    if (signature) legend.signatureCardId = signature.id
  }

  return { cards, legends: legends.sort((a, b) => a.name.localeCompare(b.name)) }
}

export async function loadRiftboundData(): Promise<RiftboundData> {
  if (memoryCache) return memoryCache
  const cached = loadCachedRiftboundData(isRiftboundData)
  if (cached) {
    memoryCache = cached
    return cached
  }
  if (pendingRequest) return pendingRequest

  pendingRequest = fetchAndMapRiftboundData()
    .then((data) => {
      memoryCache = data
      saveCachedRiftboundData(data)
      return data
    })
    .finally(() => {
      pendingRequest = undefined
    })
  return pendingRequest
}
