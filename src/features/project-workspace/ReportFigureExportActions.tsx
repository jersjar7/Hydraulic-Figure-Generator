import { FileOutput, Images } from 'lucide-react'
import type { ReportFigureSaveController } from './useReportFigureSave'

export function ReportFigureExportActions({
  actions,
  addVariant = 'primary',
}: {
  actions: ReportFigureSaveController
  addVariant?: 'primary' | 'secondary'
}) {
  return (
    <div className="report-figure-export-actions">
      {!actions.target && <button className={`button ${addVariant} full`} type="button"
        disabled={!actions.canExport || actions.saving} onClick={() => { void actions.save('new') }}>
        <Images size={17} aria-hidden="true" />
        Add to Export Collection
      </button>}
      <button className="button secondary full" type="button" disabled={!actions.canExport || actions.saving}
        onClick={() => { void actions.save('word') }}>
        <FileOutput size={16} aria-hidden="true" /> Download current figure Word
      </button>
      {actions.reviewAdded && <button className="button secondary compact full" type="button"
        disabled={actions.saving} onClick={actions.reviewAdded}>Review added figure</button>}
      {actions.error && <div className="report-figure-export-error" role="alert">{actions.error}</div>}
    </div>
  )
}
