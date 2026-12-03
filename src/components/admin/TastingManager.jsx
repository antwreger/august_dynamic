import useCmsUnsavedChanges, { confirmDiscardChanges } from '../../hooks/useCmsUnsavedChanges'
import useCmsWorkspaceFocus from '../../hooks/useCmsWorkspaceFocus'
import CmsEditorLayout from './CmsEditorLayout'
import CmsEditorialList from './CmsEditorialList'
import CmsPageHeader from './CmsPageHeader'
import CmsRichText from './CmsRichText'
import CmsWorkspaceHeader from './CmsWorkspaceHeader'
import CmsSaveButton from './CmsSaveButton'
import LoadError from '../LoadError'
import React, { useState, useEffect, useRef } from 'react'
import 'react-quill-new/dist/quill.snow.css'
import {
  loadTastings,
  saveTastings,
  uploadCmsImage,
} from '../../utils/dataProvider'
import {
  TEMP_DB_THUMBNAIL_IMAGE_OPTIONS,
  optimizeImageSource,
} from '../../utils/imageProcessing'
import { cmsObjectSaving } from '../../utils/localCmsData'
import { sanitizeRichTextHtml } from '../../utils/sanitizeHtml'
import { Plus, Trash2, Upload } from 'lucide-react'

const INITIAL_FORM = {
  title: '',
  date: '',
  time: '',
  excerpt: '',
  details: '',
  price: '',
  spots: '',
  thumbnail: '',
}

const DATA_IMAGE_SOURCE_PATTERN =
  /^data:image\/(?:avif|gif|jpeg|jpg|png|webp);base64,/i

const TIME_OPTIONS = Array.from({ length: 24 * 4 }, (_, index) => {
  const hours = Math.floor(index / 4)
    .toString()
    .padStart(2, '0')
  const minutes = ((index % 4) * 15).toString().padStart(2, '0')
  return `${hours}:${minutes}`
})

const TASTING_EDITOR_MODULES = {
  toolbar: [
    [{ header: [1, 2, false] }],
    ['bold', 'italic', 'underline', 'strike', 'blockquote'],
    [
      { list: 'ordered' },
      { list: 'bullet' },
      { indent: '-1' },
      { indent: '+1' },
    ],
    ['link'],
    ['clean'],
  ],
}

const TASTING_EDITOR_FORMATS = [
  'header',
  'bold',
  'italic',
  'underline',
  'strike',
  'blockquote',
  'list',
  'indent',
  'link',
]

