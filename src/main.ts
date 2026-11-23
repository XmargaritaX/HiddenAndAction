import './style.css'
import { loadRiftboundData } from './data'
import { DOMAIN_ICON_URLS } from './domain-icons'
import type { Card, CardMechanic, Legend } from './types'

const STORAGE_KEY = 'hidden-and-action-counts'
type Counts = Record<string, number>

function getApp(): HTMLDivElement {
  const element = document.querySelector<HTMLDivElement>('#app')
  if (!element) throw new Error('No se encontró el elemento #app')
  return element
}

const app = getApp()
const RIOT_GLYPH_BASE = 'https://assetcdn.rgpub.io/public/live/riot-shared/player-experiences/riot-glyphs/rb/latest'

let counts = loadCounts()
let cards: Card[] = []
let legends: Legend[] = []
let selectedLegendId = ''
let selectedMechanic: CardMechanic = 'Hidden'
let sortBySeen = true
let legendSearchOpen = false
let legendSearchQuery = ''
let maxEnergyFilter: number | null = null
let maxPowerFilter: number | null = null

function loadCounts(): Counts {
  const saved = localStorage.getItem(STORAGE_KEY)
  if (!saved) return {}

  try {
    const parsed: unknown = JSON.parse(saved)
    if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
      return Object.fromEntries(
        Object.entries(parsed).filter(
          ([, value]) => typeof value === 'number' && Number.isInteger(value) && value >= 0,
        ),
      ) as Counts
    }
  } catch (error) {
    console.error('No se pudieron cargar los contadores guardados.', error)
  }

  return {}
}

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
    if (url.protocol === 'https:' && url.hostname === 'cmsassets.rgpub.io') return url.href
  } catch {
    return ''
  }
  return ''
}

function saveCounts() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(counts))
}

function currentLegend(): Legend | undefined {
  return legends.find((legend) => legend.id === selectedLegendId)
}

function isPlayable(card: Card, legend: Legend): boolean {
  return card.colors.length > 0 && card.colors.every((color) => legend.colors.includes(color))
}

function countKey(legend: Legend, card: Card): string {
  return `${legend.id}:${card.id}`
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
        return `<span class="energy-symbol" role="img" aria-label="${energy} de energía" title="${energy} de energía">${energy}</span>`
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
  const name = card?.name ?? legend.name
  const rarity = card?.rarity
    ? `<span class="legend-card-chip">${escapeHtml(card.rarity)}</span>`
    : ''
  const domains = legend.colors.map((color) => `
    <span class="legend-card-chip legend-domain-chip">
      <img class="domain-symbol" src="${DOMAIN_ICON_URLS[color]}" alt="" />
      ${escapeHtml(color)}
    </span>
  `).join('')
  const description = card?.effect
    ? `<section class="legend-card-description"><h3>Description</h3><p>${renderEffect(card.effect)}</p></section>`
    : ''
  const tags = (card?.tags ?? []).map((tag) =>
    `<span class="modal-tag">${escapeHtml(tag)}</span>`,
  ).join('')

  return `
    <div class="selected-legend-info">
      <span class="selected-legend-kicker">LEYENDA SELECCIONADA</span>
      <h2>${escapeHtml(name)}</h2>
      <div class="legend-card-chips">
        <span class="legend-card-chip">Legend</span>
        ${rarity}
        ${domains}
      </div>
      ${tags ? `<div class="modal-tags">${tags}</div>` : ''}
      ${description}
    </div>
  `
}

