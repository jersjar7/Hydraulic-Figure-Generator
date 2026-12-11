import { ArrowDown, ArrowUp, Files, FileOutput, MoreHorizontal, PanelLeftClose, Plus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { MapAnnotation, ReportFigureArtifact } from '../../core/types'
import { SavedFiguresWordDialog } from './SavedFiguresWordDialog'
import { duplicateSavedFigureMarkup, readSavedFigureMarkup } from './savedFigureMarkup'
import { useHydraulicProjectWorkspace } from './useHydraulicProjectWorkspace'
import type { ReportFigureSaveController } from './useReportFigureSave'

export type SavedFiguresTools = {
  actions: ReportFigureSaveController
  onPasteMarkup?(items: MapAnnotation[]): void
  onReconnect?(files: File[]): void | Promise<void>
}

type Props = SavedFiguresTools & {
  id: string
  onClose(): void
  onProjectData?(): void
}

export function SavedFiguresRail({
  actions, onPasteMarkup, onReconnect, onClose, onProjectData, id,
}: Props) {
  const {
    activeFigureId, projectSession, reportAssembly, openReportFigureDraft, savedFigureDrafts,
    forgetFigureDraft, markupClipboard, setMarkupClipboard,
  } = useHydraulicProjectWorkspace()
  const figures = reportAssembly.document.groups.find(({ workspaceId }) => workspaceId === activeFigureId)?.figures ?? []
  const clipboard = markupClipboard?.workspaceId === activeFigureId ? markupClipboard : undefined
  const [optionsId, setOptionsId] = useState('')
  const [opening, setOpening] = useState('')
  const [dragging, setDragging] = useState('')
  const [dropTarget, setDropTarget] = useState('')
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [wordOpen, setWordOpen] = useState(false)
  const [confirmRemove, setConfirmRemove] = useState('')
  const pending = useRef<AbortController | null>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const reconnect = useRef<HTMLInputElement>(null)
  const missingFiles = onReconnect ? projectSession.missingInputReferences.flatMap((source) =>
    [source.geometryFileName, source.datasetFileName].filter(Boolean)) : []
  const busy = Boolean(opening) || actions.saving
  useEffect(() => {
    closeButton.current?.focus()
    return () => pending.current?.abort()
  }, [])

  const open = async (figure: ReportFigureArtifact) => {
    if (pending.current || busy || actions.target?.id === figure.id) return
    const controller = new AbortController()
    pending.current = controller
    setOpening(figure.id)
    setError('')
    try {
      await openReportFigureDraft(figure, controller.signal)
      if (window.matchMedia?.('(max-width: 1100px)').matches) onClose()
    } catch (caught) {
      if (!controller.signal.aborted) setError(caught instanceof Error ? caught.message : String(caught))
    } finally {
      pending.current = null
      if (!controller.signal.aborted) setOpening('')
    }
  }

  const copy = async (figure: ReportFigureArtifact) => {
    if (pending.current) return
    const controller = new AbortController()
    pending.current = controller
    setError('')
    try {
      const copied = await readSavedFigureMarkup(figure)
      if (controller.signal.aborted) return
      if (!copied.items.length) {
        setStatus(`“${figure.title}” has no saved markup.`)
        return
      }
      setMarkupClipboard(copied)
      setStatus(`Copied markup from “${figure.title}”.`)
      setOptionsId('')
    } catch (caught) {
      if (!controller.signal.aborted) setError(caught instanceof Error ? caught.message : String(caught))
    } finally {
      pending.current = null
    }
  }

  const remove = (figure: ReportFigureArtifact) => {
    forgetFigureDraft(figure.id)
    reportAssembly.removeFigure(figure.id)
    setOptionsId('')
    setConfirmRemove('')
    setStatus(`Removed “${figure.title}”.`)
  }

  return (
    <aside className="sidebar left-sidebar saved-figures-rail is-mobile-open" id={id} aria-label="Saved figures"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !wordOpen) {
          event.stopPropagation()
          onClose()
        }
      }}>
      <header className="saved-figures-heading">
        <div><h2>Saved figures <span>{figures.length}</span></h2><small>This workspace</small></div>
        <button className="icon-button" type="button" onClick={onClose} ref={closeButton}
          aria-label="Hide saved figures"><PanelLeftClose size={17} /></button>
      </header>
      <div className="saved-figures-actions">
        {actions.target ? <>
          <p className="saved-figures-editing">Editing <strong>{actions.target.title}</strong></p>
          <button type="button" className="button primary compact" disabled={busy || !actions.canExport}
            onClick={() => { void actions.save('update') }}>Update saved figure</button>
          <button type="button" className="button secondary compact" disabled={busy || !actions.canExport}
            onClick={() => { void actions.save('new') }}>Save as new figure</button>
          <button type="button" className="button ghost compact" disabled={busy}
            onClick={actions.cancelEdit}>Return to working figure</button>
        </> : <button type="button" className="button primary compact" disabled={busy || !actions.canExport}
          onClick={() => { void actions.save('new') }}><Plus size={15} /> Add current figure</button>}
        {!actions.canExport && <p className="field-help">Generate a figure to {actions.target ? 'update this setup' : 'save its setup'}.</p>}
        {onProjectData && <button type="button" className="button secondary compact" onClick={onProjectData}>Open project data</button>}
        {missingFiles.length > 0 && <div className="saved-figures-missing">
          <input ref={reconnect} type="file" accept=".h5" multiple hidden aria-label="Reconnect saved SMS files"
            onChange={(event) => {
              const files = Array.from(event.currentTarget.files ?? [])
              event.currentTarget.value = ''
              if (!files.length || !onReconnect) return
              setError('')
              void Promise.resolve(onReconnect(files)).catch((caught: unknown) => {
                setError(caught instanceof Error ? caught.message : String(caught))
              })
            }} />
          <button type="button" className="button secondary compact" onClick={() => reconnect.current?.click()}>Reconnect SMS files</button>
          <ul>{[...new Set(missingFiles)].map((name) => <li key={name}>{name}</li>)}</ul>
        </div>}
        {clipboard && <div className="saved-figures-clipboard">
          <button className="button secondary compact" type="button" disabled={!onPasteMarkup || busy}
            onClick={() => {
              onPasteMarkup?.(duplicateSavedFigureMarkup(clipboard.items))
              setStatus(`Pasted ${clipboard.items.length} markup items. Undo is available on the canvas.`)
            }}><Files size={14} /> Paste markup ({clipboard.items.length})</button>
          <p className="field-help">From {clipboard.title}. {clipboard.space === 'map'
            ? 'Keeps map locations.' : 'Keeps page positions. Check placement on a different chart.'}</p>
        </div>}
        {(busy || status || actions.status) && <p className="saved-figures-status" role="status">
          {opening ? 'Opening figure…' : actions.saving ? 'Saving figure…' : status || actions.status}
        </p>}
        {(error || actions.error) && <p className="report-figure-export-error" role="alert">{error || actions.error}</p>}
      </div>
      <ol className="saved-figures-list" aria-label="Figures in this workspace">
        {figures.map((figure, index) => {
          const active = actions.target?.id === figure.id
          return <li key={figure.id} className={dropTarget === figure.id ? 'is-drop-target' : undefined}
            onDragOver={(event) => {
              if (!dragging || dragging === figure.id || busy) return
              event.preventDefault()
              event.dataTransfer.dropEffect = 'move'
              setDropTarget(figure.id)
            }}
            onDrop={(event) => {
              if (!dragging || busy) return
              event.preventDefault()
              reportAssembly.moveFigure(activeFigureId, dragging, figure.id)
              setDragging('')
              setDropTarget('')
            }}>
            <button className="saved-figure-thumbnail" type="button" aria-current={active || undefined}
              disabled={busy || !figure.workspaceDraft} aria-label={`Open ${figure.title}`}
              draggable={!busy}
              onDragStart={(event) => {
                event.dataTransfer.setData('text/plain', figure.title)
                event.dataTransfer.effectAllowed = 'move'
                setDragging(figure.id)
              }}
              onDragEnd={() => { setDragging(''); setDropTarget('') }}
              onClick={() => { void open(figure) }}>
              <img src={figure.imageDataUrl} alt="" loading="lazy" draggable={false} />
              <span>{figure.title}</span>
              <small>Figure {index + 1}{active ? ' · Editing' : Object.hasOwn(savedFigureDrafts, figure.id) ? ' · Draft' : !figure.workspaceDraft ? ' · Preview only' : ''}</small>
            </button>
            <button className="icon-button saved-figure-options" type="button"
              aria-label={`Options for ${figure.title}`} aria-expanded={optionsId === figure.id} disabled={busy}
              onClick={() => {
                setOptionsId(optionsId === figure.id ? '' : figure.id)
                setConfirmRemove('')
              }}><MoreHorizontal size={16} /></button>
            {optionsId === figure.id && <div className="saved-figure-options-panel">
              <label className="field">Saved figure title<input value={figure.title}
                onChange={(event) => reportAssembly.updateFigure(figure.id, { title: event.target.value })} /></label>
              <label className="field">Word caption<textarea rows={2} value={figure.caption}
                onChange={(event) => reportAssembly.updateFigure(figure.id, { caption: event.target.value })} /></label>
              <button type="button" className="button secondary compact" disabled={!figure.workspaceDraft}
                onClick={() => { void copy(figure) }}>Copy saved markup</button>
              <a href={figure.imageDataUrl} download={`figure-${index + 1}.png`} className="button secondary compact">Download saved PNG</a>
              <div className="saved-figure-order">
                <button type="button" className="button secondary compact" disabled={index === 0}
                  onClick={() => reportAssembly.moveFigureBy(activeFigureId, figure.id, -1)}><ArrowUp size={13} /> Move up</button>
                <button type="button" className="button secondary compact" disabled={index === figures.length - 1}
                  onClick={() => reportAssembly.moveFigureBy(activeFigureId, figure.id, 1)}><ArrowDown size={13} /> Move down</button>
              </div>
              {confirmRemove === figure.id ? <div className="saved-figure-order">
                <button type="button" className="button danger-outline compact" onClick={() => remove(figure)}>Confirm removal</button>
                <button type="button" className="button secondary compact" onClick={() => setConfirmRemove('')}>Cancel</button>
              </div> : <button type="button" className="button ghost compact" onClick={() => setConfirmRemove(figure.id)}>Remove figure</button>}
            </div>}
          </li>
        })}
      </ol>
      <footer className="saved-figures-footer">
        <button type="button" className="button secondary compact" disabled={!reportAssembly.figureCount || busy}
          onClick={() => setWordOpen(true)}><FileOutput size={15} /> Export saved figures</button>
      </footer>
      {wordOpen && <SavedFiguresWordDialog document={reportAssembly.document}
        workspaceId={activeFigureId} editing={Boolean(actions.target)} onClose={() => setWordOpen(false)}
        onTitle={reportAssembly.setTitle} onOrientation={reportAssembly.setOrientation}
        onMoveWorkspace={reportAssembly.moveWorkspaceBy} />}
    </aside>
  )
}
