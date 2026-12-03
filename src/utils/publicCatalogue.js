import { groupBottles } from './bottleData.js'

// Public export only. Never copy inventory, admin revisions or tenant credentials.
const metadataKeys = ['namn', 'alder', 'ålder', 'procent', 'fat', 'rokighet', 'rökighet', 'destilleri', 'serie', 'flaska', 'region', 'land', 'stil', 'importor', 'importör', 'buteljerad', 'buteljerare', 'fritext', 'pris']
const itemKeys = ['id', 'category_id', 'category', 'category_slug', 'category_sort_order', 'name', 'description', 'price_text', 'sort_order']
const categoryOf = row => String(row.category || row.category_slug || '').trim().toLowerCase()
const supported = new Set(['whiskey', 'whisky', 'rum', 'rom', 'rums'])

export function createPublicCatalogue(rows, { source, exportedAt = new Date().toISOString(), previous, allowCountChange = false, allowCountIncrease = false, allowEmpty = false } = {}) {
  if (!Array.isArray(rows)) throw new Error('Catalogue source must be an array.')
  const ids = new Set()
  const items = []
  let excludedOtherCategories = 0
  for (const row of rows) {
    if (!row || typeof row !== 'object') throw new Error('Invalid catalogue row.')
    if (row.is_active === false) continue
    if (!supported.has(categoryOf(row))) { excludedOtherCategories++; continue }
    if (typeof row.id !== 'string' || !row.id || ids.has(row.id)) throw new Error('Missing or duplicate bottle ID.')
    ids.add(row.id)
    if (typeof row.name !== 'string' || !row.name.trim() || row.price_text === '' || row.price_text == null || !Number.isFinite(Number(row.price_text)) || Number(row.price_text) < 0) throw new Error(`Invalid name or price for bottle ${row.id}.`)
    if (!row.metadata || typeof row.metadata !== 'object' || Array.isArray(row.metadata)) throw new Error(`Invalid metadata for bottle ${row.id}.`)
    const metadata = Object.fromEntries(metadataKeys.filter(key => Object.hasOwn(row.metadata, key)).map(key => {
      const value = row.metadata[key]
      if (value != null && !['string', 'number'].includes(typeof value)) throw new Error(`Invalid public field ${key}.`)
      return [key, value]
    }))
    items.push({ ...Object.fromEntries(itemKeys.filter(key => Object.hasOwn(row, key)).map(key => [key, row[key]])), metadata })
  }
  if (!items.length && !allowEmpty) throw new Error('Refusing to export an empty catalogue.')
  const previousCount = previous?.items?.length
  const checkCount = previousCount && !allowCountChange && (!allowCountIncrease || items.length < previousCount)
  if (checkCount && Math.abs(items.length - previousCount) / previousCount > 0.2) throw new Error('Catalogue size changed by more than 20%; review it before using --allow-count-change.')
  return { source, exportedAt, counts: {
    whiskey: items.filter(row => ['whiskey', 'whisky'].includes(categoryOf(row))).length,
    rums: items.filter(row => !['whiskey', 'whisky'].includes(categoryOf(row))).length,
    excludedOtherCategories,
  }, items }
}

export function validatePublicCatalogue(snapshot, options) {
  const clean = createPublicCatalogue(snapshot.items, options)
  if (JSON.stringify(clean.items) !== JSON.stringify(snapshot.items)) throw new Error('Snapshot contains non-public fields or invalid catalogue data.')
  if (clean.counts.whiskey !== snapshot.counts?.whiskey || clean.counts.rums !== snapshot.counts?.rums) throw new Error('Snapshot counts do not match its bottles.')
  return snapshot.items
}

export function groupPublicBottles(rows) {
  const data = groupBottles(rows)
  for (const bottle of [...data.whiskey, ...data.rums]) {
    delete bottle.lagerantal
    delete bottle.revision
  }
  return data
}
