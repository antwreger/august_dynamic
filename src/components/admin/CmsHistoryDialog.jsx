import { useEffect, useRef, useState } from 'react'
import cmsHistoryChanges from '../../utils/cmsHistoryChanges'
import { cmsObjectSaving, localCmsRequest } from '../../utils/localCmsData'
import CmsDialog from './CmsDialog'

const historyDate = new Intl.DateTimeFormat('sv-SE', {
  dateStyle: 'medium', timeStyle: 'medium', timeZone: 'Europe/Stockholm',
})

function HistoryChanges({ changes }) {
  return <ul className="cms-history-changes" role="list">
    {changes.map(change => <li key={change.key}>
      {change.title && <h3>{change.title} <span>· {change.action}</span></h3>}
      {change.summary && <p>{change.summary}</p>}
      {change.rows?.map(({ label, summary, previous, next }) => <div key={label} className="cms-history-field">
        <p>{label}</p>
        {summary ? <p>{summary}</p> : <dl className="cms-history-values">
          <div><dt>Nuvarande</dt><dd>{previous}</dd></div>
          <div><dt>Vid återställning</dt><dd>{next}</dd></div>
        </dl>}
      </div>)}
      {change.children?.length > 0 && <HistoryChanges changes={change.children} />}
    </li>)}
  </ul>
}

export default function CmsHistoryDialog({ history, opener, busy, paused, onClose, onRestore }) {
  const [selected, setSelected] = useState(null)
  const [comparison, setComparison] = useState(null)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const detailTitle = useRef(null)
  const comparisonTrigger = useRef(null)
  const path = history.path || `/content/${history.document}`
  const type = history.objectType || history.document

  useEffect(() => {
    if (!selected) {
      comparisonTrigger.current?.focus()
      return
    }
    detailTitle.current?.focus()
  }, [selected])

  useEffect(() => {
    if (!selected) return
    let active = true
    localCmsRequest(`${path}/history?version=${encodeURIComponent(selected.commit)}`)
      .then(result => {
        if (!active) return
        if (!result.value || !result.current || !result.revision) throw new Error('Jämförelsen kunde inte hämtas.')
        setComparison({ revision: result.revision, changes: cmsHistoryChanges(type, result.current, result.value, Boolean(history.objectType)) })
      })
      .catch(error => { if (active) setError(error.message) })
    return () => { active = false }
  }, [path, retry, selected, type, history.objectType])

  function compare(entry, event) {
    comparisonTrigger.current = event.currentTarget
    setComparison(null)
    setError('')
    setSelected(entry)
  }

  async function restore() {
    const message = await onRestore(selected.commit, comparison.revision)
    if (message) setError(message)
  }

  return <CmsDialog titleId="history-title" opener={opener} busy={busy} paused={paused} onClose={onClose}>
    <div className="manager-card modal-content cms-history-panel">
      <h2 id="history-title">Historik – {history.item.namn}</h2>
      <section hidden={!!selected}>
        <p>Jämför en tidigare version med det som är sparat nu.</p>
        {history.entries.length ? <ul className="cms-history-list" role="list">
          {history.entries.map((entry, index) => <li key={entry.commit}>
            <div className="cms-history-version">
              <span>{index === 0 && entry.restorable ? 'Aktuell sparad version' : entry.restorable ? 'Tidigare version' : 'Flaskan togs bort'}</span>
              <time dateTime={entry.date}>Version {history.entries.length - index} · {historyDate.format(new Date(entry.date))}</time>
            </div>
            {index > 0 && entry.restorable && <button type="button" className="btn-secondary"
              onClick={event => compare(entry, event)}>Jämför version</button>}
          </li>)}
        </ul> : <p>Det finns inga sparade versioner ännu.</p>}
        <button type="button" className="btn-secondary" onClick={onClose}>Stäng historik</button>
      </section>
      {selected && <section>
        <button type="button" className="cms-back-button" disabled={busy} onClick={() => setSelected(null)}>Tillbaka till historiken</button>
        <h3 tabIndex={-1} ref={detailTitle}>Ändringar vid återställning</h3>
        <p>{history.document && 'Återställningen gäller hela innehållet i den här vyn. '}{cmsObjectSaving ? 'Den valda versionen sparas direkt för det här objektet.' : 'Ändringarna sparas direkt och publiceras separat.'}</p>
        {comparison ? (comparison.changes.length
          ? <HistoryChanges changes={comparison.changes} />
          : <p>Versionen har samma innehåll som den aktuella.</p>)
          : !error && <p role="status">Laddar jämförelse…</p>}
        {error && <p role="alert">{error}</p>}
        <div className="cms-form-actions">
          {error && <button type="button" className="btn-secondary" onClick={() => {
            setComparison(null)
            setError('')
            setRetry(value => value + 1)
          }}>Hämta jämförelsen igen</button>}
          <button type="button" className="btn-primary" disabled={busy || !!error || !comparison?.changes.length}
            onClick={restore}>{busy ? 'Återställer…' : 'Återställ denna version'}</button>
        </div>
      </section>}
    </div>
  </CmsDialog>
}
