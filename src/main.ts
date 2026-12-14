import './style.css'
import { loadRiftboundData } from './api'
import { isBaseFavoriteForLegend } from './base-favorites'
import { HIDDEN_CARD_IDS } from './card-exclusions'
import { DOMAIN_ICON_URLS } from './domain-icons'
import {
  createEmptyCardTrackingFile,
  hasMigratedSeenCounts,
  importLegacySeenCounts,
  loadColorTheme,
  loadCardTracking,
  loadSeenCounts,
  markSeenCountsMigrated,
  saveColorTheme,
  saveCardTracking,
} from './storage'
import type { CardTrackingFile, CardTrackingRecord, ColorTheme } from './storage'
import type { Card, CardMechanic, Legend } from './types'

type ReactionFilter = 'all' | 'action' | 'reaction'
type SaveStatus = 'ready' | 'saving' | 'saved' | 'error'

function getApp(): HTMLDivElement {
  const element = document.querySelector<HTMLDivElement>('#app')
  if (!element) throw new Error('The #app element was not found.')
  return element
}

const app = getApp()
const RIOT_GLYPH_BASE = 'https://assetcdn.rgpub.io/public/live/riot-shared/player-experiences/riot-glyphs/rb/latest'

function applyColorTheme(): void {
  document.documentElement.dataset.theme = colorTheme
  const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
  if (themeColor) themeColor.content = colorTheme === 'dark' ? '#121018' : '#f5f2f8'
}

let trackingData: CardTrackingFile = createEmptyCardTrackingFile()
let cards: Card[] = []
let legends: Legend[] = []
let selectedLegendId = ''
let selectedMechanic: CardMechanic = 'Hidden'
let reactionFilter: ReactionFilter = 'all'
let sortBySeen = true
let legendSearchOpen = false
let legendSearchQuery = ''
let energyThreshold = 0
let colorTheme: ColorTheme = loadColorTheme()
let saveStatus: SaveStatus = 'ready'
let trackingRevision = 0
let saveQueue: Promise<void> = Promise.resolve()

applyColorTheme()

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character] ?? character)
}

function safeImageUrl(value: string): string {
  try {
    const url = new URL(value)
    if (url.protocol === 'https:') return url.href
  } catch {
    return ''
  }
  return ''
}

app.addEventListener('error', (event) => {
  const image = event.target
  if (!(image instanceof HTMLImageElement) || !image.dataset.imageFallback) return

  const fallback = document.createElement('span')
  fallback.className = `image-fallback image-fallback-${image.dataset.imageFallback}`
  fallback.textContent = 'IMAGE UNAVAILABLE'
  image.replaceWith(fallback)
}, true)

function currentLegend(): Legend | undefined {
  return legends.find((legend) => legend.id === selectedLegendId)
}

function isPlayable(card: Card, legend: Legend): boolean {
  if (card.isSignature) return card.isSignatureOf === legend.id
  return card.colors.length > 0
    && card.colors.every((color) => legend.colors.includes(color))
}

function getTrackingRecord(legendId: string, cardId: string): CardTrackingRecord {
  return trackingData.legends[legendId]?.[cardId] ?? { hidden: 0, reactions: 0, favorite: false }
}

function getSeenCount(legendId: string, cardId: string, mechanic: CardMechanic): number {
  const record = getTrackingRecord(legendId, cardId)
  return mechanic === 'Hidden' ? record.hidden : record.reactions
}

function updateSaveStatus(status: SaveStatus): void {
  saveStatus = status
  const indicator = app.querySelector<HTMLSpanElement>('#save-status')
  if (!indicator) return

  indicator.dataset.state = status
  const label = indicator.querySelector<HTMLSpanElement>('.save-status-label')
  if (!label) return
  label.textContent = status === 'saving'
    ? 'SAVING'
    : status === 'saved'
      ? 'SAVED'
      : status === 'error'
        ? 'SAVE ERROR'
        : 'BROWSER'
}

function persistTrackingData(): void {
  const revision = ++trackingRevision
  const snapshot: CardTrackingFile = {
    version: 1,
    legends: Object.fromEntries(
      Object.entries(trackingData.legends).map(([legendId, records]) => [
        legendId,
        Object.fromEntries(Object.entries(records).map(([cardId, record]) => [
          cardId,
          { ...record },
        ])),
      ]),
    ),
  }
  updateSaveStatus('saving')
  saveQueue = saveQueue
    .then(() => saveCardTracking(snapshot))
    .then(() => {
      if (revision === trackingRevision) updateSaveStatus('saved')
    })
    .catch((error: unknown) => {
      console.error('Could not persist card tracking data.', error)
      if (revision === trackingRevision) updateSaveStatus('error')
    })
}

