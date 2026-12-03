import catalogue from '../../astro/data/catalogue.json' with { type: 'json' }
import menu from '../../astro/data/menu.json' with { type: 'json' }
import home from '../../astro/data/home.json' with { type: 'json' }
import contact from '../../astro/data/contact.json' with { type: 'json' }
import news from '../../astro/data/news.json' with { type: 'json' }
import tastings from '../../astro/data/tastings.json' with { type: 'json' }
import { validateSiteDocument } from './siteContent.js'
import { validatePublicNews } from './publicNews.js'
import { validatePublicTastings } from './publicTastings.js'

const storageKey = 'august-dashboard-preview-v1'
const sessionKey = storageKey + '-session'
const initialVersion = 'initial'
const date = catalogue.exportedAt
const imageType = /^image\/(?:png|jpeg|webp)$/
const bottleId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i
const orderKey = 'content/menu/order'
const sectionKey = 'content/menu/sections/'
const dishKey = 'content/menu/dishes/'

function collectionObjects(key, value) {
  if (key !== 'content/menu') {
    return Object.fromEntries(value.items.map(item => [key + '/' + item.id, item]))
  }
  return Object.fromEntries([
    [orderKey, { ids: value.sections.map(section => section.id) }],
    ...value.sections.flatMap(({ id, title, items }) => [
      [sectionKey + id, { id, title }],
      ...items.map(item => [dishKey + item.id, { ...item, sectionId: id }]),
    ]),
  ])
}

// The same seed IDs are used across navigation and previous preview versions.
const seedMenu = { sections: menu.sections.map((section, index) => ({
  ...section,
  id: section.id || `section-${index}`,
  items: section.items.map((item, position) => ({ ...item, id: item.id || `dish-${index}-${position}` })),
})) }
const collections = {
  'content/menu': collectionObjects('content/menu', seedMenu),
  'content/news': collectionObjects('content/news', news),
  'content/tastings': collectionObjects('content/tastings', tastings),
}
const initial = {
  ...Object.fromEntries(catalogue.items.map(row => ['items/' + row.id, { ...row, is_active: true }])),
  'content/hours': home.hours,
  'content/contact': contact,
  ...collections['content/menu'],
  ...collections['content/news'],
  ...collections['content/tastings'],
}

const fail = (status, message) => Object.assign(new Error(message), { status })
const conflict = () => fail(409, 'Innehållet har ändrats. Dina ändringar finns kvar. Ladda om innehållet innan du sparar igen.')
const emptyList = () => fail(409, 'En befintlig lista får inte ersättas med en tom. Det sparade innehållet har bevarats.')

