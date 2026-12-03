import { sanitizeRichTextHtml } from './sanitizeHtml.js'

// Only fields rendered publicly are accepted into static news pages.
export function validatePublicNews(snapshot, { allowLinks, normalizeImage } = {}) {
  if (snapshot?.schemaVersion !== 1 || !Array.isArray(snapshot.items)) throw new Error('Ogiltig lokal nyhetsfil.')
  const ids = new Set()
  return snapshot.items.map(item => {
    if (!item || !/^[a-zA-Z0-9_-]+$/.test(String(item.id ?? '')) || ids.has(String(item.id)) || typeof item.title !== 'string' || !item.title.trim()) throw new Error('Nyheterna måste ha unika URL-säkra ID:n och titlar.')
    ids.add(String(item.id))
    for (const field of ['date', 'excerpt', 'content', 'thumbnail']) if (item[field] != null && typeof item[field] !== 'string') throw new Error(`Ogiltigt nyhetsfält: ${field}`)
    if (!normalizeImage && item.thumbnail && !/^\/(?!\/)[^?#\\]+$/.test(item.thumbnail)) throw new Error('Nyhetsbilder måste finnas lokalt i projektets public-katalog.')
    return { id: String(item.id), title: item.title, date: item.date || '', excerpt: item.excerpt || '', content: sanitizeRichTextHtml(item.content || '', { imageAlt: item.title, allowLinks, normalizeImage }), thumbnail: normalizeImage ? normalizeImage(item.thumbnail) : item.thumbnail || '' }
  })
}
