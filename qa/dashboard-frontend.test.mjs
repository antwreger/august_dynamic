import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createDashboardPreview } from '../src/utils/dashboardPreview.js'

function storage() {
  const values = new Map()
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  }
}

async function fixture() {
  const draft = storage()
  let queue = Promise.resolve()
  const locks = { request: (_name, operation) => {
    const next = queue.then(operation)
    queue = next.catch(() => {})
    return next
  } }
  const open = async () => {
    const { request } = createDashboardPreview({ storage: draft, session: storage(), locks })
    await request('/session', { method: 'POST' })
    return request
  }
  return { draft, request: await open(), open }
}

const put = (request, path, value, revision) => request(path, { method: 'PUT', body: { value, revision } })

test('collection routes reject replacement and expose no separate publication operation', async () => {
  const { request } = await fixture()
  for (const [path, value] of [
    ['/content/menu', { sections: [] }],
    ['/content/news', { items: [] }],
    ['/content/tastings', { items: [] }],
  ]) {
    const saved = await request(path)
    await assert.rejects(put(request, path, value, saved.revision), { status: 405 })
    assert.deepEqual(await request(path), saved)
  }
  await assert.rejects(request('/items', { method: 'PUT', body: { items: [] } }), { status: 404 })
  await assert.rejects(request('/publish', { method: 'POST' }), { status: 404 })
  await assert.rejects(request('/publication'), { status: 404 })
})

const save = (request, path, item, revision = item.revision) =>
  request(path, { method: 'PUT', body: { item, revision } })

test('serializes competing tabs and keeps a different bottle and the list total intact', async () => {
  const { request, open } = await fixture()
  const secondTab = await open()
  const rows = await request('/items')
  const [first, second] = rows
  const path = '/items/' + first.id
  const save = (client, price_text) => client(path, {
    method: 'PUT',
    body: { item: { ...first, price_text }, revision: first.revision },
  })
  const results = await Promise.allSettled([save(request, '431'), save(secondTab, '432')])
  assert.equal(results.filter(result => result.status === 'fulfilled').length, 1)
  assert.equal(results.find(result => result.status === 'rejected').reason.status, 409)
  const updated = await secondTab('/items')
  assert.equal(updated.length, rows.length)
  assert.deepEqual(updated.find(row => row.id === second.id), second)
  assert.equal(updated.find(row => row.id === first.id).price_text, '431')
  const history = await secondTab(path + '/history')
  assert.equal(history.length, 2)
  const comparison = await secondTab(path + '/history?version=' + history[1].commit)
  assert.equal(comparison.value.price_text, first.price_text)
})

test('protects the last visible bottle and the last editorial object', async () => {
  const { draft, request } = await fixture()
  const rows = await request('/items')
  const [first, ...others] = rows
  const storageKey = 'august-dashboard-preview-v1'
  const historical = value => [{ commit: 'fixture', date: new Date().toISOString(), value }]
  const records = Object.fromEntries(others.map(row => ['items/' + row.id, historical(null)]))
  records['content/news'] = historical({ items: [] })
  draft.setItem(storageKey, JSON.stringify(records))

  const path = '/items/' + first.id
  await assert.rejects(request(path, { method: 'DELETE', revision: first.revision }), { status: 409 })
  await assert.rejects(save(request, path, { ...first, is_active: false }), { status: 409 })
  assert.equal((await request('/items')).length, 1)
  assert.deepEqual((await request('/content/news')).value.items, [])

  const article = { id: 'preview-article', title: 'Provnyhet', date: '2026-12-03' }
  const route = '/content/news/' + article.id
  const saved = await save(request, route, article, null)
  await assert.rejects(request(route, { method: 'DELETE', revision: saved.value.items[0].revision }), { status: 409 })
  assert.deepEqual(await request('/content/news'), saved)
})

