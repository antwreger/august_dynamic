import { localCmsRequest, editorItems, uploadLocalCmsImage, cmsObjectSaving, saveCmsChange } from './localCmsData'
const LOCAL_CMS = import.meta.env.PUBLIC_CMS_STORAGE === 'local-git'
import { bottleUiToApiItem, groupBottles } from './bottleData'
const API_URL = import.meta.env.VITE_API_URL
const PUBLIC_TENANT_SLUG = import.meta.env.VITE_TENANT_SLUG || 'dev_tenant'
const ADMIN_CSRF_HEADER = 'X-Admin-CSRF'
let adminCsrfToken = ''
let adminTenantSlug = ''
import { sanitizeNewsItems, sanitizeTastingItems } from './sanitizeHtml'
import {
  ensurePaginationPreview,
  previewNews,
  previewTastings,
} from '../mockData/previewPagination'

const PAGINATION_PREVIEW_ENABLED =
  import.meta.env.DEV && import.meta.env.VITE_PREVIEW_PAGINATION === 'true'

function getApiBaseUrl() {
  if (!API_URL) {
    throw new Error('Missing VITE_API_URL')
  }

  let parsedUrl

  try {
    parsedUrl = new URL(API_URL)
  } catch {
    throw new Error('Invalid VITE_API_URL')
  }

  const normalizedPathname = parsedUrl.pathname.replace(/\/$/, '')
  return `${parsedUrl.origin}${normalizedPathname}`
}

function isAllowedInsecureLocalOrigin(url) {
  return (
    import.meta.env.DEV &&
    ['localhost', '127.0.0.1', '::1'].includes(url.hostname)
  )
}

function assertSecureRequestOrigin(url) {
  let parsedUrl

  try {
    parsedUrl = new URL(url)
  } catch {
    throw new Error('Invalid API request URL')
  }

  if (
    parsedUrl.protocol !== 'https:' &&
    !isAllowedInsecureLocalOrigin(parsedUrl)
  ) {
    throw new Error('Admin-authenticated requests require an HTTPS VITE_API_URL')
  }
}

function getAdminTenantSlug() {
  return adminTenantSlug || PUBLIC_TENANT_SLUG
}

function buildTenantApiUrl(path, options = {}) {
  const tenantSlug = options.adminTenant
    ? getAdminTenantSlug()
    : PUBLIC_TENANT_SLUG

  return `${getApiBaseUrl()}/api/public/${encodeURIComponent(tenantSlug)}/${path}`
}

function buildPublicApiUrl(path) {
  return buildTenantApiUrl(path)
}

function buildAdminTenantApiUrl(path) {
  return buildTenantApiUrl(path, { adminTenant: true })
}

function buildAdminApiUrl(path) {
  const adminUrl = `${getApiBaseUrl()}/api/admin/${path}`
  assertSecureRequestOrigin(adminUrl)
  return adminUrl
}

function setAdminSession(payload) {
  adminCsrfToken = typeof payload?.csrfToken === 'string' ? payload.csrfToken : ''
  adminTenantSlug =
    typeof payload?.tenant?.slug === 'string' ? payload.tenant.slug.trim() : ''
}

function clearAdminSession() {
  adminCsrfToken = ''
  adminTenantSlug = ''
}

function isAdminRequestUrl(url) {
  try {
    return new URL(url).pathname.includes('/api/admin/')
  } catch {
    return false
  }
}

function shouldIncludeCredentials(url, options = {}) {
  return Boolean(
    options.adminAuth || options.adminSession || isAdminRequestUrl(url)
  )
}

function buildRequestHeaders(headers = {}, options = {}) {
  const requestHeaders = { ...headers }

  if (options.adminAuth && adminCsrfToken) {
    requestHeaders[ADMIN_CSRF_HEADER] = adminCsrfToken
  }

  return requestHeaders
}

function handleUnauthorizedResponse(res) {
  if (res.status === 401) {
    clearAdminSession()
  }
}

// --- fetch helper ---
async function getJson(url, options = {}) {
  const includeCredentials = shouldIncludeCredentials(url, options)

  if (includeCredentials) {
    assertSecureRequestOrigin(url)
  }

  const requestOptions = {
    headers: buildRequestHeaders({}, options),
    credentials: includeCredentials ? 'include' : 'same-origin',
  }

  if (options.noCache === true) {
    requestOptions.cache = 'no-store'
  }

  const res = await fetch(url, requestOptions)

  if (!res.ok) {
    handleUnauthorizedResponse(res)
    let message = `API error ${res.status}`

    try {
      const errorBody = await res.json()
      if (typeof errorBody?.error === 'string' && errorBody.error.trim()) {
        message = errorBody.error
      }
    } catch {
      // Keep the fallback status-based message.
    }

    const err = new Error(message)
    err.status = res.status
    throw err
  }
  return res.json()
}

