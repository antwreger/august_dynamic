import useCmsUnsavedChanges, { confirmDiscardChanges } from '../../hooks/useCmsUnsavedChanges'
import useCmsWorkspaceFocus from '../../hooks/useCmsWorkspaceFocus'
import CmsEditorLayout from './CmsEditorLayout'
import CmsEditorialList from './CmsEditorialList'
import CmsPageHeader from './CmsPageHeader'
import CmsRichText from './CmsRichText'
import CmsWorkspaceHeader from './CmsWorkspaceHeader'
import CmsSaveButton from './CmsSaveButton'
import LoadError from '../LoadError'
import React, { useCallback, useEffect, useRef, useState, useMemo } from 'react'
import 'react-quill-new/dist/quill.snow.css'
import { cmsObjectSaving } from '../../utils/localCmsData'
import { loadNews, saveNews, uploadCmsImage } from '../../utils/dataProvider'
import {
  normalizeEmbeddedImages,
  TEMP_DB_INLINE_IMAGE_OPTIONS,
  optimizeImageSource,
} from '../../utils/imageProcessing'
import { sanitizeRichTextHtml } from '../../utils/sanitizeHtml'
import { Plus } from 'lucide-react'

const toolbarOptions = [
  [{ header: [1, 2, false] }],
  ['bold', 'italic', 'underline', 'strike', 'blockquote'],
  [
    { list: 'ordered' },
    { list: 'bullet' },
    { indent: '-1' },
    { indent: '+1' },
  ],
  ['link', 'image'],
  ['clean'],
]

