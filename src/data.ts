import type { Card, CardMechanic, DomainColor, Legend } from './types'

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

export interface RiftboundData {
  cards: Card[]
  legends: Legend[]
}

const domainColors: DomainColor[] = ['Fury', 'Calm', 'Mind', 'Body', 'Chaos', 'Order']

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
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
    || !isRecord(value.text) || !isRecord(value.media) || !isRecord(value.set)) {
    throw new Error('La API de cartas devolvió una carta con un formato no válido.')
  }

  const { attributes, classification, text, media, set } = value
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
    || (media.image_url !== null && typeof media.image_url !== 'string')
    || !isNullableString(media.artist)
    || typeof set.set_id !== 'string'
    || typeof set.label !== 'string'
    || !isStringArray(value.tags)
    || !isRecord(value.metadata)
    || typeof value.metadata.alternate_art !== 'boolean'
    || typeof value.metadata.signature !== 'boolean') {
    throw new Error('La API de cartas devolvió una carta con campos no válidos.')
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
      alternate_art: value.metadata.alternate_art,
      signature: value.metadata.signature,
    },
  }
}

async function fetchPage(page: number): Promise<ApiPage> {
  const url = new URL(API_URL)
  url.searchParams.set('size', String(PAGE_SIZE))
  url.searchParams.set('page', String(page))
  url.searchParams.set('sort', 'name')

  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`La API de cartas respondió con el estado ${response.status}.`)
  }

  const value: unknown = await response.json()
  if (!isRecord(value) || !Array.isArray(value.items) || typeof value.pages !== 'number') {
    throw new Error('La API de cartas devolvió una respuesta no válida.')
  }

  return { items: value.items.map(parseApiCard), pages: value.pages }
}

function slug(value: string): string {
  return value.toLocaleLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

function normalizeCard(card: ApiCard, legendTags: Set<string>): Card {
  const text = card.text.plain ?? ''
  const mechanics: CardMechanic[] = []
  if (/\[Hidden\]\s*\(Hide now\b/i.test(text)) mechanics.push('Hidden')
  if (
    /Play any time, even before spells and abilities resolve\./i.test(text)
    || /\[Action\]\s*\(Play on your turn or in showdowns\.\)/i.test(text)
  ) {
    mechanics.push('Reaction')
  }

  const signatureTag = card.classification.supertype?.toLowerCase() === 'signature'
    ? card.tags.find((tag) => legendTags.has(tag))
    : undefined

  return {
    id: card.id,
    cardType: card.classification.type,
    isSignature: card.metadata.signature
      || card.classification.supertype?.toLowerCase() === 'signature',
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
    colors: card.classification.domain.filter((color): color is DomainColor =>
      domainColors.includes(color as DomainColor),
    ),
    mechanics,
    effect: text,
    imageUrl: card.media.image_url ?? '',
    ...(signatureTag ? { isSignatureOf: slug(signatureTag) } : {}),
  }
}

function canonicalCardId(card: ApiCard): string {
  const name = card.name
    .replace(/\s*\(Alternate Art\)$/i, '')
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
  const domains = [...card.classification.domain].sort().join(',')
  return `${card.classification.type.toLowerCase()}:${name}:${domains}`
}

export async function loadRiftboundData(): Promise<RiftboundData> {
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
  const apiCardsById = new Map<string, ApiCard>()
  for (const card of allCards) {
    const key = canonicalCardId(card)
    const existing = apiCardsById.get(key)
    if (!existing || (existing.metadata.alternate_art && !card.metadata.alternate_art)) {
      apiCardsById.set(key, card)
    }
  }
  const apiCards = [...apiCardsById.values()]
  const legendCards = apiCards.filter((card) =>
    card.classification.type.toLowerCase() === 'legend',
  )
  const legendsByTag = new Map<string, Legend>()

  for (const card of legendCards) {
    const tag = card.tags.at(-1)
    if (!tag) continue
    const id = slug(tag)
    const existing = legendsByTag.get(id)
    const colors = card.classification.domain.filter((color): color is DomainColor =>
      domainColors.includes(color as DomainColor),
    )
    if (existing) {
      existing.colors = [...new Set([...existing.colors, ...colors])]
    } else {
      legendsByTag.set(id, { id, name: tag, colors, imageUrl: card.media.image_url ?? '' })
    }
  }

  const legendTags = new Set([...legendsByTag.values()].map((legend) => legend.name))
  const cards = apiCards.map((card) => normalizeCard(card, legendTags))
  const legends = [...legendsByTag.values()]

  for (const legend of legends) {
    const signatureSpell = apiCards.find((card) =>
      card.classification.type.toLowerCase() === 'spell'
      && card.classification.supertype?.toLowerCase() === 'signature'
      && card.tags.includes(legend.name),
    )
    if (signatureSpell) legend.signatureCardId = signatureSpell.id
  }

  return { cards, legends: legends.sort((a, b) => a.name.localeCompare(b.name)) }
}