export default function TastingManager({ onSaved, onDeletingChange, onDirtyChange, onSavingChange, pageActions, onObjectHistory }) {
  const revision = useRef(null), pending = useRef(false), newItemId = useRef(null)
  const [removing, setRemoving] = useState(false)
  const [saving, setSaving] = useState(false), [saveError, setSaveError] = useState('')
  const uploads = useRef(0)
  const [uploading, setUploading] = useState(false)
  const [items, setItems] = useState([])
  const [loadState, setLoadState] = useState('loading')

  const [adding, setAdding] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [previewItem, setPreviewItem] = useState(null)
  const [formData, setFormData] = useState(INITIAL_FORM)
  const [status, setStatus] = useState('')
  const [descriptionError, setDescriptionError] = useState(false)
  const descriptionRef = useRef(null)
  const hasEditingId = editingId !== null && editingId !== undefined
  const editing = adding || hasEditingId
  const initialForm = useRef(null)
  const dirty = editing && JSON.stringify(formData) !== initialForm.current
  useCmsUnsavedChanges(dirty, onDirtyChange)
  useEffect(() => { onSavingChange?.(saving) }, [saving, onSavingChange])
  const { listTitle, workspaceTitle, openerId } = useCmsWorkspaceFocus(editing || previewItem !== null)

  useEffect(() => {
    if (descriptionError && !saving) descriptionRef.current?.focus()
  }, [descriptionError, saving])

  function closeEditor() {
    if (!confirmDiscardChanges(dirty)) return
    setAdding(false)
    setEditingId(null)
  }

  useEffect(() => {
    let active = true

    loadTastings({ admin: true })
      .then((rows) => {
        if (active) { revision.current = rows.revision; setItems(rows); setLoadState('ready') }
      })
      .catch(() => {
        if (active) setLoadState('error')
      })

    return () => {
      active = false
    }
  }, [])

  const handleSave = async (newData, change) => {
    try {
      const savedItems = await saveTastings(newData, { revision: revision.current, change: { path: '/content/tastings', ...change } })
      revision.current = savedItems.revision; setItems(savedItems); onSaved?.()
      return true
    } catch (err) {
      console.error('Failed to save tastings', err)
      setSaveError(err.message || 'Kunde inte spara. Dina ändringar finns kvar.')
      return false
    }
  }

  const handleDelete = async (event, item) => {
    event.stopPropagation()
    if (pending.current || uploads.current) return
    if (!window.confirm(`Vill du ta bort ”${item.title}”?`)) return
    pending.current = true; setSaving(true); setSaveError('')
    setRemoving(true)
    onDeletingChange?.(true)
    const updated = items.filter(tasting => tasting.id !== item.id)
    if (!cmsObjectSaving) setItems(updated)
    setStatus('')
    try {
      if (!(await handleSave(updated, { id: item.id, revision: item.revision, remove: true }))) {
        setItems(items)
      } else setStatus('Provningen har tagits bort.')
    } finally {
      pending.current = false
      setSaving(false)
      setRemoving(false)
      onDeletingChange?.(false)
    }
  }

  const openAdd = event => {
    openerId.current = event.currentTarget.id
    newItemId.current = crypto.randomUUID()
    setSaveError('')
    setDescriptionError(false)
    setStatus('')
    initialForm.current = JSON.stringify(INITIAL_FORM)
    setFormData(INITIAL_FORM)
    setAdding(true)
  }

  const openEdit = (item, trigger) => {
    openerId.current = trigger
    setEditingId(item.id)
    setSaveError('')
    setDescriptionError(false)
    setStatus('')
    const next = {
      ...item,
      thumbnail: item.thumbnail || '',
      time: item.time || '',
      spots: item.spots ?? '',
      price: item.price ?? '',
    }
    initialForm.current = JSON.stringify(next)
    setFormData(next)
  }

  // Shared Submit
  const submitForm = async (e) => {
    e.preventDefault()

    let thumbnail = formData.thumbnail
    const details = sanitizeRichTextHtml(formData.details)
    const detailsText = new window.DOMParser()
      .parseFromString(details, 'text/html')
      .body.textContent.trim()

    if (!detailsText) {
      setDescriptionError(true)
      return
    }

    try {
      if (DATA_IMAGE_SOURCE_PATTERN.test(thumbnail)) {
        const optimized = await optimizeImageSource(
          thumbnail,
          TEMP_DB_THUMBNAIL_IMAGE_OPTIONS
        )
        thumbnail = await uploadCmsImage(optimized.blob, 'tastings')
      }
    } catch (err) {
      console.error('Failed to upload tasting thumbnail', err)
      setSaveError('Kunde inte ladda upp bilden. Försök igen.')
      return
    }

    const newItem = {
      ...formData,
      details,
      thumbnail,
      id: hasEditingId ? editingId : newItemId.current,
      spots: Number(formData.spots),
      price: Number(formData.price),
    }

    if (hasEditingId) {
      const didSave = await handleSave(
        items.map((i) => (i.id === editingId ? newItem : i)),
        { id: newItem.id, item: newItem, revision: formData.revision },
      )
      if (didSave) {
        setEditingId(null)
        setStatus('Provningen sparades.')
      }
    } else {
      const didSave = await handleSave([newItem, ...items], { id: newItem.id, item: newItem, revision: null })
      if (didSave) {
        setAdding(false)
        setStatus('Provningen sparades.')
      }
    }
  }

  const handleSubmit = async event => {
    event.preventDefault(); if (pending.current || uploads.current) return
    pending.current = true; setSaving(true); setSaveError('')
    try { await submitForm(event) } finally { pending.current = false; setSaving(false) }
  }

  const renderTastingForm = () => {
    const handleImageUpload = async (e) => {
      const file = e.target.files?.[0]
      e.target.value = ''

      if (!file) {
        return
      }

      uploads.current += 1; setUploading(true)
      try {
        const optimized = await optimizeImageSource(
          file,
          TEMP_DB_THUMBNAIL_IMAGE_OPTIONS
        )
        const imageUrl = await uploadCmsImage(optimized.blob, 'tastings')

        setFormData((current) => ({
          ...current,
          thumbnail: imageUrl,
        }))
      } catch (err) {
        console.error('Failed to prepare tasting thumbnail', err)
        setSaveError(err.message || 'Kunde inte förbereda bilden för uppladdning.')
      } finally { uploads.current -= 1; setUploading(uploads.current > 0) }
    }

    return (
      <form onSubmit={handleSubmit} className="grid-form-2 cms-form-grid">
        {saveError && <p role="alert" className="span-2">{saveError}</p>}
        <h3 className="cms-field-section span-2">Tillfälle</h3>
        <div className="form-group span-2">
          <label className="form-label" htmlFor="tastingmanager-field-1">Titel</label>
          <input disabled={saving} id="tastingmanager-field-1"
            required
            className="form-control"
            value={formData.title}
            onChange={(e) =>
              setFormData({ ...formData, title: e.target.value })
            }
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="tastingmanager-field-2">Datum</label>
          <input disabled={saving} id="tastingmanager-field-2"
            type="date"
            required
            className="form-control"
            value={formData.date}
            onChange={(e) => setFormData({ ...formData, date: e.target.value })}
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="tastingmanager-field-3">Tid</label>
          <select disabled={saving} id="tastingmanager-field-3"
            required
            className="form-control"
            value={formData.time}
            onChange={(e) => setFormData({ ...formData, time: e.target.value })}
          >
            <option value="" disabled>
              Välj tid
            </option>
            {TIME_OPTIONS.map((time) => (
              <option key={time} value={time}>
                {time}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="tastingmanager-field-4">Pris (kr)</label>
          <input disabled={saving} id="tastingmanager-field-4"
            type="number"
            required
            className="form-control"
            value={formData.price}
            onChange={(e) =>
              setFormData({ ...formData, price: e.target.value })
            }
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="tastingmanager-field-5">Platser</label>
          <input disabled={saving} id="tastingmanager-field-5"
            type="number"
            required
            className="form-control"
            value={formData.spots}
            onChange={(e) =>
              setFormData({ ...formData, spots: e.target.value })
            }
          />
        </div>

        <h3 className="cms-field-section span-2">Innehåll</h3>
        <div className="form-group span-2">
          <span className="form-label">Bild</span>
          <div className="cms-image-field">
            {formData.thumbnail && <img className="cms-image-thumb" src={formData.thumbnail} alt="" />}
            <div className="cms-image-actions">
              <label className="upload-box-label cms-image-select">
                <Upload size={16} aria-hidden="true" />
                {formData.thumbnail ? 'Byt bild' : 'Ladda upp bild'}
                <input type="file" disabled={saving || uploading} onChange={handleImageUpload}
                  accept="image/*" />
              </label>
              {formData.thumbnail && (
                <button disabled={saving || uploading} type="button" className="btn-secondary danger"
                  onClick={() => setFormData(current => ({ ...current, thumbnail: '' }))}>
                  <Trash2 size={16} aria-hidden="true" />
                  Ta bort bild
                </button>
              )}
              {uploading && <p role="status" className="cms-field-help">Bearbetar bilden…</p>}
            </div>
          </div>
        </div>

        <div className="form-group span-2">
          <label className="form-label" htmlFor="tastingmanager-field-6">Kort utdrag</label>
          <textarea disabled={saving} id="tastingmanager-field-6"
            required
            className="form-control"
            rows={3}
            maxLength={150}
            value={formData.excerpt}
            onChange={(e) =>
              setFormData({ ...formData, excerpt: e.target.value })
            }
          />
        </div>

        <div className="form-group span-2">
          <CmsRichText label="Beskrivning" labelId="tasting-editor-label" editorRef={descriptionRef}
            invalid={descriptionError} errorId="tasting-description-error"
            readOnly={saving} modules={TASTING_EDITOR_MODULES} formats={TASTING_EDITOR_FORMATS} value={formData.details}
            onChange={(details, _delta, source) => {
              if (source !== 'user') return
              setDescriptionError(false)
              setFormData(previous => ({ ...previous, details }))
            }} />
          {descriptionError && <p className="cms-field-error" id="tasting-description-error">Fyll i en beskrivning.</p>}
        </div>

        <div className="span-2 cms-form-actions layout-flex gap-medium-small justify-content-end">
          <button disabled={saving || uploading}
            type="button"
            className="btn-secondary"
            onClick={closeEditor}
          >
            Avbryt
          </button>
          <CmsSaveButton saving={saving} disabled={uploading} />
        </div>
      </form>
    )
  }

  // Live preview rendering
  const renderLivePreview = () => (
    <div className="preview-card-mock">
      {formData.thumbnail && (
        <img
          src={formData.thumbnail}
          alt=""
          className="preview-image"
        />
      )}
      <div className="preview-card-body">
        <h2 className="preview-title">{formData.title || 'Titel'}</h2>
        <p className="preview-excerpt">
          {formData.excerpt || 'Kort utdrag...'}
        </p>

        <div className="preview-footer">
          <span className="preview-meta">
            Datum: {formData.date || 'ÅÅÅÅ-MM-DD'}
          </span>
          <span className="preview-meta">
            Tid: {formData.time || 'TT:MM'}
          </span>
          <span className="preview-meta">Pris: {formData.price} kr</span>
          <span className="preview-meta">Platser: {formData.spots}</span>
        </div>
      </div>
    </div>
  )

  if (previewItem) return <section className="cms-editorial-workspace" onKeyDown={event => {
    if (event.key === 'Escape') setPreviewItem(null)
  }}>
    <CmsWorkspaceHeader title="Förhandsvisa provning" titleRef={workspaceTitle}
      onBack={() => setPreviewItem(null)} />
    <article className="manager-card cms-preview-document cms-public-preview">
      <h2>{previewItem.title}</h2>
      <p className="cms-editorial-meta">
        {previewItem.date} {previewItem.time} · {previewItem.price} kr · {previewItem.spots} platser
      </p>
      {previewItem.thumbnail && <img className="cms-preview-cover" src={previewItem.thumbnail} alt="" />}
      <p>{previewItem.excerpt}</p>
      <div className="ql-editor tasting-preview-rich-text"
        dangerouslySetInnerHTML={{ __html: sanitizeRichTextHtml(previewItem.details) }} />
    </article>
  </section>

  if (editing) return <section className="cms-editorial-workspace">
    <CmsWorkspaceHeader title={adding ? 'Ny provning' : 'Redigera provning'} titleRef={workspaceTitle}
      busy={saving || uploading} onBack={closeEditor} />
    <div className="manager-card cms-editor-card">
      <CmsEditorLayout preview={renderLivePreview()} previewLabel="Så visas provningen">
        {renderTastingForm()}
      </CmsEditorLayout>
    </div>
  </section>

  return <section>
    <CmsPageHeader title="Provningar" titleRef={listTitle} context={pageActions}
      actions={loadState === 'ready' && <button id="cms-add-tasting" type="button" className="btn-secondary cms-list-add"
        disabled={saving || uploading} onClick={openAdd}>
        <Plus size={16} aria-hidden="true" /> Lägg till provning
      </button>} />
    {loadState === 'error' ? <LoadError /> : loadState === 'loading' ? <p role="status">Laddar provningar…</p> : <>
      <p className="cms-content-feedback" role="status">{removing ? 'Tar bort provningen…' : status}</p>
      {saveError && <p role="alert">{saveError}</p>}
      <CmsEditorialList entries={items.map((item, index) => ({
        source: item, key: item.id ?? index, title: item.title, date: item.date, excerpt: item.excerpt,
        meta: [item.time, `${item.price} kr`, `${item.spots} platser`].filter(Boolean).join(' · '),
      }))} emptyLabel="Inga provningar ännu." disabled={saving || uploading}
        onEdit={openEdit} onHistory={onObjectHistory} onPreview={(item, trigger) => { openerId.current = trigger; setPreviewItem(item) }}
        onDelete={handleDelete} />
    </>}
  </section>
}
