import useCmsUnsavedChanges, { confirmDiscardChanges } from '../../hooks/useCmsUnsavedChanges'
import CmsDialog from './CmsDialog'
import CmsPageHeader from './CmsPageHeader'
import CmsSaveButton from './CmsSaveButton'
import React, { useState, useEffect, useId, useRef } from 'react'
import { cmsObjectSaving } from '../../utils/localCmsData'
import { loadMenu, saveMenu } from '../../utils/dataProvider'
import {
  Trash2,
  Edit2,
  History,
  Plus,
  ArrowUpDown,
  X,
} from 'lucide-react'

export default function FoodMenuManager({ onSaved, onDeletingChange, onDirtyChange, onSavingChange, pageActions, paused, workspace, onObjectHistory }) {
  const revision = useRef(null)
  const newDishId = useRef(null)
  const newSectionId = useRef(null)
  const [saveError, setSaveError] = useState('')
  const [removalMessage, setRemovalMessage] = useState('')
  const [sections, setSections] = useState([])
  const [loadState, setLoadState] = useState('loading')
  const [retry, setRetry] = useState(0)
  const [saving, setSaving] = useState(false)
  const savingRef = useRef(false)
  const moveControlId = useId()
  const moveFocusIndex = useRef(null)
  const [moveOptionsIndex, setMoveOptionsIndex] = useState(null)
  const [moveFeedback, setMoveFeedback] = useState(null)
  const itemTrigger = useRef(null)
  const sectionTrigger = useRef(null)
  const [addingSection, setAddingSection] = useState(false)
  const [editingItem, setEditingItem] = useState(null)
  const [editingSectionIndex, setEditingSectionIndex] = useState(null)
  const [editingSectionTitle, setEditingSectionTitle] = useState('')
  const [newSectionTitle, setNewSectionTitle] = useState('')
  const [savedMessage, setSavedMessage] = useState('')
  const initialItem = useRef(null)
  const isCms = workspace || Boolean(pageActions)
  const dirtyTitle = editingSectionIndex !== null && editingSectionTitle !== sections[editingSectionIndex]?.title
  const dirtyItem = editingItem !== null && JSON.stringify(editingItem) !== initialItem.current
  useCmsUnsavedChanges(dirtyTitle || dirtyItem || newSectionTitle.trim() !== '', onDirtyChange)
  useEffect(() => { onSavingChange?.(saving) }, [saving, onSavingChange])
  useEffect(() => {
    if (!isCms || !savedMessage) return
    const timer = setTimeout(() => setSavedMessage(''), 6000)
    return () => clearTimeout(timer)
  }, [isCms, savedMessage])

  function closeItem() {
    if (confirmDiscardChanges(dirtyItem)) setEditingItem(null)
  }

  function closeSection() {
    if (!confirmDiscardChanges(newSectionTitle.trim() !== '')) return
    setNewSectionTitle('')
    setAddingSection(false)
  }

  useEffect(() => {
    let active = true

    setLoadState('loading')
    loadMenu({ admin: true })
      .then((rows) => {
        if (active) { revision.current = rows.revision; setSections(rows); setLoadState('ready') }
      })
      .catch(() => {
        if (active) setLoadState('error')
      })

    return () => {
      active = false
    }
  }, [retry])

  useEffect(() => {
    if (saving || moveFocusIndex.current === null) return
    const index = moveFocusIndex.current
    moveFocusIndex.current = null
    document.getElementById(`${moveControlId}-button-${index}`)?.focus()
  }, [saving, moveFeedback, moveControlId])

  async function saveAndExit(newSections, { removal = '', move, message = '', change } = {}) {
    if (loadState !== 'ready' || savingRef.current) return false
    savingRef.current = true
    setSaving(true)
    setSavedMessage('')
    if (!move) setMoveOptionsIndex(null)
    setMoveFeedback(move ? { index: move.from, message: 'Sparar ny ordning…' } : null)
    if (removal) {
      setRemovalMessage(removal)
      onDeletingChange?.(true)
      if (!cmsObjectSaving) setSections(newSections)
    }
    try {
      setSaveError('')
      const saved = await saveMenu(newSections, { revision: revision.current, change })
      revision.current = saved.revision
      setSections(saved)
      onSaved?.()
      setEditingItem(null)
      setEditingSectionIndex(null)
      setEditingSectionTitle('')
      setSavedMessage(message)
      if (move) {
        setMoveOptionsIndex(null)
        const currentIndex = cmsObjectSaving ? saved.findIndex(section => section.id === change.id) : move.to
        moveFocusIndex.current = currentIndex
        setMoveFeedback({
          index: currentIndex,
          message: `${saved[currentIndex].title} flyttades till plats ${currentIndex + 1} av ${saved.length}.`,
        })
      }
      return true
    } catch (err) {
      console.error('Failed to save menu', err)
      if (removal) setSections(sections)
      if (move) {
        moveFocusIndex.current = move.from
        setMoveFeedback({ index: move.from, message: '' })
      }
      setSaveError(err.message || 'Kunde inte spara. Dina ändringar finns kvar.')
      return false
    } finally {
      savingRef.current = false
      setSaving(false)
      if (removal) {
        setRemovalMessage('')
        onDeletingChange?.(false)
      }
    }
  }

  async function addSection(event) {
    event.preventDefault()
    if (!newSectionTitle.trim() || !confirmDiscardChanges(dirtyTitle)) return
    const newSec = {
      id: newSectionId.current,
      title: newSectionTitle.trim(),
      items: [],
    }
    const updated = [...sections, newSec]
    const didSave = await saveAndExit(updated, {
      message: 'Sektionen har lagts till.',
      change: { path: '/content/menu/sections', id: newSec.id, item: { title: newSec.title }, revision: null },
    })
    if (didSave) {
      setNewSectionTitle('')
      setAddingSection(false)
    }
  }

  function deleteSection(index) {
    if (savingRef.current || !confirmDiscardChanges(dirtyTitle)) return
    if (!window.confirm(`Vill du ta bort sektionen ”${sections[index].title}” och alla rätter i den?`)) return
    const updated = sections.filter((_, sectionIndex) => sectionIndex !== index)
    const { id, revision: sectionRevision, contentsRevision } = sections[index]
    void saveAndExit(updated, {
      removal: 'Tar bort sektionen…', message: 'Sektionen har tagits bort.',
      change: { path: '/content/menu/sections', id, revision: sectionRevision, contentsRevision, remove: true },
    })
  }

  function moveSection(index, direction) {
    const targetIndex = index + direction
    if (targetIndex < 0 || targetIndex >= sections.length || !confirmDiscardChanges(dirtyTitle)) return
    const updated = [...sections]
    const [section] = updated.splice(index, 1)
    updated.splice(targetIndex, 0, section)
    void saveAndExit(updated, {
      move: { from: index, to: targetIndex },
      change: { path: '/content/menu/order', id: section.id, direction, revision: revision.current },
    })
  }

  function updateSectionTitle(index, newTitle) {
    const updated = sections.map(section => ({ ...section, items: [...section.items] }))
    updated[index].title = newTitle
    void saveAndExit(updated, {
      message: 'Sektionsrubriken har sparats.',
      change: { path: '/content/menu/sections', id: sections[index].id, item: { title: newTitle }, revision: sections[index].revision },
    })
  }

  function startEditSectionTitle(index) {
    setMoveOptionsIndex(null)
    setEditingSectionIndex(index)
    setEditingSectionTitle(sections[index]?.title || '')
  }

  function cancelEditSectionTitle() {
    if (!confirmDiscardChanges(dirtyTitle)) return
    setEditingSectionIndex(null)
    setEditingSectionTitle('')
  }

  function saveSectionTitle(index) {
    const title = editingSectionTitle.trim()
    if (!title) return
    updateSectionTitle(index, title)
  }

  function deleteItem(sectionIndex, itemIndex) {
    if (savingRef.current || !confirmDiscardChanges(dirtyTitle)) return
    const item = sections[sectionIndex].items[itemIndex]
    if (!window.confirm(`Vill du ta bort ”${item.name}”?`)) return
    const updated = sections.map(section => ({ ...section, items: [...section.items] }))
    updated[sectionIndex].items.splice(itemIndex, 1)
    void saveAndExit(updated, {
      removal: 'Tar bort rätten…', message: 'Rätten har tagits bort.',
      change: { path: '/content/menu/dishes', id: item.id, revision: item.revision, remove: true },
    })
  }

  function openEditItem(event, sectionIndex, itemIndex, item = null) {
    if (!confirmDiscardChanges(dirtyTitle)) return
    itemTrigger.current = event.currentTarget
    setEditingSectionIndex(null)
    setEditingSectionTitle('')
    const isNew = item === null
    newDishId.current = isNew ? crypto.randomUUID() : null
    const initialData = item || {
      name: '',
      price: '',
      ingredients: '',
      addons: [],
    }

    // Flatten addons for textarea editing
    const addonsText = initialData.addons ? initialData.addons.join('\n') : ''

    const next = {
      sectionIndex,
      itemIndex, // if isNew, this will be strictly undefined or ignored in "save" logic
      isNew,
      ...initialData,
      addonsText,
    }
    initialItem.current = JSON.stringify(next)
    setEditingItem(next)
  }

  function saveItemEdit() {
    const updated = sections.map(section => ({ ...section, items: [...section.items] }))
    const secIdx = editingItem.sectionIndex

    // Convert addons text back to array
    const addonsArray = editingItem.addonsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)

    const newItem = {
      id: editingItem.id || newDishId.current,
      name: editingItem.name,
      price: editingItem.price,
      ingredients: editingItem.ingredients,
      addons: addonsArray.length ? addonsArray : undefined,
    }

    if (editingItem.isNew) {
      updated[secIdx].items.push(newItem)
    } else {
      updated[secIdx].items[editingItem.itemIndex] = newItem
    }

    void saveAndExit(updated, {
      message: 'Rätten har sparats.',
      change: {
        path: '/content/menu/dishes', id: newItem.id,
        item: { ...newItem, sectionId: sections[secIdx].id },
        revision: editingItem.isNew ? null : editingItem.revision,
      },
    })
  }

  if (loadState !== 'ready') return (
    <div className="admin-content-area">
      <CmsPageHeader title="Matmeny" context={pageActions} />
      <p role="status">{loadState === 'error' ? 'Kunde inte ladda matmenyn. Försök igen innan du redigerar.' : 'Laddar matmenyn…'}</p>
      {loadState === 'error' && <button onClick={() => setRetry(n => n + 1)}>Försök igen</button>}
    </div>
  )
  return (
    <fieldset disabled={saving} className="admin-content-area max-width-container menu-editor">
      <CmsPageHeader title="Matmeny" context={pageActions} actions={
        <button type="button" className="btn-secondary cms-list-add" ref={sectionTrigger}
          disabled={editingSectionIndex !== null} onClick={() => {
            newSectionId.current = crypto.randomUUID()
            setSaveError('')
            setAddingSection(true)
          }}>
          <Plus size={16} aria-hidden="true" /> Lägg till sektion
        </button>
      } />
      <p className="cms-content-feedback" role="status">{removalMessage || savedMessage}</p>
      {saveError && !moveFeedback && !editingItem && !addingSection && <p role="alert">{saveError}</p>}
      {sections.map((section, secIdx) => {
        const moveButtonId = `${moveControlId}-button-${secIdx}`
        const moveOptionsId = `${moveControlId}-options-${secIdx}`
        const moveOptionsOpen = moveOptionsIndex === secIdx
        const feedback = moveFeedback?.index === secIdx ? moveFeedback : null
        return (
          <div
            key={section.id ?? secIdx}
            className="manager-card cms-menu-section margin-bottom-xxl padding-none overflow-clip"
          >
            <div className="section-header layout-row-between" onKeyDown={event => {
              if (event.key !== 'Escape' || !moveOptionsOpen || saving) return
              event.preventDefault()
              setMoveOptionsIndex(null)
              document.getElementById(moveButtonId)?.focus()
            }}>
              {!removalMessage && editingSectionIndex === secIdx ? (
                <div className="layout-row-center gap-medium-small cms-section-title-edit">
                  <input
                    value={editingSectionTitle}
                    onChange={(e) => setEditingSectionTitle(e.target.value)}
                    aria-label="Sektionsrubrik"
                    className="section-title-input section-title-input-editing"
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        saveSectionTitle(secIdx)
                      }
                      if (e.key === 'Escape') {
                        e.preventDefault()
                        cancelEditSectionTitle()
                      }
                    }}
                  />
                  <CmsSaveButton
                    onClick={() => saveSectionTitle(secIdx)}
                    disabled={!editingSectionTitle.trim()}
                  />
                  <button
                    onClick={cancelEditSectionTitle}
                    className="btn-secondary small danger"
                  >
                    Avbryt
                  </button>
                </div>
              ) : (
                <h2 className="margin-none font-title">{section.title}</h2>
              )}

              <div className="section-header-actions">
                <button aria-label={`Redigera sektionsrubrik: ${section.title}`}
                  onClick={() => startEditSectionTitle(secIdx)}
                  className="btn-icon"
                  title="Redigera sektionsrubrik"
                  disabled={editingSectionIndex !== null}
                >
                  <Edit2 size={16} aria-hidden="true" />
                </button>
                {onObjectHistory && <button type="button" aria-label={`Historik för sektion ${section.title}`}
                  onClick={event => onObjectHistory(section, 'sections', event.currentTarget)}
                  className="btn-icon" title="Historik">
                  <History size={16} aria-hidden="true" />
                </button>}
                <button aria-label={`Ta bort sektion: ${section.title}`}
                  onClick={() => deleteSection(secIdx)}
                  className="btn-icon text-alert"
                >
                  <Trash2 size={18} aria-hidden="true" />
                </button>
                {(sections.length > 1 || !isCms) && <button
                  type="button"
                  id={moveButtonId}
                  className={isCms ? 'btn-icon cms-move-section' : 'btn-secondary'}
                  aria-label={`Flytta sektion: ${section.title}`}
                  title="Flytta sektion"
                  aria-expanded={moveOptionsOpen}
                  aria-controls={moveOptionsId}
                  disabled={sections.length < 2 || editingSectionIndex !== null}
                  onClick={() => setMoveOptionsIndex(moveOptionsOpen ? null : secIdx)}
                >
                  {isCms ? <ArrowUpDown size={16} aria-hidden="true" /> : 'Flytta sektion'}
                </button>}
              </div>
              <div id={moveOptionsId} className="section-move-options" hidden={!moveOptionsOpen}
                role="group" aria-labelledby={moveButtonId}>
                <span>Plats {secIdx + 1} av {sections.length}</span>
                <button type="button" className="btn-secondary"
                  onClick={() => moveSection(secIdx, -1)} disabled={secIdx === 0}>
                  Flytta upp
                </button>
                <button type="button" className="btn-secondary"
                  onClick={() => moveSection(secIdx, 1)} disabled={secIdx === sections.length - 1}>
                  Flytta ned
                </button>
              </div>
            </div>
            <div className="section-move-status" role="status">{feedback?.message}</div>
            {feedback && saveError && <p className="section-move-error" role="alert">{saveError}</p>}

            <div className="cms-menu-dishes">
              <ul className="cms-dish-list" role="list">
              {section.items.map((item, itemIdx) => (
                <li key={item.id ?? itemIdx} className="menu-item-row">
                  <div className="flex-grow-1 cms-dish-content">
                    <div className="menu-item-name">
                      <span className="text-color-white">{item.name}</span>{' '}
                      <span className={`text-color-brand ${isCms ? 'cms-dish-price' : 'margin-left-small'}`}>
                        {item.price}
                      </span>
                    </div>
                    {item.ingredients && (
                      <div className="menu-item-desc text-color-muted">
                        {item.ingredients}
                      </div>
                    )}
                    {item.addons &&
                      item.addons.map((add, ai) => (
                        <div key={ai} className="menu-item-addon">
                          + {add}
                        </div>
                      ))}
                  </div>

                  <div className="cms-dish-actions">
                    <button aria-label={`Redigera rätt ${item.name}`}
                      onClick={event => openEditItem(event, secIdx, itemIdx, item)}
                      className="btn-secondary cms-table-edit"
                      title="Redigera"
                    >
                      <Edit2 size={16} aria-hidden="true" /> <span>Redigera</span>
                    </button>
                    {onObjectHistory && <button type="button" aria-label={`Historik för rätt ${item.name}`}
                      onClick={event => onObjectHistory(item, 'dishes', event.currentTarget)}
                      className="btn-icon" title="Historik">
                      <History size={16} aria-hidden="true" />
                    </button>}
                    <button aria-label={`Ta bort rätt ${item.name}`}
                      onClick={() => deleteItem(secIdx, itemIdx)}
                      className="btn-icon text-alert"
                      title="Ta bort"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </li>
              ))}
              </ul>

              <div className="cms-menu-section-footer">
                <button
                  onClick={event => openEditItem(event, secIdx)}
                  className="btn-secondary cms-list-add"
                >
                  <Plus size={16} aria-hidden="true" /> Lägg till rätt
                </button>
              </div>
            </div>
          </div>
        )
      })}

      {addingSection && <CmsDialog titleId="new-section-title" opener={sectionTrigger.current}
        onClose={closeSection} busy={saving} paused={paused}>
        <form className="manager-card modal-content cms-editor-card cms-dish-editor" onSubmit={addSection}>
          <h2 id="new-section-title">Lägg till sektion</h2>
          <label className="form-label" htmlFor="new-section-name">Sektionsrubrik</label>
          <input required autoFocus id="new-section-name" className="form-control"
            value={newSectionTitle} onChange={event => setNewSectionTitle(event.target.value)} />
          {saveError && <p role="alert">{saveError}</p>}
          <div className="cms-form-actions">
            <button type="button" className="btn-secondary" disabled={saving} onClick={closeSection}>Avbryt</button>
            <CmsSaveButton saving={saving} disabled={!newSectionTitle.trim()} />
          </div>
        </form>
      </CmsDialog>}

      {editingItem && (
        <CmsDialog titleId="dish-editor-title" onClose={closeItem}
          opener={itemTrigger.current} busy={saving} paused={paused}>
          <div className="manager-card modal-content cms-editor-card cms-dish-editor">
            <div className="layout-row-between editor-header cms-editor-header">
              <h2 id="dish-editor-title" className="margin-none">
                {editingItem.isNew ? 'Lägg till rätt' : 'Redigera rätt'}
              </h2>
              <button type="button" aria-label="Stäng" disabled={saving}
                onClick={closeItem}
                className="btn-icon"
              >
                <X size={24} />
              </button>
            </div>

            {saveError && <p role="alert">{saveError}</p>}
            <form onSubmit={event => { event.preventDefault(); saveItemEdit() }}>
              <div className="grid-gap-regular">
                <div>
                  <label className="form-label" htmlFor="foodmenumanager-field-1">Maträtt</label>
                  <input id="foodmenumanager-field-1"
                    value={editingItem.name}
                    onChange={(e) =>
                      setEditingItem({ ...editingItem, name: e.target.value })
                    }
                    className="form-control"
                    placeholder="T.ex. Toast Skagen"
                  />
                </div>
                <div>
                  <label className="form-label" htmlFor="foodmenumanager-field-2">Pris</label>
                  <input id="foodmenumanager-field-2"
                    value={editingItem.price}
                    onChange={(e) =>
                      setEditingItem({ ...editingItem, price: e.target.value })
                    }
                    className="form-control"
                    placeholder="T.ex. 145kr"
                  />
                </div>
                <div>
                  <label className="form-label" htmlFor="foodmenumanager-field-3">Ingredienser / Beskrivning</label>
                  <textarea id="foodmenumanager-field-3"
                    value={editingItem.ingredients}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        ingredients: e.target.value,
                      })
                    }
                    className="form-control"
                    rows={3}
                    placeholder="räkor - majjo - dill..."
                  />
                </div>
                <div>
                  <label className="form-label" htmlFor="foodmenumanager-field-4">Tillval (ett per rad)</label>
                  <textarea id="foodmenumanager-field-4"
                    value={editingItem.addonsText}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        addonsText: e.target.value,
                      })
                    }
                    className="form-control monospace"
                    rows={3}
                    placeholder="Extra sås 20kr&#10;Glutenfritt bröd 10kr"
                  />
                </div>
              </div>

              <div className="cms-form-actions layout-flex gap-medium-small margin-top-large justify-content-end">
                <button type="button" disabled={saving}
                  onClick={closeItem}
                  className="btn-secondary"
                >
                  Avbryt
                </button>
                <CmsSaveButton saving={saving} />
              </div>
            </form>
          </div>
        </CmsDialog>
      )}
    </fieldset>
  )
}
