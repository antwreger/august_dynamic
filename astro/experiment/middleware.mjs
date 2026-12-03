export async function onRequest({ request, url }, next) {
  if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
    return new Response('Experimentet körs lokalt.', { status: 403 })
  }

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } })
  }

  let pathname = url.pathname
  try {
    for (let count = 0; count < 3; count++) {
      const decoded = decodeURIComponent(pathname)
      if (decoded === pathname) break
      pathname = decoded
    }
  } catch {
    return new Response(null, { status: 400 })
  }

  if (/^\/(?:ab-admin-portal|_cms|api)(?:[\\/]|$)/i.test(pathname)) {
    return new Response('Administration och API-åtgärder är avstängda i experimentet.', { status: 404 })
  }

  const response = await next()
  response.headers.set('X-Robots-Tag', 'noindex, nofollow')
  return response
}
