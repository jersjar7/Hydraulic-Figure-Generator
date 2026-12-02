import { Images } from 'lucide-react'
import type { ReportFigureSaveController } from './useReportFigureSave'

export function ReportFigureExportActions({
  actions,
  addVariant = 'primary',
}: {
  actions: ReportFigureSaveController
  addVariant?: 'primary' | 'secondary'
}) {
  if (actions.target) return null
  return (
    <div className="report-figure-export-actions">
      <button className={`button ${addVariant} full`} type="button"
        disabled={!actions.canExport || actions.saving} onClick={() => { void actions.save('new') }}>
        <Images size={17} aria-hidden="true" />
        Add to Export Collection
      </button>
      {actions.reviewAdded && <button className="button secondary compact full" type="button"
        disabled={actions.saving} onClick={actions.reviewAdded}>Review added figure</button>}
      {actions.error && <div className="report-figure-export-error" role="alert">{actions.error}</div>}
    </div>
  )
}