function renderLegendOptions(query: string): string {
  const normalizedQuery = query.trim().toLocaleLowerCase()
  const matches = legends.filter((legend) =>
    legend.name.toLocaleLowerCase().includes(normalizedQuery),
  )

  if (matches.length === 0) {
    return '<div class="legend-search-empty">No se encontraron leyendas.</div>'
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

function renderCard(card: Card, legend: Legend): string {
  const seen = counts[countKey(legend, card)] ?? 0
  const imageUrl = safeImageUrl(card.imageUrl)
  const image = imageUrl
    ? `<img class="card-image" src="${escapeHtml(imageUrl)}" alt="Imagen de ${escapeHtml(card.name)}" loading="lazy" />`
    : '<div class="card-image card-image-missing" aria-label="Imagen no disponible">SIN<br />IMAGEN</div>'

  return `
    <article class="card">
      <button class="card-open" type="button" data-open-card="${escapeHtml(card.id)}" aria-label="Ver carta en grande: ${escapeHtml(card.name)}">
        ${image}
      </button>
      <div class="seen-controls">
        <div class="counter-controls">
          <button type="button" class="count-button" data-action="decrease" data-card="${escapeHtml(card.id)}" aria-label="Restar una vez vista de ${escapeHtml(card.name)}" ${seen === 0 ? 'disabled' : ''}>−</button>
          <output aria-label="Veces vista">${seen}</output>
          <button type="button" class="count-button count-add" data-action="increase" data-card="${escapeHtml(card.id)}" aria-label="Sumar una vez vista a ${escapeHtml(card.name)}">+</button>
        </div>
      </div>
    </article>
  `
}

function openCardModal(card: Card) {
  const dialog = app.querySelector<HTMLDialogElement>('#card-modal')
  const content = app.querySelector<HTMLDivElement>('#card-modal-content')
  if (!dialog || !content) throw new Error('No se encontró el modal de carta.')

  const imageUrl = safeImageUrl(card.imageUrl)
  const image = imageUrl
    ? `<img class="modal-card-image" src="${escapeHtml(imageUrl)}" alt="Imagen de ${escapeHtml(card.name)}" />`
    : '<div class="modal-image-missing">IMAGEN NO DISPONIBLE</div>'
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
    app.innerHTML = '<main class="empty-state"><h1>No hay leyendas disponibles</h1></main>'
    return
  }

  const possibleCards = cards.filter((card) =>
    !card.isBanned
    &&
    card.mechanics.length > 0
    && card.cardType.toLowerCase() !== 'legend'
    && isPlayable(card, legend),
  )
  const mechanicCards = possibleCards.filter((card) => card.mechanics.includes(selectedMechanic))
  const maxEnergy = Math.max(0, ...mechanicCards.map((card) => card.cost))
  const maxPower = Math.max(0, ...mechanicCards.map((card) => card.powerCost ?? 0))
  const effectiveEnergyLimit = Math.min(maxEnergyFilter ?? maxEnergy, maxEnergy)
  const effectivePowerLimit = Math.min(maxPowerFilter ?? maxPower, maxPower)
  const costFilteredCards = selectedMechanic === 'Reaction'
    ? mechanicCards.filter((card) =>
      card.cost <= effectiveEnergyLimit && (card.powerCost ?? 0) <= effectivePowerLimit,
    )
    : mechanicCards
  const filteredCards = costFilteredCards
    .sort((a, b) => {
      if (sortBySeen) return (counts[countKey(legend, b)] ?? 0) - (counts[countKey(legend, a)] ?? 0)
        || a.cost - b.cost || a.name.localeCompare(b.name)
      return a.cost - b.cost || a.name.localeCompare(b.name)
    })

  app.innerHTML = `
    <header class="topbar">
      <a class="brand" href="#" aria-label="Hidden & Reaction, inicio"><span class="brand-mark">H<span>&</span>R</span><span class="brand-name">HIDDEN <i>&</i> REACTION</span></a>
      <span class="topbar-note"><span class="live-dot"></span> GUÍA DE PARTIDA</span>
    </header>

    <main>
      <section class="intro">
        <p class="eyebrow"><span>RIFTBOUND</span> / MATCHUP TRACKER</p>
        <h1>Anticípate a la<br /><em>respuesta.</em></h1>
        <p class="intro-copy">Consulta qué Hidden y Reactions puede jugar tu rival.<br class="desktop-break" /> Lleva la cuenta de lo que ya has visto.</p>
      </section>

      <section class="matchup-panel" aria-label="Selección de enfrentamiento">
        <div class="matchup-panel-heading">
          <div class="matchup-label"><span class="step-number">01</span><label for="legend-search">ELIGE LA LEYENDA RIVAL</label></div>
          <p>Busca una leyenda para consultar sus Hidden y Reactions posibles.</p>
        </div>
        <div class="matchup-layout">
          <div class="legend-picker">
            <label class="picker-title" for="legend-search">Buscar leyenda</label>
            <div class="legend-search-wrap">
              <span class="search-icon" aria-hidden="true">⌕</span>
              <input
                id="legend-search"
                type="search"
                role="combobox"
                aria-label="Buscar leyenda rival"
                aria-autocomplete="list"
                aria-controls="legend-options"
                aria-expanded="${legendSearchOpen}"
                autocomplete="off"
                placeholder="Ej. Ahri, Irelia..."
                value="${escapeHtml(legendSearchOpen ? legendSearchQuery : legend.name)}"
              />
              <div class="legend-options" id="legend-options" role="listbox" ${legendSearchOpen ? '' : 'hidden'}>
                ${renderLegendOptions(legendSearchOpen ? legendSearchQuery : '')}
              </div>
            </div>
            <p class="picker-hint">Escribe para filtrar la lista de leyendas.</p>
          </div>
          <div class="selected-legend">
            <button type="button" class="selected-legend-art" data-open-art="legend:${escapeHtml(legend.id)}" aria-label="Ver detalle de la carta de ${escapeHtml(legend.name)}">
              ${safeImageUrl(legend.imageUrl)
                ? `<img src="${escapeHtml(safeImageUrl(legend.imageUrl))}" alt="Carta de ${escapeHtml(legend.name)}" />`
                : '<span class="matchup-card-missing">IMAGEN NO DISPONIBLE</span>'}
              <span class="art-zoom" aria-hidden="true">↗</span>
            </button>
            ${renderLegendCardDetails(legend, legendCardFor(legend))}
          </div>
        </div>
      </section>

      <section class="cards-section">
        <div class="section-heading">
          <div><p class="eyebrow"><span>02</span> / CARTAS POSIBLES</p><h2>¿Qué puede tener?</h2></div>
          <button type="button" class="sort-button ${sortBySeen ? 'is-active' : ''}" id="sort-button"><span class="sort-icon">↕</span> ${sortBySeen ? 'MÁS VISTAS' : 'ORDENAR: COSTE'}</button>
        </div>
        ${selectedMechanic === 'Reaction' ? `<div class="cost-filters" aria-label="Filtrar por coste">
          <label class="range-filter" for="energy-filter">
            <span>ENERGÍA <small>HASTA</small> <output id="energy-filter-value">${effectiveEnergyLimit}</output></span>
            <input id="energy-filter" type="range" min="0" max="${maxEnergy}" value="${effectiveEnergyLimit}" />
          </label>
          <label class="range-filter" for="power-filter">
            <span>PODER <small>HASTA</small> <output id="power-filter-value">${effectivePowerLimit}</output></span>
            <input id="power-filter" type="range" min="0" max="${maxPower}" value="${effectivePowerLimit}" />
          </label>
        </div>` : ''}
        <div class="filters" role="group" aria-label="Filtrar por tipo de carta">
          <button type="button" class="filter-button ${selectedMechanic === 'Hidden' ? 'is-active' : ''}" data-filter="Hidden">Hidden <span>${possibleCards.filter((card) => card.mechanics.includes('Hidden')).length}</span></button>
          <button type="button" class="filter-button ${selectedMechanic === 'Reaction' ? 'is-active' : ''}" data-filter="Reaction">Reactions <span>${selectedMechanic === 'Reaction' ? costFilteredCards.length : mechanicCards.filter((card) => card.mechanics.includes('Reaction')).length}</span></button>
        </div>
        <div class="card-grid">
          ${filteredCards.length ? filteredCards.map((card) => renderCard(card, legend)).join('') : '<div class="no-cards">No hay cartas de este tipo para esta leyenda.</div>'}
        </div>
        <p class="data-note"><span>i</span> Datos de cartas desde la <a href="https://github.com/KalimbaPro/riftbound-api" target="_blank" rel="noreferrer">API comunitaria de Riftbound</a>, con cartas de Radiance de la galería oficial. Los contadores se guardan en este navegador.</p>
      </section>
    </main>
    <footer><span>HIDDEN <i>&</i> REACTION</span><span>DATOS E IMÁGENES: RIFTCODEX</span></footer>
    <dialog class="card-modal" id="card-modal" aria-label="Detalle de carta">
      <button class="modal-close" id="modal-close" type="button" aria-label="Cerrar">×</button>
      <div id="card-modal-content"></div>
    </dialog>
  `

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

  app.querySelector<HTMLInputElement>('#energy-filter')?.addEventListener('change', (event) => {
    maxEnergyFilter = Number((event.currentTarget as HTMLInputElement).value)
    render()
  })

  app.querySelector<HTMLInputElement>('#power-filter')?.addEventListener('change', (event) => {
    maxPowerFilter = Number((event.currentTarget as HTMLInputElement).value)
    render()
  })

  app.querySelectorAll<HTMLButtonElement>('[data-filter]').forEach((button) => {
    button.addEventListener('click', () => {
      selectedMechanic = button.dataset.filter as CardMechanic
      render()
    })
  })

  app.querySelectorAll<HTMLButtonElement>('[data-action]').forEach((button) => {
    button.addEventListener('click', () => {
      const card = cards.find((item) => item.id === button.dataset.card)
      if (!card) return

      const key = countKey(legend, card)
      const next = (counts[key] ?? 0) + (button.dataset.action === 'increase' ? 1 : -1)
      counts[key] = Math.max(0, next)
      saveCounts()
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
          <img class="modal-card-image" src="${escapeHtml(imageUrl)}" alt="${escapeHtml(name)}" />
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
}

function renderLoadError(error: unknown) {
  const message = error instanceof Error ? error.message : 'Error desconocido'
  app.innerHTML = `
    <main class="error-state">
      <p class="eyebrow"><span>RIFTBOUND</span> / MATCHUP TRACKER</p>
      <h1>No se pudieron cargar las cartas.</h1>
      <p>${escapeHtml(message)} Comprueba tu conexión e inténtalo de nuevo.</p>
      <button type="button" class="sort-button" id="retry-button">REINTENTAR</button>
    </main>
  `
  app.querySelector<HTMLButtonElement>('#retry-button')?.addEventListener('click', loadData)
}

async function loadData() {
  app.innerHTML = '<main class="loading-state"><p class="eyebrow"><span>RIFTBOUND</span> / MATCHUP TRACKER</p><h1>Cargando cartas e imágenes...</h1><p>Conectando con RiftCodex</p></main>'

  try {
    const data = await loadRiftboundData()
    cards = data.cards
    legends = data.legends
    selectedLegendId = legends[0]?.id ?? ''
    render()
  } catch (error) {
    console.error('No se pudieron cargar los datos de RiftCodex.', error)
    renderLoadError(error)
  }
}

void loadData()
