import { FileOutput, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { ReportAssemblyDocument } from '../../core/types'
import { useReportWordExport } from '../report-assembly/useReportWordExport'

export function SavedFiguresWordDialog({
  document, workspaceId, editing, onClose, onTitle, onOrientation, onMoveWorkspace,
}: {
  document: ReportAssemblyDocument
  workspaceId: string
  editing: boolean
  onClose(): void
  onTitle(title: string): void
  onOrientation(orientation: 'landscape' | 'portrait'): void
  onMoveWorkspace(workspaceId: string, direction: number): void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const word = useReportWordExport()
  const [combined, setCombined] = useState(false)
  const orientation = document.orientation ?? 'landscape'
  const [excluded, setExcluded] = useState<ReadonlySet<string>>(new Set())
  const groups = combined ? document.groups : document.groups.filter((group) => group.workspaceId === workspaceId)
  const figures = groups.flatMap((group) => group.figures)
  const selected = figures.filter(({ id }) => !excluded.has(id))
  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])
  const exportWord = () => word.start({
    ...document, orientation,
    groups: groups.map((group) => ({
      ...group, figures: group.figures.filter(({ id }) => !excluded.has(id)),
    })).filter((group) => group.figures.length),
  })
  return (
    <dialog className="saved-figures-word-dialog" ref={dialog} aria-labelledby="saved-figures-word-title"
      onCancel={(event) => { event.preventDefault(); onClose() }}>
      <header>
        <h2 id="saved-figures-word-title">Export saved figures to Word</h2>
        <button type="button" className="icon-button" aria-label="Close Word export" onClick={onClose}><X size={17} /></button>
      </header>
      {editing && <p className="field-help">Word uses the saved previews. Update a figure to include its latest canvas edits.</p>}
      <div className="saved-figures-word-fields">
        <label className="field">Document title<input value={document.title} onChange={(event) => onTitle(event.target.value)} /></label>
        <label className="field">Page layout<select value={orientation}
          onChange={(event) => onOrientation(event.target.value === 'portrait' ? 'portrait' : 'landscape')}>
          <option value="landscape">Letter · landscape</option><option value="portrait">Letter · portrait</option>
        </select></label>
        <label className="saved-figures-checkbox">
          <input type="checkbox" checked={combined} disabled={!document.groups.some((group) =>
            group.workspaceId !== workspaceId && group.figures.length)}
          onChange={(event) => { setCombined(event.target.checked); setExcluded(new Set()) }} />
          Combine workspaces in one report
        </label>
      </div>
      <div className="saved-figures-word-list">
        {groups.map((group, index) => <fieldset key={group.workspaceId}>
          <legend>{group.workspaceLabel}</legend>
          {combined && <div className="saved-figure-order">
            <button type="button" className="button compact secondary" disabled={index === 0}
              aria-label={`Move ${group.workspaceLabel} earlier`}
              onClick={() => onMoveWorkspace(group.workspaceId, -1)}>Move earlier</button>
            <button type="button" className="button compact secondary" disabled={index === groups.length - 1}
              aria-label={`Move ${group.workspaceLabel} later`}
              onClick={() => onMoveWorkspace(group.workspaceId, 1)}>Move later</button>
          </div>}
          {group.figures.map((figure) => <label className="saved-figures-checkbox" key={figure.id}>
            <input type="checkbox" checked={!excluded.has(figure.id)}
              onChange={(event) => {
                const checked = event.target.checked
                setExcluded((current) => {
                  const next = new Set(current)
                  if (checked) next.delete(figure.id)
                  else next.add(figure.id)
                  return next
                })
              }} />
            <span>{figure.title}</span>
          </label>)}
        </fieldset>)}
        {!figures.length && <p>Save a figure in this workspace or combine workspaces.</p>}
      </div>
      {word.status && <p className="saved-figures-status" role="status">{word.status}</p>}
      <footer>
        {word.progress && <button className="button secondary" type="button" onClick={word.cancel}>Cancel export</button>}
        <button className="button secondary" type="button" disabled={!figures.length || Boolean(word.progress)}
          onClick={() => setExcluded(selected.length ? new Set(figures.map(({ id }) => id)) : new Set())}>
          {selected.length ? 'Deselect all' : 'Select all'}
        </button>
        <button className="button primary" type="button" disabled={!selected.length || Boolean(word.progress)}
          onClick={() => { void exportWord() }}>
          <FileOutput size={15} /> {word.progress ? `Exporting ${word.progress.completed}/${word.progress.total}` : `Export Word (${selected.length})`}
        </button>
      </footer>
    </dialog>
  )
}
