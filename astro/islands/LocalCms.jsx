import { useState, useEffect, useRef, useCallback, lazy, Suspense } from 'react'
import { Wine, Utensils, Clock3, Contact, Newspaper, CalendarDays, LogOut, Menu, Ellipsis, ArrowUpRight, CircleCheck, X } from 'lucide-react'
import FoodMenuManager from '../../src/components/admin/FoodMenuManager'
import HoursManager from '../../src/components/admin/HoursManager'
import ContactManager from './ContactManager'
import CmsHistoryDialog from '../../src/components/admin/CmsHistoryDialog'
import { CmsPageHeaderEnvironment } from '../../src/components/admin/CmsPageHeader'
import { confirmDiscardChanges } from '../../src/hooks/useCmsUnsavedChanges'
import BottleManager from '../../src/components/admin/BottleManager'
import { cmsObjectSaving, cmsPublicationLockEvent, localCmsRequest } from '../../src/utils/localCmsData'

const frontendPreview = import.meta.env.DASHBOARD_FRONTEND_PREVIEW

const NewsManager = lazy(() => import('../../src/components/admin/NewsManager'))
const TastingManager = lazy(() => import('../../src/components/admin/TastingManager'))
const sections = {
  bottles: { label: 'Dryckeslista', Icon: Wine, publicUrl: '/dryck' },
  menu: { label: 'Matmeny', Icon: Utensils, publicUrl: '/meny' },
  hours: { label: 'Öppettider', Icon: Clock3, publicUrl: '/#findus' },
  contact: { label: 'Kontaktuppgifter', Icon: Contact, publicUrl: '/#findus' },
  news: { label: 'Aktuellt', Icon: Newspaper, publicUrl: '/aktuellt' },
  tastings: { label: 'Provningar', Icon: CalendarDays, publicUrl: '/dryckesprovningar' },
}
export default function LocalCms({ page = 'bottles', hosted = false, testMode = false }) {
  const [session, setSession] = useState(false)
  const [checkingSession, setCheckingSession] = useState(true)
  const [status, setStatus] = useState(null)
  const [checkingStatus, setCheckingStatus] = useState(!cmsObjectSaving)
  const [statusUnavailable, setStatusUnavailable] = useState(false)
  const statusRequest = useRef(0)
  const refreshTimer = useRef(null)
  const publicationChannel = useRef(null)
  const publicationStatus = useRef(null)
  const [publicationError, setPublicationError] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [version, setVersion] = useState(0)
  const [history, setHistory] = useState(null)
  const [restoreStatus, setRestoreStatus] = useState('')
  const [deleted, setDeleted] = useState(null)
  const [restoringId, setRestoringId] = useState(null)
  const [deletingContent, setDeletingContent] = useState(false)
  const [savingContent, setSavingContent] = useState(false)
  const [keyboardOpen, setKeyboardOpen] = useState(false)
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)
  const [navOpen, setNavOpen] = useState(false)
  const navToggle = useRef(null)
  const workspace = useRef(null)
  const historyTrigger = useRef(null)
  const deletedDialog = useRef(null)
  const sectionActionsToggle = useRef(null)
  const sectionActions = useRef(null)
  const [sectionActionsOpen, setSectionActionsOpen] = useState(false)
  const publicationInProgress = publishing || !!status?.running
  const refresh = useCallback(async () => {
    if (cmsObjectSaving) return
    clearTimeout(refreshTimer.current)
    const request = ++statusRequest.current
    setCheckingStatus(true)
    try {
      const current = await localCmsRequest('/publication')
      if (typeof current?.pending !== 'boolean') throw new Error('Ogiltig publiceringsstatus.')
      if (request !== statusRequest.current) return
      setStatus(current)
      setStatusUnavailable(false)
      if (current.running || current.lastError || (current.requestedCommit && current.requestedCommit === current.publishedCommit)) {
        setPublicationError('')
      }
    } catch {
      if (request === statusRequest.current) setStatusUnavailable(true)
    } finally {
      if (request === statusRequest.current) setCheckingStatus(false)
    }
  }, [])
  useEffect(() => {
    if (!sectionActionsOpen) return
    const closeOutside = event => {
      if (!sectionActions.current?.contains(event.target)) setSectionActionsOpen(false)
    }
    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [sectionActionsOpen])
  useEffect(() => {
    const mobile = window.matchMedia('(max-width: 900px)')
    let lastFocused = document.activeElement
    const onFocus = event => { if (event.target !== document.body) lastFocused = event.target }
    const onBreakpoint = () => {
      const focused = document.activeElement === document.body ? lastFocused : document.activeElement
      setNavOpen(false)
      if (mobile.matches && focused?.closest('#cms-sidebar-panel')) navToggle.current?.focus()
      else if (!mobile.matches && focused === navToggle.current) document.querySelector('#cms-sidebar-panel a')?.focus()
    }
    document.addEventListener('focusin', onFocus)
    mobile.addEventListener('change', onBreakpoint)
    return () => {
      document.removeEventListener('focusin', onFocus)
      mobile.removeEventListener('change', onBreakpoint)
    }
  }, [])
  useEffect(() => {
    localCmsRequest('/session')
      .then(() => { setSession(true); void refresh() })
      .catch(() => {})
      .finally(() => setCheckingSession(false))
  }, [refresh])
  const refreshAfterSave = useCallback(() => {
    if (cmsObjectSaving) return
    ++statusRequest.current
    clearTimeout(refreshTimer.current)
    setCheckingStatus(true)
    refreshTimer.current = setTimeout(refresh, 200)
  }, [refresh])

  useEffect(() => () => clearTimeout(refreshTimer.current), [])

  useEffect(() => {
    if (!session || cmsObjectSaving) return
    function markPublishing() {
      ++statusRequest.current
      clearTimeout(refreshTimer.current)
      setCheckingStatus(false)
      setStatus(current => ({ ...current, running: true }))
    }
    const onBlocked = () => { markPublishing(); void refresh() }
    const onVisible = () => { if (!document.hidden) void refresh() }
    const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('august-cms-publication') : null
    if (channel) {
      channel.onmessage = event => {
        if (event.data === 'starting') markPublishing()
        if (event.data === 'check') void refresh()
      }
      publicationChannel.current = channel
    }
    window.addEventListener(cmsPublicationLockEvent, onBlocked)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      publicationChannel.current = null
      channel?.close()
      window.removeEventListener(cmsPublicationLockEvent, onBlocked)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [session, refresh])

  useEffect(() => {
    if (!session || !status?.running || publishing || checkingStatus) return
    const timer = setTimeout(() => { if (!document.hidden) void refresh() }, 5000)
    return () => clearTimeout(timer)
  }, [session, status?.running, publishing, checkingStatus, refresh])

  useEffect(() => {
    if (!publicationInProgress) return
    const focused = document.activeElement
    if (focused === document.body || focused?.closest('.cms-workspace-scroll, .cms-publish-button')) {
      publicationStatus.current?.focus({ preventScroll: true })
    }
  }, [publicationInProgress])

  useEffect(() => {
    if (!session || !window.visualViewport) return
    const viewport = window.visualViewport
    function update() {
      const field = document.activeElement?.matches('input:not([type="checkbox"]):not([type="radio"]), textarea, [contenteditable="true"]')
      setKeyboardOpen(field && Math.abs(viewport.scale - 1) < 0.05 && window.innerHeight - viewport.height > 100)
    }
    viewport.addEventListener('resize', update)
    document.addEventListener('focusin', update)
    return () => {
      viewport.removeEventListener('resize', update)
      document.removeEventListener('focusin', update)
    }
  }, [session])
  const deletedDialogOpen = deleted !== null
  useEffect(() => {
    if (!restoreStatus) return
    const timer = setTimeout(() => setRestoreStatus(''), 6000)
    return () => clearTimeout(timer)
  }, [restoreStatus])
  useEffect(() => {
    if (!deletedDialogOpen || publicationInProgress) return
    const modal = deletedDialog.current
    modal.showModal()
    return () => {
      modal.close()
      const opener = sectionActionsToggle.current || workspace.current
      opener?.focus()
    }
  }, [deletedDialogOpen, publicationInProgress])
  async function open() {
    setError(''); setBusy(true)
    try { await localCmsRequest('/session', { method: 'POST', body: {} }); setSession(true); void refresh() }
    catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }
  async function publish() {
    if (busy || savingContent || deletingContent || hasUnsavedChanges || publicationInProgress) return
    publicationChannel.current?.postMessage('starting')
    setPublicationError(''); setPublishing(true)
    const previousRequest = statusRequest.current
    try {
      const result = await localCmsRequest('/publish', { method: 'POST', body: {} })
      const refreshStarted = previousRequest !== statusRequest.current
      ++statusRequest.current
      setStatus(result)
      setCheckingStatus(false)
      setStatusUnavailable(false)
      if (refreshStarted) void refresh()
    } catch {
      setPublicationError(hosted
        ? 'Publiceringen kunde inte bekräftas.'
        : 'Publiceringen misslyckades.')
      await refresh()
    } finally {
      setPublishing(false)
      publicationChannel.current?.postMessage('check')
    }
  }
  async function openObjectHistory(path, item, objectType, opener) {
    if (deletingContent) return
    historyTrigger.current = opener
    setError('')
    try {
      const entries = await localCmsRequest(path + '/history')
      setHistory({ item, path, objectType, entries })
    } catch (err) { setError(err.message) }
  }
  function showHistory(item, opener) {
    return openObjectHistory(`/items/${item.id}`, item, 'bottles', opener)
  }
  function showEditorialHistory(item, opener) {
    return openObjectHistory(`/content/${page}/${item.id}`, { namn: item.title }, page, opener)
  }
  function showMenuHistory(item, kind, opener) {
    return openObjectHistory(`/content/menu/${kind}/${item.id}`,
      { namn: item.title ?? item.name }, kind === 'sections' ? 'menu' : 'dishes', opener)
  }
  async function showDocumentHistory() {
    setSectionActionsOpen(false)
    historyTrigger.current = sectionActionsToggle.current
    historyTrigger.current?.focus()
    setError('')
    try {
      const entries = await localCmsRequest(`/content/${page}/history`)
      setHistory({ document: page, item: { namn: sections[page].label }, entries })
    } catch (err) { setError(err.message) }
  }
  async function showDeleted() {
    setSectionActionsOpen(false)
    sectionActionsToggle.current?.focus()
    setError('')
    try { setDeleted(await localCmsRequest('/items/deleted')) }
    catch (err) { setError(err.message) }
  }
  async function restoreDeleted(item) {
    if (busy || !confirmDiscardChanges(hasUnsavedChanges)) return
    setError('')
    setRestoringId(item.id)
    setBusy(true)
    try {
      await localCmsRequest(`/items/${item.id}/restore`, { method: 'POST', body: { commit: item.restoreCommit, revision: null } })
      setDeleted(previous => previous?.filter(bottle => bottle.id !== item.id))
      setVersion(value => value + 1)
      refreshAfterSave()
    } catch (err) {
      setError(err.message)
    } finally {
      setRestoringId(null)
      setBusy(false)
    }
  }
  async function restore(commit, revision) {
    if (busy || !confirmDiscardChanges(hasUnsavedChanges)) return
    setRestoreStatus('')
    setBusy(true)
    try {
      const path = history.path || `/content/${history.document}`
      await localCmsRequest(path + '/restore', { method: 'POST', body: { commit, revision } })
      setHistory(null)
      setVersion(value => value + 1)
      setRestoreStatus('Versionen har återställts.')
      refreshAfterSave()
    } catch (err) {
      return err.message
    } finally {
      setBusy(false)
    }
  }
  if (!session) return <main className="admin-login-wrapper cms-admin">
    <div className="login-box">
      <h1>{frontendPreview ? 'Förhandsvisning av dashboarden' : hosted ? 'Innehållsredigering – beta' : 'Lokal innehållsredigering'}</h1>
      {checkingSession ? <p role="status">Kontrollerar redigeringssessionen…</p> : <>
        <p>{frontendPreview ? 'Prova redigering med exempeldata. Ändringar sparas i den här webbläsaren.' : hosted ? 'Redigera och publicera i den skyddade testmiljön.' : 'Redigera och publicera på den här datorn. Ingen databas eller produktionsmiljö används.'}</p>
        {!frontendPreview && <p>{hosted ? 'Sparade ändringar publiceras först när du väljer Publicera.' : 'Detta är ett lokalt testläge, inte en inloggning för extern åtkomst.'}</p>}
        <button className="btn-gold" onClick={open} disabled={busy}>{frontendPreview ? 'Öppna förhandsvisningen' : hosted ? 'Öppna redigering' : 'Öppna lokal redigering'}</button>
        {error && <p role="alert">{error}</p>}
      </>}
    </div>
  </main>
  const writeInProgress = savingContent || deletingContent || busy
  const publicationProblem = statusUnavailable ? 'Kunde inte kontrollera status.' : status?.lastError || publicationError
  const count = status?.pendingCount
  const pendingMessage = count === 1 ? '1 opublicerad ändring'
    : count > 1 ? `${count} opublicerade ändringar` : 'Opublicerade ändringar'
  const saveMessage = writeInProgress ? 'Sparar…' : hasUnsavedChanges ? 'Du har osparade ändringar.' : ''
  let publicationTone = 'working'
  let publicationMessage
  let supportingMessage
  if (publicationProblem) {
    publicationTone = 'error'
    publicationMessage = publicationProblem
    supportingMessage = saveMessage || (!statusUnavailable && status?.pending ? pendingMessage : '')
  } else if (publicationInProgress) {
    publicationTone = 'publishing'
    publicationMessage = 'Publicerar'
    supportingMessage = 'Redigeringen är pausad.'
  } else if (saveMessage) {
    publicationMessage = saveMessage
    if (!writeInProgress && status?.pending) supportingMessage = pendingMessage
  } else if (!status || (checkingStatus && !status.pending)) {
    publicationMessage = 'Kontrollerar status…'
  } else if (status.pending) {
    publicationMessage = pendingMessage
  } else {
    publicationTone = 'published'
    publicationMessage = hosted ? 'Webbplatsen är uppdaterad.' : 'Den lokala förhandsvisningen är uppdaterad.'
  }

  const publishLabel = hosted ? 'Publicera ändringar' : 'Publicera lokalt'
  const actionLabel = statusUnavailable ? 'Kontrollera status'
    : publicationProblem && status?.pending && !publicationInProgress ? 'Försök igen' : publishLabel

  const publicLink = <a className="cms-public-link" href={(hosted ? '' : 'http://127.0.0.1:4322') + sections[page].publicUrl} target="_blank" rel="noreferrer">
    {page === 'bottles' ? 'Visa katalogen' : 'Visa publicerad sida'} <ArrowUpRight size={14} aria-hidden="true" />
  </a>
  const showPageActions = !cmsObjectSaving || ['bottles', 'hours', 'contact'].includes(page)
  const pageActions = showPageActions && <div ref={sectionActions} className="cms-section-page-actions"
    onBlur={event => {
      if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setSectionActionsOpen(false)
    }}
    onKeyDown={event => {
      if (event.key !== 'Escape' || !sectionActionsOpen) return
      setSectionActionsOpen(false)
      sectionActionsToggle.current?.focus()
    }}>
    <button type="button" className="btn-icon cms-section-page-toggle" ref={sectionActionsToggle}
      aria-label={page === 'bottles' ? 'Fler åtgärder för dryckeslistan' : `Fler åtgärder för ${sections[page].label.toLowerCase()}`} aria-expanded={sectionActionsOpen} aria-controls="cms-section-page-actions"
      onClick={() => setSectionActionsOpen(value => !value)}>
      <Ellipsis size={22} aria-hidden="true" />
    </button>
    <div id="cms-section-page-actions" className="cms-section-action-panel" hidden={!sectionActionsOpen}>
      {!frontendPreview && publicLink}
      {page === 'bottles'
        ? <button type="button" className="cms-context-button" onClick={showDeleted}
            disabled={busy || savingContent || deletingContent}>Borttagna flaskor</button>
        : <button type="button" className="cms-context-button" onClick={showDocumentHistory}
            disabled={busy || savingContent || deletingContent}>Historik</button>}
    </div>
  </div>

  return <CmsPageHeaderEnvironment testMode={testMode || frontendPreview}><div className="admin-layout cms-admin" data-object-saving={cmsObjectSaving || undefined}
    data-keyboard-open={keyboardOpen || undefined} data-publication-lock={publicationInProgress || undefined}>
    <aside className="admin-sidebar" onKeyDown={event => {
      if (event.key === 'Escape' && navOpen) {
        setNavOpen(false)
        navToggle.current?.focus()
      }
    }}>
      <div className="sidebar-header cms-sidebar-header">
        <div className="sidebar-brand">August Bistro</div>
        <button type="button" className="cms-nav-toggle" ref={navToggle}
          aria-expanded={navOpen} aria-controls="cms-sidebar-panel"
          aria-label="Meny för administration"
          onClick={() => setNavOpen(value => !value)}>
          <Menu size={18} aria-hidden="true" /> Meny
        </button>
      </div>
      <div id="cms-sidebar-panel" className={`sidebar-panel${navOpen ? ' is-open' : ''}`}>
      <nav className="sidebar-nav" aria-label="Administration">
        {Object.entries(sections).map(([key, { label, Icon }]) => (
          <a key={key} className={`nav-item${page === key ? ' active' : ''}`} href={`/ab-admin-portal/${key}`}
            aria-current={page === key ? 'page' : undefined}>
            <Icon size={18} aria-hidden="true" /> {label}
          </a>
        ))}
      </nav>
      <div className="sidebar-footer"><button className="logout-btn-full" onClick={async () => {
        if (!confirmDiscardChanges(hasUnsavedChanges)) return
        try { await localCmsRequest('/session', { method: 'DELETE' }); setSession(false); setNavOpen(false); setStatus(null); setPublicationError('') }
        catch (err) { if (err.status === 401) setSession(false); else setError(err.message) }
      }}><LogOut size={16} /> {hosted ? 'Stäng redigering' : 'Stäng lokal session'}</button></div>
      </div>
    </aside>
    <main className="admin-content-area">
      <div className="cms-workspace-scroll" ref={workspace} tabIndex={-1} inert={publicationInProgress || (!status && checkingStatus)}>
        {error && !history && !deleted && <p role="alert">{error}</p>}
        <p className="cms-content-feedback" role="status">{restoreStatus}</p>
        {page === 'bottles' && <BottleManager key={version} workspace pageActions={pageActions}
          onSaved={refreshAfterSave} onSavingChange={setSavingContent} onHistory={showHistory} onDeletingChange={setDeletingContent} onDirtyChange={setHasUnsavedChanges} />}
        {page === 'menu' && <FoodMenuManager key={version} workspace paused={publicationInProgress} pageActions={pageActions}
          onObjectHistory={cmsObjectSaving ? showMenuHistory : undefined} onSaved={refreshAfterSave} onSavingChange={setSavingContent}
          onDeletingChange={setDeletingContent} onDirtyChange={setHasUnsavedChanges} />}
        {page === 'hours' && <HoursManager key={version} pageActions={pageActions} onSaved={refreshAfterSave} onSavingChange={setSavingContent} onDirtyChange={setHasUnsavedChanges} />}
        {page === 'contact' && <ContactManager key={version} pageActions={pageActions} onSaved={refreshAfterSave} onSavingChange={setSavingContent} onDirtyChange={setHasUnsavedChanges} />}
        <Suspense fallback={<p role="status">Laddar redigeraren…</p>}>
          {page === 'news' && <NewsManager key={version} pageActions={pageActions} onObjectHistory={cmsObjectSaving ? showEditorialHistory : undefined} onSaved={refreshAfterSave} onSavingChange={setSavingContent}
            onDeletingChange={setDeletingContent} onDirtyChange={setHasUnsavedChanges} />}
          {page === 'tastings' && <TastingManager key={version} pageActions={pageActions} onObjectHistory={cmsObjectSaving ? showEditorialHistory : undefined} onSaved={refreshAfterSave} onSavingChange={setSavingContent}
            onDeletingChange={setDeletingContent} onDirtyChange={setHasUnsavedChanges} />}
        </Suspense>
        {history && <CmsHistoryDialog paused={publicationInProgress} history={history} opener={historyTrigger.current} busy={busy}
          onClose={() => setHistory(null)} onRestore={restore} />}
        {deleted && <dialog ref={deletedDialog} className="bottle-editor-dialog deleted-bottles-dialog"
          onCancel={event => { event.preventDefault(); if (!busy) setDeleted(null) }}
          aria-labelledby="deleted-title" aria-describedby="deleted-description">
          <div className="manager-card deleted-bottles-panel">
            <div className="deleted-bottles-header">
              <div>
                <h2 id="deleted-title">Borttagna flaskor</h2>
                <p id="deleted-description">Återställ en flaska till dryckeslistan i dashboarden.{!cmsObjectSaving && ' Publicera sedan ändringen.'}</p>
              </div>
              <button type="button" className="btn-icon deleted-bottles-close" aria-label="Stäng borttagna flaskor"
                disabled={busy} onClick={() => setDeleted(null)}>
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            {error && <p className="deleted-bottles-message" role="alert">{error}</p>}
            {deleted.length === 0 ? <p className="deleted-bottles-message">Inga borttagna flaskor.</p> :
              <ul className="deleted-bottles-list" role="list">
                {deleted.map(item => <li key={item.id}>
                  <div>
                    <p className="deleted-bottle-name">{item.name}</p>
                    <p className="deleted-bottle-meta">
                      {item.category === 'rum' ? 'Rom' : 'Whiskey'} · <time dateTime={item.deletedAt}>{new Date(item.deletedAt).toLocaleString('sv-SE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Stockholm' })}</time>
                    </p>
                  </div>
                  <button type="button" className="btn-secondary deleted-bottle-restore" disabled={busy}
                    aria-busy={restoringId === item.id} onClick={() => restoreDeleted(item)}>
                    {restoringId === item.id ? 'Återställer…' : 'Återställ flaska'}
                  </button>
                </li>)}
              </ul>}
          </div>
        </dialog>}
      </div>
      {!cmsObjectSaving && <footer className="cms-publication-bar" aria-label="Publicering">
        <div className="cms-publication-details" id="cms-publication-details" role="status" aria-atomic="true">
          <p ref={publicationStatus} tabIndex={-1} id="cms-publication-state" className="cms-publication-state" data-state={publicationTone}>
            {publicationTone === 'published' ? <span className="cms-publication-confirmed">
              <CircleCheck size={16} aria-hidden="true" /> {publicationMessage}
            </span> : publicationTone === 'publishing'
              ? <>{publicationMessage}<span className="cms-publication-dots">…</span></>
              : publicationMessage}
          </p>
          {supportingMessage && <p className="cms-publication-note">{supportingMessage}</p>}
        </div>
        <button type="button" className="btn-primary cms-publish-button"
          onClick={statusUnavailable ? refresh : publish} aria-describedby="cms-publication-details"
          disabled={writeInProgress || (statusUnavailable ? checkingStatus : publicationInProgress || hasUnsavedChanges || !status?.pending)}>
          {actionLabel}
        </button>
      </footer>}
    </main>
  </div></CmsPageHeaderEnvironment>
}