async function fetchJson(url, options = {}) {
  return getJson(url, options)
}

async function putJson(url, payload, options = {}) {
  const includeCredentials = shouldIncludeCredentials(url, options)

  if (includeCredentials) {
    assertSecureRequestOrigin(url)
  }

  const res = await fetch(url, {
    method: 'PUT',
    headers: buildRequestHeaders(
      {
        'Content-Type': 'application/json',
      },
      options
    ),
    body: JSON.stringify(payload),
    credentials: includeCredentials ? 'include' : 'same-origin',
  })
  if (!res.ok) {
    handleUnauthorizedResponse(res)
    let message = `API error ${res.status}`

    try {
      const errorBody = await res.json()
      if (typeof errorBody?.error === 'string' && errorBody.error.trim()) {
        message = errorBody.error
      }
    } catch {
      // Keep the fallback status-based message.
    }

    const err = new Error(message)
    err.status = res.status
    throw err
  }
  return res.json()
}

async function postJson(url, payload, options = {}) {
  const includeCredentials = shouldIncludeCredentials(url, options)

  if (includeCredentials) {
    assertSecureRequestOrigin(url)
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: buildRequestHeaders(
      {
        'Content-Type': 'application/json',
      },
      options
    ),
    body: JSON.stringify(payload),
    credentials: includeCredentials ? 'include' : 'same-origin',
  })
  if (!res.ok) {
    handleUnauthorizedResponse(res)
    let message = `API error ${res.status}`

    try {
      const errorBody = await res.json()
      if (typeof errorBody?.error === 'string' && errorBody.error.trim()) {
        message = errorBody.error
      }
    } catch {
      // Keep the fallback status-based message.
    }

    const err = new Error(message)
    err.status = res.status
    throw err
  }
  return res.json()
}

async function postBinary(url, blob, options = {}) {
  const includeCredentials = shouldIncludeCredentials(url, options)

  if (includeCredentials) {
    assertSecureRequestOrigin(url)
  }

  const contentType =
    typeof blob?.type === 'string' && blob.type.trim()
      ? blob.type
      : 'application/octet-stream'
  const res = await fetch(url, {
    method: 'POST',
    headers: buildRequestHeaders(
      {
        'Content-Type': contentType,
      },
      options
    ),
    body: blob,
    credentials: includeCredentials ? 'include' : 'same-origin',
  })

  if (!res.ok) {
    handleUnauthorizedResponse(res)
    let message = `API error ${res.status}`

    try {
      const errorBody = await res.json()
      if (typeof errorBody?.error === 'string' && errorBody.error.trim()) {
        message = errorBody.error
      }
    } catch {
      // Keep the fallback status-based message.
    }

    const err = new Error(message)
    err.status = res.status
    throw err
  }

  return res.json()
}

async function deleteJson(url, options = {}) {
  const includeCredentials = shouldIncludeCredentials(url, options)

  if (includeCredentials) {
    assertSecureRequestOrigin(url)
  }

  const res = await fetch(url, {
    method: 'DELETE',
    headers: buildRequestHeaders({}, options),
    credentials: includeCredentials ? 'include' : 'same-origin',
  })
  if (!res.ok) {
    handleUnauthorizedResponse(res)
    const err = new Error(`API error ${res.status}`)
    err.status = res.status
    throw err
  }
  return res.json()
}

function createEmptyHours() {
  return {
    line1: '',
    line2: '',
    line3: '',
    extraLines: [],
    lines: [],
  }
}

function tryParseJsonString(value) {
  if (typeof value !== 'string') {
    return undefined
  }

  try {
    return JSON.parse(value)
  } catch {
    return undefined
  }
}

