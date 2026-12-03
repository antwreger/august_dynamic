import { createPublicCatalogue, groupPublicBottles } from '../../src/utils/publicCatalogue.js'
import { validatePublicNews } from '../../src/utils/publicNews.js'
import { validatePublicTastings } from '../../src/utils/publicTastings.js'
import { normalizeEditorialImage } from './media.mjs'
import { validateSiteDocument } from '../../src/utils/siteContent.js'

const origin = 'https://api.augustbistro.se'
const tenant = 'a3d_dev'
const timeoutMs = 2500
const freshMs = 60_000
const retryMs = 10_000
const staleMs = 10 * 60_000

export const isExperiment = import.meta.env && import.meta.env.DYNAMIC_EXPERIMENT === true

function contentValue(payload, key) {
  if (payload?.key !== key || !Object.hasOwn(payload, 'value')) {
    throw new Error('Oväntat format i API-svaret.')
  }
  return typeof payload.value === 'string' ? JSON.parse(payload.value) : payload.value
}

function productionHours(payload) {
  const value = contentValue(payload, 'hours')
  if (Array.isArray(value) || Array.isArray(value?.lines)) {
    const [line1, line2, line3, ...extraLines] = Array.isArray(value) ? value : value.lines
    return validateSiteDocument('hours', { line1, line2, line3, extraLines })
  }
  return validateSiteDocument('hours', value)
}

function productionCatalogue(rows) {
  const { items } = createPublicCatalogue(rows, { allowEmpty: true })
  return groupPublicBottles(items)
}

function productionEditorial(payload, key, validate) {
  const value = contentValue(payload, key)
  return validate({ schemaVersion: 1, items: value }, {
    allowLinks: false,
    normalizeImage: source => normalizeEditorialImage(source, key),
  })
}

const endpoints = {
  hours: { path: 'hours', read: productionHours },
  menu: { path: 'content/menu', read: payload => validateSiteDocument('menu', { sections: contentValue(payload, 'menu') }, { allowEmpty: true }).sections },
  catalogue: { path: 'items', read: productionCatalogue },
  news: { path: 'content/news', read: payload => productionEditorial(payload, 'news', validatePublicNews) },
  tastings: { path: 'content/tastings', read: payload => productionEditorial(payload, 'tastings', validatePublicTastings) },
}

const cache = new Map()
const inFlight = new Map()

export async function readProduction(key) {
  if (!Object.hasOwn(endpoints, key)) throw new Error('Datakällan ingår inte i experimentet.')
  const previous = cache.get(key)
  if (previous?.refreshAfter > Date.now()) return visibleResult(previous)
  if (inFlight.has(key)) return inFlight.get(key)

  const { path, read } = endpoints[key]
  const request = (async () => {
    let entry
    try {
      const response = await fetch(`${origin}/api/public/${tenant}/${path}`, {
        method: 'GET',
        redirect: 'error',
        credentials: 'omit',
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(timeoutMs),
      })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      if (!response.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
        throw new Error('Svarstypen är inte JSON.')
      }
      const data = read(await response.json())
      const now = Date.now()
      entry = { data, fetchedAt: now, refreshAfter: now + freshMs, failed: false }
    } catch (error) {
      console.warn(`[Publikt API] ${key}: ${error.message}`)
      entry = { ...previous, refreshAfter: Date.now() + retryMs, failed: true }
    }
    cache.set(key, entry)
    return visibleResult(entry)
  })()
  inFlight.set(key, request)
  try {
    return await request
  } finally {
    inFlight.delete(key)
  }
}

function visibleResult(entry) {
  if (!entry.failed) return { data: entry.data, status: 'fresh' }
  if (entry.fetchedAt && Date.now() - entry.fetchedAt < staleMs) {
    return { data: entry.data, status: 'stale' }
  }
  return { data: null, status: 'unavailable' }
}

export function readPageContent(key, staticData) {
  return isExperiment ? readProduction(key) : { data: staticData, status: 'static' }
}

export function setUnavailable(response) {
  response.status = 503
  response.headers.set('Retry-After', '10')
  response.headers.set('Cache-Control', 'no-store')
}

export function editorialPage(segment, itemCount, perPage) {
  if (!segment) return 1
  const page = Number(/^sida\/([1-9]\d*)$/.exec(segment)?.[1])
  return page >= 2 && page <= Math.ceil(itemCount / perPage) ? page : null
}
