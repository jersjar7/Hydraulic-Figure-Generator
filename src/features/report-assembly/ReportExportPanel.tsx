import { FileOutput } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { ReportAssemblyDocument, ReportFigureArtifact } from '../../core/types'
import type { useReportWordExport } from './useReportWordExport'

type Props = {
  document: ReportAssemblyDocument
  figures: ReportFigureArtifact[]
  word: ReturnType<typeof useReportWordExport>
  onTitle(title: string): void
  onOrientation(orientation: NonNullable<ReportAssemblyDocument['orientation']>): void
  onReview(figure: ReportFigureArtifact): void
  onCollection(): void
}

export function ReportExportPanel({ document, figures, word, onTitle, onOrientation, onReview, onCollection }: Props) {
  const heading = useRef<HTMLHeadingElement>(null)
  const [excluded, setExcluded] = useState<ReadonlySet<string>>(new Set())
  const included = figures.filter(({ id }) => !excluded.has(id))
  useEffect(() => { heading.current?.focus() }, [])
  return (
    <section className="report-export-panel" aria-labelledby="report-export-heading">
      <header>
        <h3 id="report-export-heading" ref={heading} tabIndex={-1}>Export report</h3>
        <p>The Word document follows the figure order shown below.</p>
      </header>
      <div className="report-export-fields">
        <label className="field"><span>Document title</span><input value={document.title} onChange={(event) => onTitle(event.currentTarget.value)} /></label>
        <label className="field"><span>Page layout</span>
          <select value={document.orientation ?? 'landscape'}
            onChange={(event) => onOrientation(event.currentTarget.value === 'portrait' ? 'portrait' : 'landscape')}>
            <option value="landscape">Letter · landscape</option>
            <option value="portrait">Letter · portrait</option>
          </select>
        </label>
      </div>
      {figures.length ? (
        <ol className="report-page-order" aria-label="Word page order">
          {figures.map((figure, index) => <li key={figure.id}>
            <label>
              <input type="checkbox" checked={!excluded.has(figure.id)} aria-label={`Include ${figure.title}`}
                onChange={(event) => {
                  const checked = event.currentTarget.checked
                  setExcluded((current) => {
                    const next = new Set(current)
                    if (checked) next.delete(figure.id)
                    else next.add(figure.id)
                    return next
                  })
                }} />
              Figure {index + 1}
            </label>
            <button className="report-page-link" type="button" onClick={() => onReview(figure)}>{figure.title}</button>
            {figure.caption && <small>{figure.caption}</small>}
          </li>)}
        </ol>
      ) : <p className="field-help">Add at least one figure to enable Word export.</p>}
      {word.status && <p className="report-status" role="status">{word.status}</p>}
      <footer>
        <button className="button primary" type="button" disabled={!included.length || Boolean(word.progress)}
          onClick={() => { void word.start({
            ...document,
            groups: document.groups.map((group) => ({ ...group, figures: group.figures.filter(({ id }) => !excluded.has(id)) }))
              .filter((group) => group.figures.length > 0),
          }) }}>
          <FileOutput size={16} aria-hidden="true" /> {word.progress ? `Exporting ${word.progress.completed}/${word.progress.total}` : 'Export Word'}
        </button>
        {word.progress
          ? <button type="button" className="button secondary" onClick={word.cancel}>Cancel Word export</button>
          : <button type="button" className="button secondary" onClick={onCollection}>Back to collection</button>}
      </footer>
    </section>
  )
}