function normalizeHoursData(value) {
  const parsedJson = tryParseJsonString(value)
  if (parsedJson !== undefined) {
    return normalizeHoursData(parsedJson)
  }

  let lines = []

  if (Array.isArray(value)) {
    lines = value
  } else if (typeof value === 'string') {
    lines = [value]
  } else if (value && typeof value === 'object') {
    const hasExplicitLineFields =
      Object.prototype.hasOwnProperty.call(value, 'line1') ||
      Object.prototype.hasOwnProperty.call(value, 'line2') ||
      Object.prototype.hasOwnProperty.call(value, 'line3')

    if (hasExplicitLineFields) {
      lines = [
        value.line1,
        value.line2,
        value.line3,
        ...(Array.isArray(value.extraLines) ? value.extraLines : []),
      ]
    } else if (Array.isArray(value.lines)) {
      lines = [...value.lines, ...(Array.isArray(value.extraLines) ? value.extraLines : [])]
    }
  }

  const cleaned = lines
    .map((line) => (line || '').toString().trim())
    .filter(Boolean)

  return {
    line1: cleaned[0] || '',
    line2: cleaned[1] || '',
    line3: cleaned[2] || '',
    extraLines: cleaned.slice(3),
    lines: cleaned,
  }
}

function normalizeArrayData(value) {
  if (Array.isArray(value)) return value

  const parsedJson = tryParseJsonString(value)
  if (parsedJson !== undefined) {
    return Array.isArray(parsedJson) ? parsedJson : []
  }

  return []
}

async function fetchContentFromApi(key, options = {}) {
  return fetchJson(
    buildTenantApiUrl(`content/${encodeURIComponent(key)}`, {
      adminTenant: options.admin === true,
    }),
    { noCache: options.admin === true }
  )
}

async function loadArrayContent(contentKey, options = {}) {
  try {
    const payload = await fetchContentFromApi(contentKey, options)
    return normalizeArrayData(payload?.value)
  } catch (err) {
    if (err?.status === 404) {
      return []
    }
    throw err
  }
}

async function persistContentToApi(contentKey, value) {
  await putJson(
    buildAdminTenantApiUrl(`content/${encodeURIComponent(contentKey)}`),
    {
      value,
    },
    { adminAuth: true }
  )
}

// --- Exports ---

export function getNews() {
  return []
}
export async function loadNews(options = {}) {
  if (LOCAL_CMS && options.admin) return editorItems(await localCmsRequest('/content/news'))
  const items = await loadArrayContent('news', options)
  const publicItems =
    PAGINATION_PREVIEW_ENABLED && options.admin !== true
      ? ensurePaginationPreview(items, previewNews)
      : items

  return sanitizeNewsItems(publicItems)
}
export async function saveNews(data, options = {}) {
  if (cmsObjectSaving) return editorItems(await saveCmsChange(options.change))
  if (LOCAL_CMS) return editorItems(await localCmsRequest('/content/news', { method: 'PUT', body: { value: { items: data }, revision: options.revision } }))
  const sanitizedData = sanitizeNewsItems(data)
  await persistContentToApi('news', sanitizedData)
  return sanitizedData
}

export async function submitBookingRequest(data) {
  return postJson(buildPublicApiUrl('bookings'), data)
}

export async function uploadCmsImage(blob, scope) {
  if (LOCAL_CMS) return uploadLocalCmsImage(blob)
  if (!(blob instanceof Blob)) {
    throw new Error('CMS image upload requires an optimized image blob')
  }

  const payload = await postBinary(
    buildAdminTenantApiUrl(`images/${encodeURIComponent(scope)}`),
    blob,
    { adminAuth: true }
  )

  if (!payload?.url) {
    throw new Error('CMS image upload response did not include a URL')
  }

  return payload.url
}

export async function loginAdmin(username, password) {
  const payload = await postJson(
    buildAdminApiUrl('login'),
    {
      username,
      password,
    },
    { adminSession: true }
  )

  if (!payload?.csrfToken) {
    throw new Error('Admin login response did not include a CSRF token')
  }

  setAdminSession(payload)
  return payload
}

export async function getAdminSession() {
  const payload = await getJson(buildAdminApiUrl('session'), {
    adminSession: true,
  })

  if (!payload?.csrfToken) {
    throw new Error('Admin session response did not include a CSRF token')
  }

  setAdminSession(payload)
  return payload
}

export async function logoutAdmin() {
  try {
    await postJson(buildAdminApiUrl('logout'), {}, { adminSession: true })
  } catch {
    // Local session state is cleared even if the API session was already gone.
  } finally {
    clearAdminSession()
  }
}

export async function requestAdminPasswordReset(email) {
  return postJson(
    buildAdminApiUrl('password-reset/request'),
    { email },
    { adminSession: true }
  )
}

export async function confirmAdminPasswordReset(token, password) {
  return postJson(
    buildAdminApiUrl('password-reset/confirm'),
    { token, password },
    { adminSession: true }
  )
}

export async function getAdminProfile() {
  return getJson(buildAdminApiUrl('profile'), { adminAuth: true })
}