test('different articles can save simultaneously and restore stays scoped to one article', async () => {
  const { request, open } = await fixture()
  const other = await open()
  const [first, second] = (await request('/content/news')).value.items
  const a = '/content/news/' + first.id
  const b = '/content/news/' + second.id
  await Promise.all([
    save(request, a, { ...first, title: 'Första ändringen' }),
    save(other, b, { ...second, title: 'Andra ändringen' }),
  ])
  await assert.rejects(save(other, a, { ...first, title: 'Gammal flik' }), { status: 409 })
  const history = await request(a + '/history')
  const current = await request(a)
  await request(a + '/restore', { method: 'POST', body: { commit: history[1].commit, revision: current.revision } })
  const saved = (await request('/content/news')).value.items
  assert.equal(saved.find(item => item.id === first.id).title, first.title)
  assert.equal(saved.find(item => item.id === second.id).title, 'Andra ändringen')
})

test('section, dish and order save independently and obsolete section removal preserves other edits', async () => {
  const { request, open } = await fixture()
  const other = await open()
  const menu = await request('/content/menu')
  const [first, second] = menu.value.sections
  const [dish] = first.items
  const dishPath = '/content/menu/dishes/' + dish.id
  const sectionPath = '/content/menu/sections/' + first.id
  await Promise.all([
    save(request, dishPath, { ...dish, price: '313 kr' }),
    save(other, sectionPath, { ...first, title: 'Ny sektionsrubrik' }),
  ])
  const after = await request('/content/menu')
  const saved = after.value.sections[0]
  assert.equal(saved.title, 'Ny sektionsrubrik')
  assert.equal(saved.items[0].price, '313 kr')
  assert.equal(after.revision, menu.revision)
  assert.deepEqual(after.value.sections[1], second)
  await assert.rejects(request(sectionPath, {
    method: 'DELETE', revision: saved.revision, body: { contentsRevision: first.contentsRevision },
  }), { status: 409 })
  const moved = await request('/content/menu/order', {
    method: 'PATCH', body: { id: first.id, direction: 1, revision: menu.revision },
  })
  assert.deepEqual(moved.value.sections[1], saved)
  assert.deepEqual(moved.value.sections[0], second)
  await assert.rejects(request('/content/menu/order', {
    method: 'PATCH', body: { id: first.id, direction: -1, revision: menu.revision },
  }), { status: 409 })
})

test('keeps unreadable browser storage intact and makes no false save confirmation', async () => {
  const { draft, request } = await fixture()
  const current = await request('/content/contact')
  const key = 'august-dashboard-preview-v1'
  draft.setItem(key, '{malformed')
  await assert.rejects(put(request, '/content/contact', { ...current.value, city: 'Provort' }, current.revision), /spärrad/)
  assert.equal(draft.getItem(key), '{malformed')
})

test('retains existing browser list edits and derives independent object revisions from their history', async () => {
  const { draft, request } = await fixture()
  const key = 'august-dashboard-preview-v1'
  const original = (await request('/content/news')).value.items.map(({ revision, ...article }) => article)
  const [first, second] = original
  const older = original.map(article => article.id === first.id ? { ...article, title: 'Förra versionen' } : article)
  const latest = older.map(article => article.id === second.id ? { ...article, title: 'Senaste versionen' } : article)
  draft.setItem(key, JSON.stringify({
    'content/news': [
      { commit: 'second-edit', date: new Date().toISOString(), value: { items: latest } },
      { commit: 'first-edit', date: new Date().toISOString(), value: { items: older } },
    ],
  }))
  const migrated = (await request('/content/news')).value.items
  const migratedFirst = migrated.find(article => article.id === first.id)
  assert.equal(migratedFirst.revision, 'first-edit')
  assert.equal(migratedFirst.title, 'Förra versionen')
  assert.equal(migrated.find(article => article.id === second.id).revision, 'second-edit')
  await save(request, '/content/news/' + first.id, { ...migratedFirst, title: 'Sparad som objekt' })
  assert.equal(Object.hasOwn(JSON.parse(draft.getItem(key)), 'content/news'), false)
  assert.equal((await request('/content/news/' + first.id + '/history')).length, 3)
})
