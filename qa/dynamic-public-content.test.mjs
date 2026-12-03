import assert from 'node:assert/strict'
import { test } from 'node:test'
import { editorialPage, readProduction } from '../astro/experiment/publicContent.mjs'

test('the dynamic catalogue gets only the public path and strips inventory before serving', async t => {
  let now = 1_000_000
  t.mock.method(Date, 'now', () => now)
  let available = true
  const get = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://api.augustbistro.se/api/public/a3d_dev/items')
    assert.equal(options.method, 'GET')
    assert.equal(options.redirect, 'error')
    assert.equal(options.credentials, 'omit')
    assert.equal(options.headers.Authorization, undefined)
    if (!available) return new Response(null, { status: 503 })
    return Response.json([
      { id: 'public', name: 'Publik flaska', category: 'whiskey', price_text: '40', metadata: { lagerantal: 20 }, revision: 'private' },
      { id: 'hidden', name: 'Dold flaska', category: 'whiskey', price_text: '40', metadata: {}, is_active: false },
      { id: 'gin', name: 'Gin', category: 'gin', price_text: '40', metadata: {} },
    ])
  })
  const results = await Promise.all([readProduction('catalogue'), readProduction('catalogue')])
  assert.equal(get.mock.callCount(), 1)
  assert.deepEqual(results[0], results[1])
  const [bottle] = results[0].data.whiskey
  assert.equal(results[0].status, 'fresh')
  assert.deepEqual(results[0].data.whiskey.map(({ id }) => id), ['public'])
  assert.equal(Object.hasOwn(bottle, 'lagerantal'), false)
  assert.equal(Object.hasOwn(bottle, 'revision'), false)
  await assert.rejects(readProduction('bookings'), /ingår inte/)
  assert.equal(get.mock.callCount(), 1)

  available = false
  now += 60_001
  assert.equal((await readProduction('catalogue')).status, 'stale')
  assert.equal((await readProduction('catalogue')).status, 'stale')
  assert.equal(get.mock.callCount(), 2)
  now += 600_000
  assert.deepEqual(await readProduction('catalogue'), { data: null, status: 'unavailable' })
  available = true
  now += 10_001
  assert.equal((await readProduction('catalogue')).status, 'fresh')
})

test('an empty editorial list is valid and an API error is distinct from an empty list', async t => {
  t.mock.method(globalThis, 'fetch', async url => url.endsWith('/news')
    ? Response.json({ key: 'news', value: [] })
    : new Response(null, { status: 503 }))
  assert.deepEqual(await readProduction('news'), { data: [], status: 'fresh' })
  assert.deepEqual(await readProduction('tastings'), { data: null, status: 'unavailable' })
  assert.equal(editorialPage(undefined, 0, 4), 1)
  assert.equal(editorialPage('sida/2', 4, 4), null)
  assert.equal(editorialPage('sida/2', 5, 4), 2)
  assert.equal(editorialPage('sida/01', 5, 4), null)
})