export async function updateAdminProfile(username, adminEmail) {
  const payload = await putJson(
    buildAdminApiUrl('profile'),
    { username, adminEmail },
    { adminAuth: true }
  )

  if (payload?.csrfToken) {
    setAdminSession(payload)
  }

  return payload
}

export async function updateAdminPassword(currentPassword, newPassword) {
  const payload = await putJson(
    buildAdminApiUrl('profile/password'),
    {
      currentPassword,
      newPassword,
    },
    { adminAuth: true }
  )

  if (payload?.csrfToken) {
    setAdminSession(payload)
  }

  return payload
}

export async function getTenantAdmins() {
  const payload = await getJson(buildAdminApiUrl('tenants'), {
    adminAuth: true,
  })

  return Array.isArray(payload?.tenants) ? payload.tenants : []
}

export async function getTenantAdmin(tenantId) {
  const payload = await getJson(
    buildAdminApiUrl(`tenants/${encodeURIComponent(tenantId)}/admin`),
    { adminAuth: true }
  )

  return payload?.tenant || null
}

export async function createTenant(slug, name) {
  return postJson(
    buildAdminApiUrl('tenants'),
    { slug, name },
    { adminAuth: true }
  )
}

export async function updateTenant(tenantId, name, active) {
  return putJson(
    buildAdminApiUrl(`tenants/${encodeURIComponent(tenantId)}`),
    { name, active },
    { adminAuth: true }
  )
}

export async function saveTenantAdmin(tenantId, username, adminEmail) {
  return putJson(
    buildAdminApiUrl(`tenants/${encodeURIComponent(tenantId)}/admin`),
    { username, adminEmail },
    { adminAuth: true }
  )
}

export async function sendTenantAdminPasswordReset(tenantId) {
  return postJson(
    buildAdminApiUrl(
      `tenants/${encodeURIComponent(tenantId)}/admin/reset-password`
    ),
    {},
    { adminAuth: true }
  )
}


async function persistBottlesToApi(data) {
  const whiskeyItems = (data?.whiskey || []).map((item, index) =>
    bottleUiToApiItem(item, 'whiskey', (index + 1) * 10)
  )
  const rumItems = (data?.rums || []).map((item, index) =>
    bottleUiToApiItem(item, 'rum', (index + 1) * 10)
  )

  await putJson(
    buildAdminTenantApiUrl('items/replace'),
    {
      items: [...whiskeyItems, ...rumItems],
    },
    { adminAuth: true }
  )
}

async function persistHoursToApi(data) {
  const normalized = normalizeHoursData(data)
  const value = {
    line1: normalized.line1,
    line2: normalized.line2,
    line3: normalized.line3,
    extraLines: normalized.extraLines,
    lines: normalized.lines,
  }

  await putJson(
    buildAdminTenantApiUrl('content/hours'),
    { value },
    { adminAuth: true }
  )
}

async function fetchTenantItemsRaw(options = {}) {
  const params = new URLSearchParams()

  if (typeof options.category === 'string' && options.category.trim()) {
    params.set('category', options.category.trim())
  }

  if (options.activeOnly === false) {
    params.set('activeOnly', 'false')
  }

  const suffix = params.toString()
  const itemPath = options.admin ? 'admin/items' : 'items'
  const endpoint = suffix ? `${itemPath}?${suffix}` : itemPath
  return fetchJson(
    buildTenantApiUrl(endpoint, {
      adminTenant: options.admin === true,
    }),
    {
      noCache: options.admin === true,
      adminAuth: options.admin === true,
    }
  )
}

export async function getTenantItems(options = {}) {
  try {
    const rows = await fetchTenantItemsRaw(options)
    return Array.isArray(rows) ? rows : []
  } catch (err) {
    console.warn('Failed to load tenant items', err)
    return []
  }
}

export async function deleteTenantItem(itemId, revision) {
  if (LOCAL_CMS) return localCmsRequest(`/items/${encodeURIComponent(itemId)}`, { method: 'DELETE', revision })
  return deleteJson(
    buildAdminTenantApiUrl(`items/${encodeURIComponent(itemId)}`),
    {
      adminAuth: true,
    }
  )
}

export async function getTenantCategories() {
  try {
    const rows = await fetchJson(buildPublicApiUrl('categories'))
    return Array.isArray(rows) ? rows : []
  } catch (err) {
    console.warn('Failed to load tenant categories', err)
    return []
  }
}

