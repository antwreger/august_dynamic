import { useId, useState } from 'react'
import { cmsObjectSaving } from '../../utils/localCmsData'
import { Edit2, Ellipsis } from 'lucide-react'

const dateFormat = new Intl.DateTimeFormat('sv-SE', { dateStyle: 'medium', timeZone: 'UTC' })

export default function CmsEditorialList({ entries, emptyLabel, disabled, onEdit, onPreview, onDelete, onHistory }) {
  const [openId, setOpenId] = useState(null)
  const namespace = useId()
  const protectsLastEntry = cmsObjectSaving && entries.length === 1
  if (!entries.length) return <p className="cms-list-empty">{emptyLabel}</p>

  return <ul className="cms-editorial-list" role="list">
    {entries.map(({ source, key, title, excerpt, meta, date }) => {
      const actionsOpen = openId === key
      const actionsId = `${namespace}-actions-${key}`
      const buttonId = `cms-actions-${key}`
      const timestamp = Date.parse(date)
      return <li key={key} className="cms-editorial-item">
        <article className="cms-editorial-row">
          <div className="cms-editorial-content">
            <h2>{title}</h2>
            <p className="cms-editorial-meta">
              {date && <time dateTime={date}>{Number.isNaN(timestamp) ? date : dateFormat.format(timestamp)}</time>}
              {meta && <span>{meta}</span>}
            </p>
            {excerpt && <p className="cms-editorial-excerpt">{excerpt}</p>}
          </div>
          <div className="cms-editorial-actions">
            <button type="button" className="btn-secondary cms-table-edit" id={`cms-edit-${key}`}
              aria-label={`Redigera ${title}`} disabled={disabled}
              onClick={event => onEdit(source, event.currentTarget.id)}>
              <Edit2 size={16} aria-hidden="true" /> <span>Redigera</span>
            </button>
            <button type="button" className="btn-icon" id={buttonId} disabled={disabled}
              aria-label={`Fler åtgärder för ${title}`} aria-expanded={actionsOpen}
              aria-controls={actionsOpen ? actionsId : undefined}
              onClick={() => setOpenId(actionsOpen ? null : key)}>
              <Ellipsis size={20} aria-hidden="true" />
            </button>
          </div>
        </article>
        {actionsOpen && <div id={actionsId} className="cms-editorial-more" role="group" aria-labelledby={buttonId}
          onKeyDown={event => {
            if (event.key !== 'Escape') return
            setOpenId(null)
            document.getElementById(buttonId)?.focus()
          }}>
          <button type="button" className="btn-secondary" disabled={disabled}
            onClick={() => onPreview(source, buttonId)}>Förhandsvisa</button>
          {onHistory && <button type="button" className="btn-secondary" disabled={disabled}
            onClick={() => onHistory(source, document.getElementById(buttonId))}>Historik</button>}
          <button type="button" className="btn-secondary danger" disabled={disabled || protectsLastEntry}
            aria-describedby={protectsLastEntry ? actionsId + '-protected' : undefined}
            onClick={event => onDelete(event, source)}>Ta bort</button>
          {protectsLastEntry && <p id={actionsId + '-protected'}>Den sista posten i listan kan inte tas bort.</p>}
        </div>}
      </li>
    })}
  </ul>
}