export default function NewsManager({ onSaved, onDeletingChange, onDirtyChange, onSavingChange, pageActions, onObjectHistory }) {
  const revision = useRef(null), pending = useRef(false), newItemId = useRef(null)
  const [saving, setSaving] = useState(false), [saveError, setSaveError] = useState('')
  const uploads = useRef(0)
  const [uploading, setUploading] = useState(false)
  const [news, setNews] = useState([])
  const [removing, setRemoving] = useState(false)
  const [loadState, setLoadState] = useState('loading')
  const [isEditing, setIsEditing] = useState(false)
  const [previewItem, setPreviewItem] = useState(null)
  const [status, setStatus] = useState('')
  const { listTitle, workspaceTitle, openerId } = useCmsWorkspaceFocus(isEditing || previewItem !== null)
  const [formData, setFormData] = useState(initialFormState())
  const quillRef = useRef(null)
  const initialForm = useRef(null)
  const dirty = isEditing && JSON.stringify(formData) !== initialForm.current
  useCmsUnsavedChanges(dirty, onDirtyChange)
  useEffect(() => { onSavingChange?.(saving) }, [saving, onSavingChange])

  function closeEditor() {
    if (confirmDiscardChanges(dirty)) setIsEditing(false)
  }

  useEffect(() => {
    let active = true

    loadNews({ admin: true })
      .then((rows) => {
        if (active) { revision.current = rows.revision; setNews(rows); setLoadState('ready') }
      })
      .catch(() => {
        if (active) setLoadState('error')
      })

    return () => {
      active = false
    }
  }, [])

  function initialFormState() {
    return {
      id: null,
      title: '',
      date: new Date().toISOString().split('T')[0],
      excerpt: '',
      content: '',
    }
  }

  function handleAddNew(event) {
    openerId.current = event.currentTarget.id
    setStatus('')
    newItemId.current = crypto.randomUUID(); setSaveError('')
    const next = initialFormState()
    initialForm.current = JSON.stringify(next)
    setFormData(next)
    setIsEditing(true)
  }

  function handleEdit(item, trigger) {
    openerId.current = trigger
    setStatus('')
    initialForm.current = JSON.stringify(item)
    setSaveError(''); setFormData({ ...item })
    setIsEditing(true)
  }

  function hasItemId(value) {
    return value !== null && value !== undefined && value !== ''
  }

  const insertOptimizedEditorImage = useCallback(async file => {
    uploads.current += 1; setUploading(true)
    try {
      const quill = quillRef.current?.getEditor()

      if (!quill) {
        return
      }

      const optimized = await optimizeImageSource(
        file,
        TEMP_DB_INLINE_IMAGE_OPTIONS
      )
      const imageUrl = await uploadCmsImage(optimized.blob, 'news')

      if (quillRef.current?.getEditor() !== quill) return
      quill.focus()
      const selection = quill.getSelection(true)
      const insertIndex = selection ? selection.index : quill.getLength()

      quill.insertEmbed(insertIndex, 'image', imageUrl, 'user')
      quill.setSelection(insertIndex + 1, 0, 'silent')
    } catch (err) {
      console.error('Failed to prepare inline news image', err)
      setSaveError(err.message || 'Kunde inte förbereda bilden för uppladdning.')
    } finally { uploads.current -= 1; setUploading(uploads.current > 0) }
  }, [])

  const handleEditorImageSelection = useCallback(() => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/*'

    input.addEventListener(
      'change',
      () => {
        const file = input.files?.[0]

        if (file) {
          void insertOptimizedEditorImage(file)
        }

        input.remove()
      },
      { once: true }
    )

    input.click()
  }, [insertOptimizedEditorImage])

  const modules = useMemo(() => ({
    toolbar: {
      container: toolbarOptions,
      handlers: {
        image: () => {
          void handleEditorImageSelection()
        },
      },
    },
  }), [handleEditorImageSelection])

  useEffect(() => {
    if (!isEditing) {
      return undefined
    }

    const quill = quillRef.current?.getEditor()

    if (!quill) {
      return undefined
    }

    const root = quill.root

    const handlePaste = (event) => {
      const file = Array.from(event.clipboardData?.items || [])
        .filter((item) => item.kind === 'file')
        .map((item) => item.getAsFile())
        .find((item) => item && item.type.startsWith('image/'))

      if (!file) {
        return
      }

      event.preventDefault()
      void insertOptimizedEditorImage(file)
    }

    const handleDragOver = (event) => {
      if (Array.from(event.dataTransfer?.types || []).includes('Files')) {
        event.preventDefault()
      }
    }

    const handleDrop = (event) => {
      const file = Array.from(event.dataTransfer?.files || []).find((item) =>
        item.type.startsWith('image/')
      )

      if (!file) {
        return
      }

      event.preventDefault()
      void insertOptimizedEditorImage(file)
    }

    root.addEventListener('paste', handlePaste)
    root.addEventListener('dragover', handleDragOver)
    root.addEventListener('drop', handleDrop)

    return () => {
      root.removeEventListener('paste', handlePaste)
      root.removeEventListener('dragover', handleDragOver)
      root.removeEventListener('drop', handleDrop)
    }
  }, [insertOptimizedEditorImage, isEditing])

  async function handleDelete(item) {
    if (pending.current || uploads.current) return
    if (!window.confirm(`Vill du ta bort ”${item.title}”?`)) return
    pending.current = true; setSaving(true); setSaveError('')
    setRemoving(true)
    onDeletingChange?.(true)
    const updated = news.filter(article => article.id !== item.id)
    if (!cmsObjectSaving) setNews(updated)
    try {
      const savedNews = await saveNews(updated, {
        revision: revision.current,
        change: { path: '/content/news', id: item.id, revision: item.revision, remove: true },
      })
      revision.current = savedNews.revision; setNews(savedNews); onSaved?.()
      setStatus('Nyheten har tagits bort.')
    } catch (err) {
      setNews(news)
      setSaveError(err.message || 'Kunde inte ta bort nyheten.')
    } finally {
      pending.current = false
      setSaving(false)
      setRemoving(false)
      onDeletingChange?.(false)
    }
  }

  async function handleSave(e) {
    e.preventDefault()
    if (pending.current || uploads.current) return
    pending.current = true; setSaving(true); setSaveError('')
    try {
      const normalizedContent = await normalizeEmbeddedImages(
        formData.content,
        TEMP_DB_INLINE_IMAGE_OPTIONS,
        (optimized) => uploadCmsImage(optimized.blob, 'news')
      )
      const nextFormData =
        normalizedContent === formData.content
          ? formData
          : { ...formData, content: normalizedContent }

      if (nextFormData !== formData) {
        setFormData((current) =>
          current.content === formData.content
            ? { ...current, content: normalizedContent }
            : current
        )
      }

      const existing = hasItemId(nextFormData.id)
      const article = { ...nextFormData, id: existing ? nextFormData.id : newItemId.current }
      const updatedNews = existing ? news.map(item => item.id === article.id ? article : item) : [article, ...news]
      const savedNews = await saveNews(updatedNews, {
        revision: revision.current,
        change: { path: '/content/news', id: article.id, item: article, revision: existing ? article.revision : null },
      })
      revision.current = savedNews.revision; setNews(savedNews); onSaved?.()
      setIsEditing(false)
      setStatus('Nyheten sparades.')
    } catch (err) {
      console.error('Failed to save news', err)
      setSaveError(err.message || 'Kunde inte spara. Dina ändringar finns kvar.')
    } finally { pending.current = false; setSaving(false) }
  }

  if (previewItem) {
    return <section className="cms-editorial-workspace" onKeyDown={event => {
      if (event.key === 'Escape') setPreviewItem(null)
    }}>
      <CmsWorkspaceHeader title="Förhandsvisa nyhet" titleRef={workspaceTitle}
        onBack={() => setPreviewItem(null)} />
      <article className="manager-card cms-preview-document">
        <div className="cms-public-preview">
          <div className="news-preview-header">
            <h2 className="news-preview-title">{previewItem.title}</h2>
            <time className="news-meta" dateTime={previewItem.date}>{previewItem.date}</time>
            <p className="news-excerpt">{previewItem.excerpt}</p>
          </div>
          <div className="ql-editor" dangerouslySetInnerHTML={{ __html: sanitizeRichTextHtml(previewItem.content) }} />
        </div>
      </article>
    </section>
  }

  if (isEditing) {
    return (
      <section className="cms-editorial-workspace">
        <CmsWorkspaceHeader title={hasItemId(formData.id) ? 'Redigera nyhet' : 'Lägg till nyhet'} titleRef={workspaceTitle}
          busy={saving || uploading} onBack={closeEditor} />
        <div className="manager-card cms-editor-card">
        <CmsEditorLayout previewLabel="Så visas nyheten i listan" preview={
          <article className="news-card">
            <div className="news-wrapper">
              <small className="news-date">{formData.date}</small>
              <h3 className="news-title">{formData.title || 'Rubrik'}</h3>
              <p className="news-excerpt">{formData.excerpt || 'Kort utdrag'}</p>
            </div>
          </article>
        }>
          <form onSubmit={handleSave} className="grid-form-2 cms-form-grid">
            {saveError && <p role="alert" className="span-2">{saveError}</p>}
            <div className="form-group span-2">
              <label className="form-label" htmlFor="newsmanager-field-1">Rubrik</label>
              <input disabled={saving} id="newsmanager-field-1"
                required
                value={formData.title}
                onChange={(e) =>
                  setFormData({ ...formData, title: e.target.value })
                }
                className="form-control"
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="newsmanager-field-2">Datum</label>
              <input disabled={saving} id="newsmanager-field-2"
                type="date"
                required
                value={formData.date}
                onChange={(e) =>
                  setFormData({ ...formData, date: e.target.value })
                }
                className="form-control"
              />
            </div>

            <div className="form-group span-2">
              <label className="form-label" htmlFor="newsmanager-field-3">Kort utdrag (visas i listan)</label>
              <textarea disabled={saving} id="newsmanager-field-3"
                required
                rows={3}
                value={formData.excerpt}
                onChange={(e) =>
                  setFormData({ ...formData, excerpt: e.target.value })
                }
                className="form-control"
              />
            </div>

            <div className="form-group span-2">
              <CmsRichText label="Innehåll" labelId="news-editor-label"
                readOnly={saving} editorRef={quillRef} modules={modules} value={formData.content}
                onChange={(content, _delta, source) => {
                  if (source === 'user') setFormData(previous => ({ ...previous, content }))
                }} />
            </div>

            <div className="span-2 cms-form-actions form-actions layout-flex gap-regular">
              {uploading && <p role="status" className="cms-field-help">Bearbetar bilden…</p>}
              <button disabled={saving || uploading}
                type="button"
                onClick={closeEditor}
                className="btn-secondary"
              >
                Avbryt
              </button>
              <CmsSaveButton saving={saving} disabled={uploading} />
            </div>
          </form>
        </CmsEditorLayout>
        </div>
      </section>
    )
  }

  return <section>
    <CmsPageHeader title="Aktuellt" titleRef={listTitle} context={pageActions}
      actions={loadState === 'ready' && <button id="cms-add-news" type="button" disabled={saving || uploading}
        className="btn-secondary cms-list-add" onClick={handleAddNew}>
        <Plus size={16} aria-hidden="true" /> Lägg till nyhet
      </button>} />
    {loadState === 'error' ? <LoadError /> : loadState === 'loading' ? <p role="status">Laddar nyheter…</p> : <>
      <p className="cms-content-feedback" role="status">{removing ? 'Tar bort nyheten…' : status}</p>
      {saveError && <p role="alert">{saveError}</p>}
      <CmsEditorialList entries={news.map(item => ({
        source: item, key: item.id, title: item.title, date: item.date, excerpt: item.excerpt,
      }))} emptyLabel="Inga nyheter ännu." disabled={saving || uploading}
        onEdit={handleEdit} onHistory={onObjectHistory} onPreview={(item, trigger) => { openerId.current = trigger; setPreviewItem(item) }}
        onDelete={(_, item) => { setStatus(''); void handleDelete(item) }} />
    </>}
  </section>
}