function renderColors(colors: Card['colors']): string {
  return colors.map((color) =>
    `<img class="domain-symbol" src="${DOMAIN_ICON_URLS[color]}" alt="${escapeHtml(color)}" title="${escapeHtml(color)}" width="24" height="24" loading="lazy" />`,
  ).join('')
}

function renderEffect(text: string): string {
  const normalizedText = text
    .replace(/&gt;/g, '>')
    .replace(/&lt;/g, '<')
    .replace(/&amp;/g, '&')
  const escapedText = escapeHtml(normalizedText)
    .replace(/\)(?=\s*(?:\[[A-Z]|[A-Z]))/g, ')\n')
    .replace(/([.!?])\s*(?=[A-Z\[])/g, '$1\n')

  return escapedText.replace(
    /:rb_(rune_(?:fury|calm|mind|body|chaos|order|rainbow)|energy_([0-7])|might|exhaust):/gi,
    (_token, name: string, energy: string | undefined) => {
      if (energy !== undefined) {
        return `<span class="energy-symbol" role="img" aria-label="${energy} energy" title="${energy} energy">${energy}</span>`
      }

      const normalizedName = name.toLowerCase()
      if (normalizedName.startsWith('rune_')) {
        const domain = normalizedName.slice(5)
        const iconUrl = domain === 'rainbow'
          ? `${RIOT_GLYPH_BASE}/rune_rainbow.svg`
          : DOMAIN_ICON_URLS[domain[0].toUpperCase() + domain.slice(1) as keyof typeof DOMAIN_ICON_URLS]
        return `<img class="effect-symbol" src="${iconUrl}" alt="${escapeHtml(domain)}" title="${escapeHtml(domain)}" />`
      }

      return `<img class="effect-symbol effect-glyph" src="${RIOT_GLYPH_BASE}/${normalizedName}.svg" alt="${normalizedName}" title="${normalizedName}" />`
    },
  )
}

function renderPowerStat(power: number | undefined): string {
  const value = power ?? 0
  const display = value > 0
    ? `<span class="modal-power-symbols">${Array.from({ length: value }, () => '<span class="energy-symbol" aria-hidden="true">1</span>').join('')}</span>`
    : '<strong>0</strong>'

  return `<div class="modal-stat modal-stat-power"><span>Power</span>${display}</div>`
}

function legendCardFor(legend: Legend): Card | undefined {
  return cards.find((card) =>
    card.cardType.toLowerCase() === 'legend'
    && card.tags?.some((tag) => tag.toLocaleLowerCase() === legend.name.toLocaleLowerCase()),
  )
}

function renderLegendCardDetails(legend: Legend, card: Card | undefined): string {
  const signatureCard = legend.signatureCardId
    ? cards.find((candidate) => candidate.id === legend.signatureCardId)
    : undefined
  const name = card?.name ?? legend.name
  const description = card?.effect
    ? `<section class="legend-card-description"><h3>Description</h3><p>${renderEffect(card.effect)}</p></section>`
    : ''
  const signature = signatureCard
    ? `<section class="legend-signature"><span>Signature ${escapeHtml(signatureCard.cardType)}</span><button type="button" data-open-card="${escapeHtml(signatureCard.id)}">${escapeHtml(signatureCard.name)} <b>${signatureCard.cost} ENERGY</b></button></section>`
    : ''
  const tags = (card?.tags ?? []).map((tag) =>
    `<span class="modal-tag">${escapeHtml(tag)}</span>`,
  ).join('')

  return `
    <div class="selected-legend-info">
      <span class="selected-legend-kicker">SELECTED LEGEND</span>
      <h2>${escapeHtml(name)}</h2>
      ${tags ? `<div class="modal-tags">${tags}</div>` : ''}
      ${description}
      ${signature}
    </div>
  `
}

function renderLegendOptions(query: string): string {
  const normalizedQuery = query.trim().toLocaleLowerCase()
  const matches = legends.filter((legend) =>
    legend.name.toLocaleLowerCase().includes(normalizedQuery),
  )

  if (matches.length === 0) {
    return '<div class="legend-search-empty">No legends found.</div>'
  }

  return matches.map((legend) => `
    <button
      type="button"
      class="legend-option ${legend.id === selectedLegendId ? 'is-selected' : ''}"
      role="option"
      aria-selected="${legend.id === selectedLegendId}"
      data-legend="${escapeHtml(legend.id)}"
    >
      <span>${escapeHtml(legend.name)}</span>
      <span class="legend-option-domains">${renderColors(legend.colors)}</span>
    </button>
  `).join('')
}

function renderCard(card: Card, legend: Legend, mechanic: CardMechanic): string {
  const record = getTrackingRecord(legend.id, card.id)
  const isBaseFavorite = isBaseFavoriteForLegend(legend.id, card.name, mechanic)
  const seen = getSeenCount(legend.id, card.id, mechanic)
  const imageUrl = safeImageUrl(card.imageUrl)
  const image = imageUrl
    ? `<img class="card-image" data-image-fallback="card" src="${escapeHtml(imageUrl)}" alt="${escapeHtml(card.name)} card image" loading="lazy" />`
    : '<div class="card-image card-image-missing" aria-label="Image unavailable">NO<br />IMAGE</div>'

  return `
    <article class="card ${isBaseFavorite ? 'is-base-favorite' : ''}">
      ${isBaseFavorite ? '<span class="base-favorite-badge">POPULAR</span>' : ''}
      <button class="card-open" type="button" data-open-card="${escapeHtml(card.id)}" aria-label="View ${escapeHtml(card.name)} card">
        ${image}
      </button>
      <div class="seen-controls">
        <button type="button" class="favorite-button ${isBaseFavorite || record.favorite ? 'is-favorite' : ''}" data-favorite="${escapeHtml(card.id)}" aria-label="${isBaseFavorite ? 'Popular base favorite' : record.favorite ? 'Remove' : 'Mark'} ${escapeHtml(card.name)} as a favorite" aria-pressed="${isBaseFavorite || record.favorite}" title="${isBaseFavorite ? 'Popular base favorite' : record.favorite ? 'Remove favorite' : 'Mark as favorite'}" ${isBaseFavorite ? 'disabled' : ''}>${isBaseFavorite || record.favorite ? '★' : '☆'}</button>
        <div class="counter-controls">
          <button type="button" class="count-button" data-action="decrease" data-card="${escapeHtml(card.id)}" aria-label="Decrease times seen for ${escapeHtml(card.name)}" ${seen === 0 ? 'disabled' : ''}>−</button>
          <output aria-label="Times seen">${seen}</output>
          <button type="button" class="count-button count-add" data-action="increase" data-card="${escapeHtml(card.id)}" aria-label="Increase times seen for ${escapeHtml(card.name)}">+</button>
        </div>
      </div>
    </article>
  `
}

function openCardModal(card: Card) {
  const dialog = app.querySelector<HTMLDialogElement>('#card-modal')
  const content = app.querySelector<HTMLDivElement>('#card-modal-content')
  if (!dialog || !content) throw new Error('The card details dialog was not found.')

  const imageUrl = safeImageUrl(card.imageUrl)
  const image = imageUrl
    ? `<img class="modal-card-image" data-image-fallback="modal" src="${escapeHtml(imageUrl)}" alt="${escapeHtml(card.name)}" />`
    : '<div class="modal-image-missing">IMAGE UNAVAILABLE</div>'
  const colors = card.colors.map((color) => `
    <span class="modal-chip modal-domain-chip">
      <img class="domain-symbol" src="${DOMAIN_ICON_URLS[color]}" alt="" />
      ${escapeHtml(color)}
    </span>
  `).join('')
  const tags = (card.tags ?? []).map((tag) =>
    `<span class="modal-tag">${escapeHtml(tag)}</span>`,
  ).join('')
  const cardNumber = card.setCode && card.collectorNumber !== undefined
    ? `${card.setCode}-${String(card.collectorNumber).padStart(3, '0')}`
    : undefined
  const flavorText = card.flavorText
    ? `<section class="modal-info-section"><h3>Flavor Text</h3><p class="modal-flavor">${escapeHtml(card.flavorText)}</p></section>`
    : ''
  const cardInfo = [
    card.artist ? `<p><span>Artist:</span> ${escapeHtml(card.artist)}</p>` : '',
    card.setLabel ? `<p><span>Set:</span> ${escapeHtml(card.setLabel)}</p>` : '',
    cardNumber ? `<p><span>Card Number:</span> ${escapeHtml(cardNumber)}</p>` : '',
  ].filter(Boolean).join('')
  content.innerHTML = `
    <div class="modal-card-art">${image}</div>
    <div class="modal-card-details">
      <h2>${escapeHtml(card.name)}</h2>
      <div class="modal-chips">
        <span class="modal-chip">${escapeHtml(card.cardType)}</span>
        ${card.rarity ? `<span class="modal-chip modal-rarity-chip">${escapeHtml(card.rarity)}</span>` : ''}
        ${colors}
      </div>
      ${tags ? `<div class="modal-tags">${tags}</div>` : ''}
      ${card.cardType.toLowerCase() === 'legend' ? '' : `<div class="modal-stats">
        <div class="modal-stat"><span>Energy</span><strong>${card.cost}</strong></div>
        ${renderPowerStat(card.powerCost)}
        <div class="modal-stat"><span>Might</span><strong>${card.might ?? 0}</strong></div>
      </div>`}
      <section class="modal-info-section"><h3>Description</h3><p class="modal-card-effect">${renderEffect(card.effect)}</p></section>
      ${flavorText}
      ${cardInfo ? `<section class="modal-card-information"><h3>Card Information</h3>${cardInfo}</section>` : ''}
    </div>
  `

  dialog.showModal()
  app.querySelector<HTMLButtonElement>('#modal-close')?.focus()
}

function render() {
  const legend = currentLegend()

  if (!legend) {
    app.innerHTML = '<main class="empty-state"><h1>No legends available</h1></main>'
    return
  }

  const possibleCards = cards.filter((card) =>
    !HIDDEN_CARD_IDS.has(card.id)
    &&
    !card.isBanned
    &&
    card.mechanics.length > 0
    && card.cardType.toLowerCase() !== 'legend'
    && isPlayable(card, legend),
  )
  const mechanicCards = selectedMechanic === 'Reaction'
    ? possibleCards.filter((card) => card.mechanics.includes('Action') || card.mechanics.includes('Reaction'))
    : possibleCards.filter((card) => card.mechanics.includes('Hidden'))
  const subtypeCards = selectedMechanic === 'Reaction' && reactionFilter !== 'all'
    ? mechanicCards.filter((card) => card.mechanics.includes(reactionFilter === 'action' ? 'Action' : 'Reaction'))
    : mechanicCards
  const maxEnergyThreshold = Math.max(0, ...mechanicCards.map((card) => card.cost))
  const costFilteredCards = selectedMechanic === 'Reaction'
    ? subtypeCards.filter((card) => energyThreshold === 0 || card.cost <= energyThreshold)
    : subtypeCards
  const filteredCards = costFilteredCards
    .sort((a, b) => {
      const baseFavoriteDifference = Number(isBaseFavoriteForLegend(legend.id, b.name, selectedMechanic))
        - Number(isBaseFavoriteForLegend(legend.id, a.name, selectedMechanic))
      if (baseFavoriteDifference !== 0) return baseFavoriteDifference

      const favoriteDifference = Number(getTrackingRecord(legend.id, b.id).favorite)
        - Number(getTrackingRecord(legend.id, a.id).favorite)
      if (favoriteDifference !== 0) return favoriteDifference

      if (sortBySeen) return getSeenCount(legend.id, b.id, selectedMechanic)
        - getSeenCount(legend.id, a.id, selectedMechanic)
        || a.cost - b.cost || a.name.localeCompare(b.name)
      return a.cost - b.cost || a.name.localeCompare(b.name)
    })

  app.innerHTML = `
    <header class="topbar">
      <a class="brand" href="#" aria-label="Hidden & Reaction home">
        <span class="brand-mark"><img class="brand-logo" src="${import.meta.env.BASE_URL}brand-logo.png" alt="" aria-hidden="true" /></span>
        <span class="brand-copy"><span class="brand-name">HIDDEN <i>&</i> REACTION</span><span class="brand-caption">RIFTBOUND MATCHUP TRACKER</span></span>
      </a>
      <div class="topbar-actions">
        <span class="save-status" id="save-status" data-state="${saveStatus}" aria-live="polite">
          <span class="save-status-dot" aria-hidden="true"></span>
          <span class="save-status-label">${saveStatus === 'ready' ? 'BROWSER' : saveStatus === 'saving' ? 'SAVING' : saveStatus === 'saved' ? 'SAVED' : 'SAVE ERROR'}</span>
        </span>
        <button type="button" class="theme-toggle" id="theme-toggle" aria-label="Switch to ${colorTheme === 'dark' ? 'light' : 'dark'} theme" aria-pressed="${colorTheme === 'light'}" title="Switch to ${colorTheme === 'dark' ? 'light' : 'dark'} theme">
          ${colorTheme === 'dark'
            ? '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>'
            : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.2 15.4A8.5 8.5 0 0 1 8.6 3.8 8.5 8.5 0 1 0 20.2 15.4Z"/></svg>'}
          <span>${colorTheme === 'dark' ? 'Light' : 'Dark'} mode</span>
        </button>
      </div>
    </header>

    <main class="workspace">
      <aside class="matchup-panel" aria-label="Matchup selection">
        <div class="matchup-panel-heading">
          <div class="matchup-label"><span class="step-number">01</span><label for="legend-search">OPPONENT LEGEND</label></div>
        </div>
        <div class="legend-picker">
          <label class="picker-title" for="legend-search">Choose a legend</label>
          <div class="legend-search-wrap">
            <span class="search-icon" aria-hidden="true">⌕</span>
            <input
              id="legend-search"
              type="search"
              role="combobox"
              aria-label="Search opponent legends"
              aria-autocomplete="list"
              aria-controls="legend-options"
              aria-expanded="${legendSearchOpen}"
              autocomplete="off"
              placeholder="Search legends..."
              value="${escapeHtml(legendSearchOpen ? legendSearchQuery : legend.name)}"
            />
            <div class="legend-options" id="legend-options" role="listbox" ${legendSearchOpen ? '' : 'hidden'}>
              ${renderLegendOptions(legendSearchOpen ? legendSearchQuery : '')}
            </div>
          </div>
        </div>
        <div class="sidebar-legend">
          <button type="button" class="selected-legend-art" data-open-art="legend:${escapeHtml(legend.id)}" aria-label="View ${escapeHtml(legend.name)} card details">
            ${safeImageUrl(legend.imageUrl)
              ? `<img data-image-fallback="legend" src="${escapeHtml(safeImageUrl(legend.imageUrl))}" alt="${escapeHtml(legend.name)} legend card" />`
              : '<span class="matchup-card-missing">IMAGE UNAVAILABLE</span>'}
            <span class="art-zoom" aria-hidden="true">↗</span>
          </button>
          ${renderLegendCardDetails(legend, legendCardFor(legend))}
        </div>
      </aside>

      <section class="cards-section">
        <div class="section-heading">
          <div><p class="eyebrow"><span>02</span> / MATCHUP</p><h2>Possible cards</h2></div>
        </div>
        <div class="card-toolbar">
          <div class="mechanic-tabs" role="tablist" aria-label="Card type">
            <button type="button" class="mechanic-tab mechanic-tab-hidden ${selectedMechanic === 'Hidden' ? 'is-active' : ''}" data-filter="Hidden" role="tab" aria-selected="${selectedMechanic === 'Hidden'}">
              <span class="mechanic-tab-title">Hidden</span>
              <span class="mechanic-tab-count">${possibleCards.filter((card) => card.mechanics.includes('Hidden')).length}</span>
            </button>
            <button type="button" class="mechanic-tab mechanic-tab-reaction ${selectedMechanic === 'Reaction' ? 'is-active' : ''}" data-filter="Reaction" role="tab" aria-selected="${selectedMechanic === 'Reaction'}">
              <span class="mechanic-tab-title">Reactions</span>
              <span class="mechanic-tab-count">${mechanicCards.length}</span>
            </button>
          </div>
          ${selectedMechanic === 'Reaction' ? `<div class="reaction-subfilters" role="group" aria-label="Filter Actions and Reactions">
            <button type="button" class="subfilter-button ${reactionFilter === 'all' ? 'is-active' : ''}" data-reaction-filter="all">Both <span>${mechanicCards.length}</span></button>
            <button type="button" class="subfilter-button ${reactionFilter === 'action' ? 'is-active' : ''}" data-reaction-filter="action">Actions <span>${mechanicCards.filter((card) => card.mechanics.includes('Action')).length}</span></button>
            <button type="button" class="subfilter-button ${reactionFilter === 'reaction' ? 'is-active' : ''}" data-reaction-filter="reaction">Reactions <span>${mechanicCards.filter((card) => card.mechanics.includes('Reaction')).length}</span></button>
          </div>
          <div class="cost-filters" aria-label="Filter by energy cost">
            <span class="cost-filter-title" id="energy-filter-title">Energy ≤</span>
            <div class="energy-stepper" role="group" aria-labelledby="energy-filter-title" title="0 = any energy cost">
              <button type="button" class="stepper-button" data-energy-step="-1" aria-label="Decrease energy threshold" ${energyThreshold === 0 ? 'disabled' : ''}>−</button>
              <input id="energy-filter" class="stepper-value" type="number" min="0" max="${maxEnergyThreshold}" step="1" value="${energyThreshold}" aria-label="Maximum energy cost; zero includes any cost" />
              <button type="button" class="stepper-button" data-energy-step="1" aria-label="Increase energy threshold" ${energyThreshold >= maxEnergyThreshold ? 'disabled' : ''}>+</button>
            </div>
          </div>` : ''}
          <button type="button" class="sort-button toolbar-sort ${sortBySeen ? 'is-active' : ''}" id="sort-button" aria-label="${sortBySeen ? 'Sorted by most seen; click to sort by cost' : 'Sorted by cost; click to sort by most seen'}"><span class="sort-icon">↕</span> ${sortBySeen ? 'SEEN' : 'COST'}</button>
        </div>
        <div class="results-summary" aria-live="polite"><span>${filteredCards.length} ${filteredCards.length === 1 ? 'possible card' : 'possible cards'}</span><span>${selectedMechanic === 'Hidden' ? 'HIDDEN WINDOW' : reactionFilter === 'all' ? 'ACTIONS + REACTIONS' : reactionFilter === 'action' ? 'ACTIONS' : 'REACTIONS'}</span></div>
        <div class="card-grid">
          ${filteredCards.length ? filteredCards.map((card) => renderCard(card, legend, selectedMechanic)).join('') : '<div class="no-cards">No cards of this type are available for this legend.</div>'}
        </div>
        <p class="data-note"><span>i</span> Card data and images are provided by the <a href="https://github.com/KalimbaPro/riftbound-api" target="_blank" rel="noreferrer">community Riftbound API</a>, including Radiance cards from the official gallery. Your counters and favorites are saved in this browser.</p>
      </section>
    </main>
    <footer>
      <span>HIDDEN <i>&</i> REACTION</span>
      <nav class="footer-links" aria-label="Site information">
        <a href="https://github.com/XmargaritaX/HiddenAndAction/issues/new" target="_blank" rel="noreferrer">Report a bug</a>
        <button type="button" id="privacy-open">Privacy</button>
        <span>Card data: Community API</span>
        <span>© ${new Date().getFullYear()} Hidden & Reaction</span>
      </nav>
    </footer>
    <dialog class="card-modal" id="card-modal" aria-label="Card details">
      <button class="modal-close" id="modal-close" type="button" aria-label="Close">×</button>
      <div id="card-modal-content"></div>
    </dialog>
    <dialog class="privacy-modal" id="privacy-modal" aria-labelledby="privacy-title">
      <button class="modal-close" id="privacy-close" type="button" aria-label="Close privacy information">×</button>
      <div class="privacy-content">
        <p class="eyebrow"><span>HIDDEN & REACTION</span> / SITE INFORMATION</p>
        <h2 id="privacy-title">Privacy</h2>
        <p>Your seen-card counters, favorites, and theme are saved in this browser and are not shared with other visitors or sent to an app server. They do not sync between devices or browsers.</p>
        <p>This app does not use accounts, analytics, or advertising cookies. It requests card data from the community Riftbound API and loads card images and fonts from their respective providers. Those providers may receive standard connection information when your browser makes a request.</p>
        <p>To report a bug, use <a href="https://github.com/XmargaritaX/HiddenAndAction/issues/new" target="_blank" rel="noreferrer">GitHub Issues</a>.</p>
      </div>
    </dialog>
  `

  app.querySelector<HTMLButtonElement>('#theme-toggle')?.addEventListener('click', () => {
    colorTheme = colorTheme === 'dark' ? 'light' : 'dark'
    applyColorTheme()
    saveColorTheme(colorTheme)
    render()
  })

  const legendInput = app.querySelector<HTMLInputElement>('#legend-search')
  const legendOptions = app.querySelector<HTMLDivElement>('#legend-options')

  legendInput?.addEventListener('focus', () => {
    legendSearchOpen = true
    legendSearchQuery = ''
    legendInput.value = ''
    legendInput.setAttribute('aria-expanded', 'true')
    if (legendOptions) {
      legendOptions.hidden = false
      legendOptions.innerHTML = renderLegendOptions('')
    }
  })

  legendInput?.addEventListener('input', () => {
    legendSearchOpen = true
    legendSearchQuery = legendInput.value
    legendInput.setAttribute('aria-expanded', 'true')
    if (legendOptions) {
      legendOptions.hidden = false
      legendOptions.innerHTML = renderLegendOptions(legendSearchQuery)
    }
  })

  legendInput?.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      legendSearchOpen = false
      legendSearchQuery = ''
      legendInput.value = legend.name
      legendInput.setAttribute('aria-expanded', 'false')
      if (legendOptions) legendOptions.hidden = true
    }

    if (event.key === 'Enter' && legendOptions && !legendOptions.hidden) {
      event.preventDefault()
      legendOptions.querySelector<HTMLButtonElement>('.legend-option')?.click()
    }
  })

  legendOptions?.addEventListener('mousedown', (event) => {
    event.preventDefault()
  })

  legendOptions?.addEventListener('click', (event) => {
    const option = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-legend]')
    if (!option) return

    selectedLegendId = option.dataset.legend ?? ''
    legendSearchOpen = false
    legendSearchQuery = ''
    render()
  })

  legendInput?.addEventListener('blur', () => {
    window.setTimeout(() => {
      if (!legendSearchOpen) return
      legendSearchOpen = false
      legendSearchQuery = ''
      render()
    }, 120)
  })

  app.querySelector<HTMLButtonElement>('#sort-button')?.addEventListener('click', () => {
    sortBySeen = !sortBySeen
    render()
  })

  const energyInput = app.querySelector<HTMLInputElement>('#energy-filter')
  const updateEnergyThreshold = (value: number) => {
    if (!Number.isInteger(value) || value < 0) return
    const maximum = Number(energyInput?.max ?? 0)
    energyThreshold = Math.min(value, maximum)
    render()
  }

  energyInput?.addEventListener('change', () => {
    if (!energyInput.value.trim()) {
      energyInput.value = String(energyThreshold)
      return
    }
    updateEnergyThreshold(Number(energyInput.value))
  })

  app.querySelectorAll<HTMLButtonElement>('[data-energy-step]').forEach((button) => {
    button.addEventListener('click', () => {
      updateEnergyThreshold(energyThreshold + Number(button.dataset.energyStep))
    })
  })

  app.querySelectorAll<HTMLButtonElement>('[data-filter]').forEach((button) => {
    button.addEventListener('click', () => {
      const filter = button.dataset.filter
      if (filter !== 'Hidden' && filter !== 'Reaction') return
      selectedMechanic = filter
      render()
    })
  })

  app.querySelectorAll<HTMLButtonElement>('[data-reaction-filter]').forEach((button) => {
    button.addEventListener('click', () => {
      const filter = button.dataset.reactionFilter
      if (filter !== 'all' && filter !== 'action' && filter !== 'reaction') return
      reactionFilter = filter
      render()
    })
  })

  app.querySelectorAll<HTMLButtonElement>('[data-action]').forEach((button) => {
    button.addEventListener('click', () => {
      const card = cards.find((item) => item.id === button.dataset.card)
      if (!card) return

      const records = trackingData.legends[legend.id] ??= {}
      const record = records[card.id] ??= { hidden: 0, reactions: 0, favorite: false }
      const field = selectedMechanic === 'Hidden' ? 'hidden' : 'reactions'
      const next = record[field] + (button.dataset.action === 'increase' ? 1 : -1)
      record[field] = Math.max(0, next)
      persistTrackingData()
      render()
    })
  })

  app.querySelectorAll<HTMLButtonElement>('[data-favorite]').forEach((button) => {
    button.addEventListener('click', () => {
      const card = cards.find((item) => item.id === button.dataset.favorite)
      if (!card) return

      const records = trackingData.legends[legend.id] ??= {}
      const record = records[card.id] ??= { hidden: 0, reactions: 0, favorite: false }
      record.favorite = !record.favorite
      persistTrackingData()
      render()
    })
  })

  app.querySelectorAll<HTMLButtonElement>('[data-open-card]').forEach((openButton) => {
    const open = () => {
      const card = cards.find((item) => item.id === openButton.dataset.openCard)
      if (card) openCardModal(card)
    }

    openButton.addEventListener('click', open)
    openButton.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return
      event.preventDefault()
      open()
    })
  })

  const dialog = app.querySelector<HTMLDialogElement>('#card-modal')
  app.querySelectorAll<HTMLButtonElement>('[data-open-art]').forEach((artButton) => {
    artButton.addEventListener('click', () => {
      const artId = artButton.dataset.openArt ?? ''
      const [kind, id] = artId.split(':')
      const legendArt = kind === 'legend' ? legends.find((item) => item.id === id) : undefined
      const cardArt = kind === 'card' ? cards.find((item) => item.id === id) : undefined
      if (cardArt) {
        openCardModal(cardArt)
        return
      }

      const legendCard = legendArt ? legendCardFor(legendArt) : undefined
      if (legendCard) {
        openCardModal(legendCard)
        return
      }

      const name = legendArt?.name
      const imageUrl = safeImageUrl(legendArt?.imageUrl ?? '')
      const content = app.querySelector<HTMLDivElement>('#card-modal-content')
      if (!name || !imageUrl || !content || !dialog) return

      content.innerHTML = `
        <div class="art-modal">
          <img class="modal-card-image" data-image-fallback="modal" src="${escapeHtml(imageUrl)}" alt="${escapeHtml(name)}" />
          <div class="modal-card-details"><h2>${escapeHtml(name)}</h2>${legendArt ? `<div class="card-colors">${renderColors(legendArt.colors)}</div>` : ''}</div>
        </div>
      `
      dialog.showModal()
      app.querySelector<HTMLButtonElement>('#modal-close')?.focus()
    })
  })
  app.querySelector<HTMLButtonElement>('#modal-close')?.addEventListener('click', () => dialog?.close())
  dialog?.addEventListener('cancel', (event) => {
    event.preventDefault()
    dialog.close()
  })
  dialog?.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close()
  })
  const privacyDialog = app.querySelector<HTMLDialogElement>('#privacy-modal')
  app.querySelector<HTMLButtonElement>('#privacy-open')?.addEventListener('click', () => privacyDialog?.showModal())
  app.querySelector<HTMLButtonElement>('#privacy-close')?.addEventListener('click', () => privacyDialog?.close())
  privacyDialog?.addEventListener('click', (event) => {
    if (event.target === privacyDialog) privacyDialog.close()
  })
}