export async function getTenantContent(key) {
  try {
    const payload = await fetchJson(
      buildPublicApiUrl(`content/${encodeURIComponent(key)}`)
    )
    return payload?.value ?? null
  } catch (err) {
    if (err?.status === 404) {
      return null
    }
    console.warn(`Failed to load tenant content (${key})`, err)
    return null
  }
}

export async function getPublicHours() {
  try {
    const payload = await fetchJson(buildPublicApiUrl('hours'))
    const normalized = normalizeHoursData(payload?.value)
    return normalized
  } catch (err) {
    if (err?.status === 404) {
      return createEmptyHours()
    }
    throw err
  }
}

export async function getAdminHours() {
  if (LOCAL_CMS) { const result = await localCmsRequest('/content/hours'); return { ...result.value, revision: result.revision } }
  try {
    const payload = await fetchJson(buildAdminTenantApiUrl('hours'), {
      noCache: true,
    })
    const normalized = normalizeHoursData(payload?.value)
    return normalized
  } catch (err) {
    if (err?.status === 404) {
      return createEmptyHours()
    }
    throw err
  }
}

export async function getBottles(options = {}) {
  if (LOCAL_CMS && options.admin === true) return groupBottles(await localCmsRequest('/items'))
  const rows = await fetchTenantItemsRaw({
    activeOnly: options.activeOnly ?? true,
    admin: options.admin === true,
  })
  return groupBottles(rows)
}

export async function saveBottle(item, category) {
  if (LOCAL_CMS) {
    const result = await localCmsRequest(`/items/${encodeURIComponent(item.id)}`, { method: 'PUT', body: { item: bottleUiToApiItem(item, category), revision: item.revision ?? null } })
    if (!result.revision || result.id !== item.id) throw new Error('Sparningen kunde inte bekräftas. Dina ändringar finns kvar i formuläret.')
    return { ...item, revision: result.revision }
  }
  const result = await putJson(buildAdminTenantApiUrl(`items/${encodeURIComponent(item.id)}`), {
    item: bottleUiToApiItem(item, category),
    revision: item.revision ?? null,
  }, { adminAuth: true })
  return { ...item, revision: result.revision }
}

export async function saveBottles(data) {
  await persistBottlesToApi(data)
  return data
}

export function getTastings() {
  return []
}
export async function loadTastings(options = {}) {
  if (LOCAL_CMS && options.admin) return editorItems(await localCmsRequest('/content/tastings'))
  const items = await loadArrayContent('tastings', options)
  const publicItems =
    PAGINATION_PREVIEW_ENABLED && options.admin !== true
      ? ensurePaginationPreview(items, previewTastings)
      : items

  return sanitizeTastingItems(publicItems)
}
export async function saveTastings(data, options = {}) {
  if (cmsObjectSaving) return editorItems(await saveCmsChange(options.change))
  if (LOCAL_CMS) return editorItems(await localCmsRequest('/content/tastings', { method: 'PUT', body: { value: { items: data }, revision: options.revision } }))
  const sanitizedData = sanitizeTastingItems(data)
  await persistContentToApi('tastings', sanitizedData)
  return sanitizedData
}

export function getMenu() {
  return []
}
export async function loadMenu(options = {}) {
  if (LOCAL_CMS && options.admin) { const result = await localCmsRequest('/content/menu'); return Object.assign(result.value.sections, { revision: result.revision }) }
  const sections = await loadArrayContent('menu', options)
  if (!sections.every(section => section && typeof section.title === 'string' &&
    Array.isArray(section.items) && section.items.every(item => item &&
      typeof item.name === 'string' && (item.addons == null || Array.isArray(item.addons))))) {
    throw new Error('Matmenyn innehåller ogiltiga uppgifter.')
  }
  return sections
}
export async function saveMenu(data, options = {}) {
  if (cmsObjectSaving) {
    const result = await saveCmsChange(options.change)
    return Object.assign(result.value.sections, { revision: result.revision })
  }
  if (LOCAL_CMS) { const result = await localCmsRequest('/content/menu', { method: 'PUT', body: { value: { sections: data }, revision: options.revision } }); return Object.assign(result.value.sections, { revision: result.revision }) }
  await persistContentToApi('menu', data)
  return data
}

export function getHours() {
  return createEmptyHours()
}
export async function saveHours(data) {
  if (LOCAL_CMS) { const result = await localCmsRequest('/content/hours', { method: 'PUT', body: { value: data, revision: data.revision } }); return { ...result.value, revision: result.revision } }
  await persistHoursToApi(data)
  return data
}
