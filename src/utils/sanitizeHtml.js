import DOMPurify from 'isomorphic-dompurify'

const RICH_TEXT_ALLOWED_TAGS = [
  'a',
  'blockquote',
  'br',
  'em',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'img',
  'li',
  'ol',
  'p',
  's',
  'span',
  'strong',
  'u',
  'ul',
]

const RICH_TEXT_ALLOWED_ATTR = [
  'alt',
  'height',
  'href',
  'rel',
  'src',
  'target',
  'title',
  'width',
]

const RICH_TEXT_URI_PATTERN =
  /^(?:\/(?:images\/|_cms\/media\/)|(?:https?|mailto|tel|sms):|data:image\/(?:avif|gif|jpeg|jpg|png|webp);base64,)/i

const NON_BREAKING_SPACE_PATTERN = /(?:&nbsp;|&#160;|&#xA0;|\u00a0)/gi
const RICH_TEXT_ELEMENT_PATTERN =
  /<\/?(?:a|blockquote|br|em|h[1-6]|img|li|ol|p|s|span|strong|u|ul)(?:\s|>|\/)/i

function escapeHtml(value) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function sanitizeRichTextHtml(html, { imageAlt, allowLinks = true, normalizeImage } = {}) {
  if (typeof html !== 'string' || !html.trim()) {
    return ''
  }

  const fragment = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: RICH_TEXT_ALLOWED_TAGS,
    ALLOWED_ATTR: [...RICH_TEXT_ALLOWED_ATTR, 'data-list'],
    RETURN_DOM_FRAGMENT: true,
    ADD_URI_SAFE_ATTR: ['data-list'],
    ALLOW_DATA_ATTR: false,
    ALLOWED_URI_REGEXP: RICH_TEXT_URI_PATTERN,
    FORBID_TAGS: ['script', 'style'],
  })
  if (!allowLinks) {
    for (const link of fragment.querySelectorAll('a')) link.replaceWith(...link.childNodes)
  }
  for (const image of fragment.querySelectorAll('img')) {
    if (normalizeImage) {
      const source = normalizeImage(image.getAttribute('src'))
      if (!source) {
        image.replaceWith(image.getAttribute('alt') || '')
        continue
      }
      image.setAttribute('src', source)
    }
    if (imageAlt && !image.getAttribute('alt')?.trim()) image.setAttribute('alt', imageAlt)
  }
  for (const list of [...fragment.querySelectorAll('ol')]) {
    if (!list.querySelector('li[data-list]')) continue
    const replacement = list.ownerDocument.createDocumentFragment()
    let group = null
    for (const item of [...list.children]) {
      const tag = item.getAttribute('data-list') === 'bullet' ? 'UL' : 'OL'
      if (!group || group.tagName !== tag) {
        group = list.ownerDocument.createElement(tag)
        replacement.appendChild(group)
      }
      item.removeAttribute('data-list')
      group.appendChild(item)
    }
    list.replaceWith(replacement)
  }
  for (const item of fragment.querySelectorAll('[data-list]')) item.removeAttribute('data-list')
  const container = fragment.ownerDocument.createElement('div')
  container.appendChild(fragment)
  return container.innerHTML.replace(NON_BREAKING_SPACE_PATTERN, ' ')

}

export function sanitizeNewsItem(item) {
  if (!item || typeof item !== 'object') {
    return item
  }

  return {
    ...item,
    content: sanitizeRichTextHtml(item.content),
  }
}

export function sanitizeNewsItems(items) {
  return Array.isArray(items) ? items.map(sanitizeNewsItem) : []
}

export function normalizeRichTextHtml(value) {
  if (typeof value !== 'string' || !value.trim()) {
    return ''
  }

  if (RICH_TEXT_ELEMENT_PATTERN.test(value)) {
    return sanitizeRichTextHtml(value)
  }

  return value
    .split(/\r?\n/)
    .map((line) => `<p>${line ? escapeHtml(line) : '<br>'}</p>`)
    .join('')
}

export function sanitizeTastingItem(item) {
  if (!item || typeof item !== 'object') {
    return item
  }

  return {
    ...item,
    details: normalizeRichTextHtml(item.details),
  }
}

export function sanitizeTastingItems(items) {
  return Array.isArray(items) ? items.map(sanitizeTastingItem) : []
}
