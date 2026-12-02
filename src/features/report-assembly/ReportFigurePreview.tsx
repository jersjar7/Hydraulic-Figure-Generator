import { ChevronLeft, ChevronRight, LoaderCircle, SquarePen, Trash2 } from 'lucide-react'
import { useEffect, useRef } from 'react'
import type { ReportFigureArtifact } from '../../core/types'

type Props = {
  figure: ReportFigureArtifact
  onChange(update: { title?: string; caption?: string }): void
  onOpenDraft(): void
  opening: boolean
  openError: string
  onRemove(): void
  onClose(): void
  figures: readonly ReportFigureArtifact[]
  onSelect(id: string): void
  otherEditInProgress?: boolean
  editingThisFigure?: boolean
}

export function ReportFigurePreview({
  figure,
  onChange,
  onOpenDraft,
  opening,
  openError,
  onRemove,
  onClose,
  figures,
  onSelect,
  otherEditInProgress,
  editingThisFigure,
}: Props) {
  const unavailableId = `editable-source-unavailable-${figure.id}`
  const index = figures.findIndex(({ id }) => id === figure.id)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus() }, [])
  return (
    <section className="report-review-page" aria-labelledby="report-review-heading">
      <header className="report-review-heading">
        <h3 id="report-review-heading" ref={heading} tabIndex={-1}>Review figure</h3>
        <div className="report-review-switcher">
          <button className="icon-button" type="button" aria-label="Previous figure" disabled={index < 1}
            onClick={() => onSelect(figures[index - 1].id)}><ChevronLeft size={16} /></button>
          <select aria-label="Figure to review" value={figure.id} onChange={(event) => onSelect(event.currentTarget.value)}>
            {figures.map((item, position) => (
              <option key={item.id} value={item.id}>Figure {position + 1} · {item.title}</option>
            ))}
          </select>
          <button className="icon-button" type="button" aria-label="Next figure" disabled={index >= figures.length - 1}
            onClick={() => onSelect(figures[index + 1].id)}><ChevronRight size={16} /></button>
        </div>
        <button className="button secondary compact" type="button" onClick={onClose}>Back to collection</button>
      </header>
      <div className="report-review-body">
        <div className="report-preview-image"><img src={figure.imageDataUrl} alt={figure.title} /></div>
        <div className="report-review-properties">
          <strong>{figure.workspaceLabel}</strong>
          <p className="field-help">The title and caption are saved here for the Word report.</p>
          <label className="field"><span>Figure title</span><input value={figure.title} onChange={(event) => onChange({ title: event.currentTarget.value })} /></label>
          <label className="field"><span>Caption</span><textarea value={figure.caption} onChange={(event) => onChange({ caption: event.currentTarget.value })} /></label>
          {openError ? <p className="report-preview-error" role="alert">{openError}</p> : null}
          {!figure.workspaceDraft ? (
            <p className="report-preview-draft-status" id={unavailableId}>
              Editable source is unavailable for this legacy figure.
            </p>
          ) : otherEditInProgress ? <p id={unavailableId} className="report-preview-draft-status">
            Finish or cancel the source edit already in progress.
          </p> : null}
          <div className="report-preview-actions">
            {!editingThisFigure && <button
              className="button primary compact"
              type="button"
              disabled={!figure.workspaceDraft || opening || otherEditInProgress}
              aria-describedby={!figure.workspaceDraft || otherEditInProgress ? unavailableId : undefined}
              title={figure.workspaceDraft
                ? `Reopen this saved figure in ${figure.workspaceLabel}`
                : 'This legacy figure has no editable workspace draft'}
              onClick={onOpenDraft}
            >
              {opening
                ? <LoaderCircle className="spin" size={15} />
                : <SquarePen size={15} />}
              {opening ? 'Opening figure…' : 'Edit figure in workspace'}
            </button>}
            <button className="button danger-outline compact" type="button" disabled={opening} onClick={onRemove}><Trash2 size={15} /> Remove figure</button>
          </div>
        </div>
      </div>
    </section>
  )
}
