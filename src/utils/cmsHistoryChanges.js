import { apiItemToBottleUi } from './bottleData'

const fields = {
  bottles: {
    namn: 'Namn', pris: 'Pris (kr/cl)', isActive: 'Synlighet', lagerantal: 'Antal på lager',
    destilleri: 'Destilleri', serie: 'Serie', flaska: 'Flaska', ålder: 'Ålder', procent: 'Procent',
    fat: 'Fat', rökighet: 'Rökighet', region: 'Region', land: 'Land', stil: 'Stil',
    importör: 'Importör', buteljerad: 'Buteljeringsår', buteljerare: 'Buteljerare', fritext: 'Fritext',
    category: 'Dryckeskategori', description: 'Beskrivning',
  },
  hours: { line1: 'Rad 1', line2: 'Rad 2', line3: 'Rad 3', extraLines: 'Avvikande öppettider och information' },
  contact: {
    street: 'Gatuadress', postalCode: 'Postnummer', city: 'Ort', telephone: 'Nummer för telefonlänk',
    phoneDisplay: 'Nummer som visas', email: 'E-post',
  },
  menu: { title: 'Sektionsrubrik', position: 'Placering' },
  dishes: { name: 'Maträtt', price: 'Pris', ingredients: 'Ingredienser / Beskrivning', addons: 'Tillval', position: 'Placering' },
  news: { title: 'Rubrik', date: 'Datum', excerpt: 'Kort utdrag', content: 'Innehåll', position: 'Placering' },
  tastings: {
    title: 'Titel', date: 'Datum', time: 'Tid', excerpt: 'Kort utdrag', details: 'Beskrivning',
    price: 'Pris', spots: 'Platser', thumbnail: 'Bild', position: 'Placering',
  },
}

function display(value, key) {
  if (value === null || value === undefined || value === '') return '—'
  if (key === 'isActive') return value ? 'Synlig' : 'Dold'
  if (key === 'category') return value === 'rum' ? 'Rom' : 'Whiskey'
  if (key === 'content' || key === 'details') {
    const fragment = document.createElement('template')
    fragment.innerHTML = value
    const text = fragment.content.textContent.trim()
    return text || '—'
  }
  if (Array.isArray(value)) return value.join('\n') || '—'
  return String(value)
}

function changes(type, before, after) {
  return Object.entries(fields[type]).flatMap(([key, label]) => {
    if (JSON.stringify(before[key]) === JSON.stringify(after[key])) return []
    if (key === 'thumbnail') return [{ label, summary: 'Bilden ändras.' }]
    const previous = display(before[key], key), next = display(after[key], key)
    if (previous !== next) return [{ label, previous, next }]
    if (key === 'content' || key === 'details') return [{ label, summary: 'Formatering eller bilder i texten ändras.' }]
    return []
  })
}

function collectionChanges(type, current, version) {
  const index = rows => new Map(rows.map((item, position) => [item.id ?? position, { ...item, position: position + 1 }]))
  const before = index(current), after = index(version)
  const beforeOrder = [...before.keys()].filter(key => after.has(key))
  const afterOrder = [...after.keys()].filter(key => before.has(key))
  const moved = new Set(beforeOrder.filter((key, position) => key !== afterOrder[position]))
  return [...new Set([...before.keys(), ...after.keys()])].flatMap(key => {
    const old = before.get(key), next = after.get(key)
    const title = (next || old).title || (next || old).name
    if (!old || !next) {
      const count = (next || old).items?.length
      return [{ key, title, action: next ? 'Återkommer' : 'Tas bort', summary: count ? `${count} ${count === 1 ? 'rätt' : 'rätter'}` : '' }]
    }
    const rows = changes(type, old, moved.has(key) ? next : { ...next, position: old.position })
    const children = type === 'menu' ? collectionChanges('dishes', old.items, next.items) : []
    return rows.length || children.length ? [{ key, title, action: 'Ändras', rows, children }] : []
  })
}

export default function cmsHistoryChanges(type, current, version, single = false) {
  let groups
  if (!single && type === 'menu') groups = collectionChanges(type, current.sections, version.sections)
  else if (!single && (type === 'news' || type === 'tastings')) groups = collectionChanges(type, current.items, version.items)
  else {
    const bottle = row => ({ ...apiItemToBottleUi(row), category: row.category, description: row.description })
    const rows = type === 'bottles' ? changes(type, bottle(current), bottle(version)) : changes(type, current, version)
    groups = rows.length ? [{ key: type, rows }] : []
  }
  if (!groups.length && JSON.stringify(current) !== JSON.stringify(version)) {
    return [{ key: type, summary: 'Versionen innehåller andra sparade uppgifter utöver de fält som visas här.' }]
  }
  return groups
}