function renderLoadError(error: unknown) {
  const message = error instanceof Error ? error.message : 'Unknown error'
  app.innerHTML = `
    <main class="error-state">
      <p class="eyebrow"><span>RIFTBOUND</span> / MATCHUP TRACKER</p>
      <h1>Could not load the tracker.</h1>
      <p>${escapeHtml(message)} Check your browser storage and internet connection, then try again.</p>
      <button type="button" class="sort-button" id="retry-button">RETRY</button>
    </main>
  `
  app.querySelector<HTMLButtonElement>('#retry-button')?.addEventListener('click', loadData)
}

async function loadData() {
  app.innerHTML = '<main class="loading-state"><p class="eyebrow"><span>RIFTBOUND</span> / MATCHUP TRACKER</p><h1>Loading the card catalog...</h1><p>Connecting to the community Riftbound API</p></main>'

  try {
    const data = await loadRiftboundData()
    cards = data.cards
    legends = data.legends
    selectedLegendId = legends[0]?.id ?? ''
    trackingData = loadCardTracking()
    if (!hasMigratedSeenCounts()) {
      importLegacySeenCounts(trackingData, loadSeenCounts())
      saveCardTracking(trackingData)
      markSeenCountsMigrated()
    }
    saveStatus = 'saved'
    render()
  } catch (error) {
    console.error('Could not load Riftbound cards or local tracking data.', error)
    renderLoadError(error)
  }
}

void loadData()
