import { FileOutput } from 'lucide-react'
import type { ReportFigureSaveController } from './useReportFigureSave'

export function ReportFigureExportActions({
  actions,
}: {
  actions: ReportFigureSaveController
}) {
  return (
    <div className="report-figure-export-actions">
      <button className="button secondary full" type="button" disabled={!actions.canExport || actions.saving}
        onClick={() => { void actions.save('word') }}>
        <FileOutput size={16} aria-hidden="true" /> Download current figure Word
      </button>
      {actions.error && <div className="report-figure-export-error" role="alert">{actions.error}</div>}
    </div>
  )
}
