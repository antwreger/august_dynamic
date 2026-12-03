import { validatePublicNews } from './publicNews.js'
import { normalizeRichTextHtml } from './sanitizeHtml.js'

export function validatePublicTastings(snapshot, options) {
  if (snapshot?.schemaVersion !== 1 || !Array.isArray(snapshot.items)) throw new Error('Ogiltig lokal provningsfil.')
  // Reuse public ID, image, rich-text and field-whitelist validation.
  const common = validatePublicNews({ ...snapshot, items: snapshot.items.map(item => ({ ...item, content: normalizeRichTextHtml(item?.details) })) }, options)
  return common.map(({ content, ...item }, index) => {
    const source = snapshot.items[index]
    const date = new Date(item.date + 'T00:00:00Z')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(item.date) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== item.date) throw new Error('Provningens datum måste vara ett giltigt YYYY-MM-DD-datum.')
    const time = source.time ?? ''
    if (typeof time !== 'string' || (time && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time))) throw new Error('Provningens tid måste anges som HH:mm.')
    if (source.details != null && typeof source.details !== 'string') throw new Error('Ogiltig provningsbeskrivning.')
    for (const field of ['price', 'spots']) {
      const value = source[field]
      if (value != null && value !== '' && (!['number', 'string'].includes(typeof value) || !String(value).trim() || !Number.isFinite(Number(value)) || Number(value) < 0 || (field === 'spots' && !Number.isInteger(Number(value))))) throw new Error('Ogiltigt pris eller platsantal för provningen.')
    }
    return { ...item, details: content, time, price: source.price ?? '', spots: source.spots ?? '' }
  })
}

export const tastingBookingPrefill = item => ({ booking_type: 'dryckesprovning', date: item.date, time: item.time || '', tastingTitle: item.title })