function previewImage(source) {
  return typeof source === 'string' && (
    /^\/images\/[a-z0-9_-]+\.(?:png|jpe?g|webp)$/i.test(source) ||
    /^data:image\/(?:png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(source)
  ) ? source : ''
}

function validateEditorial(key, id, value) {
  const validate = key === 'content/news' ? validatePublicNews : validatePublicTastings
  const [item] = validate({ schemaVersion: 1, items: [{ ...value, id }] }, { normalizeImage: previewImage })
  if (!/^\d{4}-\d{2}-\d{2}$/.test(item.date) ||
      !Number.isFinite(Date.parse(item.date)) || new Date(item.date).toISOString().slice(0, 10) !== item.date) {
    throw fail(400, 'Ange ett giltigt datum.')
  }
  return item
}

function validateBottle(id, row, current) {
  if (!row || typeof row.name !== 'string' || !row.name.trim() ||
      !['whiskey', 'rum'].includes(row.category) || typeof row.is_active !== 'boolean' ||
      !['string', 'number'].includes(typeof row.price_text) || !String(row.price_text).trim() ||
      !Number.isFinite(Number(row.price_text)) || Number(row.price_text) < 0 ||
      !row.metadata || typeof row.metadata !== 'object' || Array.isArray(row.metadata)) {
    throw fail(400, 'Kontrollera flaskans namn, kategori och pris.')
  }

  const stock = row.metadata.lagerantal
  if (stock != null && stock !== '' && (!Number.isInteger(Number(stock)) || Number(stock) < 0)) {
    throw fail(400, 'Antal på lager måste vara ett heltal som är minst noll.')
  }

  return { ...current, ...row, id, category_slug: row.category, name: row.name.trim(),
    metadata: { ...current?.metadata, ...row.metadata } }
}

function getHistory(records, key) {
  const versions = records[key] || []
  return Object.hasOwn(initial, key)
    ? [...versions, { commit: initialVersion, date, value: initial[key] }]
    : versions
}

function bottleRows(records, deleted = false) {
  const keys = new Set([...Object.keys(initial), ...Object.keys(records)])
  return [...keys].filter(key => key.startsWith('items/')).flatMap(key => {
    const [current, previous] = getHistory(records, key)
    if (deleted) {
      return current?.value === null && previous?.value
        ? [{ ...previous.value, deletedAt: current.date, restoreCommit: previous.commit }]
        : []
    }
    return current?.value ? [{ ...current.value, revision: current.commit }] : []
  })
}

// Convert old browser-only list versions into object histories on first use.
function migrateLists(records) {
  for (const [key, seed] of Object.entries(collections)) {
    if (!Object.hasOwn(records, key)) continue
    let previous = seed
    for (const version of records[key].slice().reverse()) {
      const current = collectionObjects(key, version.value)
      for (const id of new Set([...Object.keys(previous), ...Object.keys(current)])) {
        if (JSON.stringify(previous[id]) === JSON.stringify(current[id])) continue
        records[id] = [{ ...version, value: current[id] ?? null }, ...(records[id] || [])]
      }
      previous = current
    }
    delete records[key]
  }
  return records
}

function rows(records, prefix, newestFirst = false) {
  const keys = new Set(newestFirst
    ? [...Object.keys(records).reverse().filter(key => !Object.hasOwn(initial, key)), ...Object.keys(initial)]
    : [...Object.keys(initial), ...Object.keys(records)])
  return [...keys].filter(key => key.startsWith(prefix)).flatMap(key => {
    const [current] = getHistory(records, key)
    return current?.value ? [{ ...current.value, revision: current.commit }] : []
  })
}

function menuState(records) {
  const sections = rows(records, sectionKey)
  const dishes = rows(records, dishKey)
  const [order] = getHistory(records, orderKey)
  const position = new Map(order.value.ids.map((id, index) => [id, index]))
  sections.sort((left, right) => (position.get(left.id) ?? Infinity) - (position.get(right.id) ?? Infinity))
  for (const section of sections) {
    section.items = dishes.filter(dish => dish.sectionId === section.id)
    section.contentsRevision = JSON.stringify(section.items.map(({ id, revision }) => [id, revision]))
  }
  return {
    value: { sections },
    revision: JSON.stringify([order.commit, ...sections.map(section => section.id)]),
  }
}

function collectionState(records, key) {
  return key === 'content/menu'
    ? menuState(records)
    : { value: { items: rows(records, key + '/', true) } }
}

function storedRevision(record) {
  return record?.value ? record.commit : null
}

function remember(records, key, value, revision) {
  const current = getHistory(records, key)[0]
  if (revision !== storedRevision(current)) throw conflict()
  if (JSON.stringify(value) === JSON.stringify(current?.value)) return { value, revision }
  const commit = crypto.randomUUID()
  const version = { commit, date: new Date().toISOString(), value }
  records[key] = [version, ...(records[key] || [])]
  return { value, revision: commit }
}

export function createDashboardPreview({ storage, session, locks }) {
  function readRecords() {
    const text = storage.getItem(storageKey)
    if (text === null) return {}
    const data = JSON.parse(text)
    if (!data || Array.isArray(data) || typeof data !== 'object' ||
        Object.values(data).some(versions => !Array.isArray(versions) || !versions.length ||
          versions.some(version => typeof version?.commit !== 'string' || !Object.hasOwn(version, 'value')))) {
      throw fail(500, 'Det lokala innehållet kunde inte läsas. Sparning är spärrad tills innehållet kan läsas igen.')
    }
    return migrateLists(data)
  }

  async function request(path, { method = 'GET', body, revision } = {}) {
    try {
      if (path === '/session') {
        if (method === 'POST') session.setItem(sessionKey, 'open')
        if (method === 'DELETE') {
          session.removeItem(sessionKey)
          return { ok: true }
        }
        if (session.getItem(sessionKey) === 'open') return { ok: true }
        throw fail(401, 'Öppna förhandsvisningen.')
      }
      if (session.getItem(sessionKey) !== 'open') throw fail(401, 'Öppna förhandsvisningen.')
      if (path === '/items' && method === 'GET') return bottleRows(readRecords())
      if (path === '/items/deleted' && method === 'GET') return bottleRows(readRecords(), true)

      const [pathname, query] = path.split('?')
      const key = pathname.slice(1).replace(/\/(history|restore)$/, '')
      const action = pathname.slice(key.length + 1)
      if (Object.hasOwn(collections, key) && !action) {
        if (method !== 'GET') throw fail(405, 'Spara ett objekt i taget. Hela listan kan inte ersättas.')
        return structuredClone(collectionState(readRecords(), key))
      }

      const match = key.match(/^(items|content\/(?:news|tastings|menu\/(?:sections|dishes)))\/([a-z0-9_-]+)$/i)
      const [, family, id] = match || []
      const isBottle = family === 'items'
      const isSection = family === 'content/menu/sections'
      const isDish = family === 'content/menu/dishes'
      const menuRecord = isSection || isDish
      const isEditorial = family === 'content/news' || family === 'content/tastings'
      const isDocument = key === 'content/contact' || key === 'content/hours'
      if ((!family && !isDocument && key !== orderKey) || (isBottle && !bottleId.test(id))) {
        throw fail(404, 'Funktionen är inte tillgänglig i förhandsvisningen.')
      }

      if (method === 'GET') {
        const history = getHistory(readRecords(), key)
        const current = history[0]
        if (action === '/history') {
          const selected = new URLSearchParams(query).get('version')
          if (selected === null) return history.map(entry => ({ commit: entry.commit, date: entry.date, restorable: !!entry.value }))
          const entry = history.find(entry => entry.commit === selected)
          if (current?.value && entry?.value) return structuredClone({ value: entry.value, current: current.value, revision: current.commit })
        } else if (!action && current?.value) {
          return { value: structuredClone(current.value), revision: current.commit }
        }
        throw fail(404, 'Innehållet finns inte.')
      }
      if (!locks) throw fail(503, 'Den här webbläsaren kan inte låsa sparningen. Öppna förhandsvisningen i en aktuell webbläsare.')

      return await locks.request(storageKey, () => {
        const records = readRecords()
        const history = getHistory(records, key)
        const current = history[0]?.value
        let result

        if (key === orderKey && !action && method === 'PATCH') {
          const menu = menuState(records)
          if (body?.revision !== menu.revision) throw conflict()
          const ids = menu.value.sections.map(section => section.id)
          const index = ids.indexOf(body.id)
          const target = index + body.direction
          if (![-1, 1].includes(body.direction) || index < 0 || target < 0 || target >= ids.length) {
            throw fail(400, 'Sektionen kan inte flyttas dit.')
          }
          const [moved] = ids.splice(index, 1)
          ids.splice(target, 0, moved)
          remember(records, orderKey, { ids }, history[0].commit)
          result = menuState(records)
        } else {
          const existingRevision = method === 'DELETE' ? revision : body?.revision
          let value
          if (!action && method === 'PUT' && key !== orderKey) {
            if (family && !current && history.length) throw conflict()
            if (isBottle) value = validateBottle(id, body?.item, current)
            else if (isEditorial) value = validateEditorial(family, id, body?.item)
            else if (isSection) value = { id, title: body?.item?.title }
            else if (isDish) {
              const { sectionId, name, price, ingredients, addons } = body?.item || {}
              if (current && current.sectionId !== sectionId) throw fail(400, 'Rättens sektion stämmer inte.')
              value = { id, sectionId, name, price, ingredients, addons }
            } else value = validateSiteDocument(key.slice('content/'.length), body?.value)
          } else if (!action && method === 'DELETE' && family && current) {
            if (isSection) {
              const section = menuState(records).value.sections.find(section => section.id === id)
              if (section.contentsRevision !== body?.contentsRevision) throw conflict()
            }
            value = null
          } else if (action === '/restore' && method === 'POST' && key !== orderKey) {
            value = history.find(entry => entry.commit === body?.commit)?.value
            if (!value) throw fail(404, 'Versionen går inte att återställa.')
          } else {
            throw fail(405, 'Metoden stöds inte i förhandsvisningen.')
          }

          if (isDish && value && !getHistory(records, sectionKey + value.sectionId)[0]?.value) {
            throw conflict()
          }
          if (isBottle && current && current.is_active !== false && (!value || value.is_active === false) &&
              !bottleRows(records).some(row => row.id !== id && row.is_active !== false)) {
            throw fail(409, 'Den sista synliga flaskan får inte tas bort eller döljas.')
          }
          if (isEditorial && !value && rows(records, family + '/').length <= 1) throw emptyList()
          result = remember(records, key, value, existingRevision)
          if (menuRecord) {
            result = menuState(records)
            validateSiteDocument('menu', result.value)
          } else if (isEditorial) result = collectionState(records, family)
          else if (isBottle) result = { id, ...result }
        }

        storage.setItem(storageKey, JSON.stringify(records))
        return structuredClone(result)
      })
    } catch (error) {
      if (error.status) throw error
      const message = error.name === 'QuotaExceededError'
        ? 'Webbläsarens testlagring är full. Det sparade innehållet har bevarats.'
        : error instanceof SyntaxError
          ? 'Det lokala innehållet kunde inte läsas. Sparning är spärrad.'
          : error.message || 'Åtgärden kunde inte slutföras i förhandsvisningen.'
      throw fail(400, message)
    }
  }

  return { request }
}

export function uploadDashboardPreviewImage(blob) {
  if (!imageType.test(blob.type) || blob.size === 0 || blob.size > 1024 * 1024) {
    throw fail(400, 'Välj en PNG-, JPEG- eller WebP-bild på högst 1 MB.')
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(fail(400, 'Bilden kunde inte läsas.'))
    reader.readAsDataURL(blob)
  })
}
