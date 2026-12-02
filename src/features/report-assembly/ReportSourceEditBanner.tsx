import { flattenReportFigures } from '../../application/report-assembly/reportAssembly'
import { useId } from 'react'
import type { ReportFigureSaveController } from '../project-workspace/useReportFigureSave'
import { useHydraulicProjectWorkspace } from '../project-workspace/useHydraulicProjectWorkspace'
import { figureWorkspaceById } from '../figures/workspaceRegistry'
import { REPORT_ASSEMBLY_WORKSPACE_ID } from './reportAssemblyWorkspaceId'

export function ReportSourceEditBanner({ actions }: { actions?: ReportFigureSaveController }) {
  const hintId = useId()
  const { activeFigureId, reportSourceEdit, reportAssembly, finishReportSourceEdit, setActiveFigureId } = useHydraulicProjectWorkspace()
  if (!reportSourceEdit) return null
  const target = flattenReportFigures(reportAssembly.document).find(({ id }) => id === reportSourceEdit.figureId)
  if (!target) return null
  const inCollection = activeFigureId === REPORT_ASSEMBLY_WORKSPACE_ID
  const workspaceLabel = figureWorkspaceById(reportSourceEdit.workspaceId)?.figure.label ?? target.workspaceLabel
  return (
    <aside className="report-source-edit-banner" aria-label="Saved figure source edit">
      <div className="report-source-edit-description">
        <strong>{inCollection ? 'Source edit in progress' : 'Editing saved figure'}</strong> {target.title}
        {actions?.saving ? <small role="status">Saving figure…</small> : actions && !actions.canExport && (
          <small id={hintId}>Load any missing inputs and open the figure to update it.</small>
        )}
        {actions?.error && <small className="report-figure-export-error" role="alert">{actions.error}</small>}
      </div>
      {inCollection && <button className="button secondary compact" type="button"
        title={`Return to ${workspaceLabel}`} onClick={() => setActiveFigureId(reportSourceEdit.workspaceId)}>
        Resume source edit
      </button>}
      {actions && <>
        <button className="button primary compact" type="button" disabled={!actions.canExport || actions.saving}
          aria-describedby={!actions.canExport && !actions.saving ? hintId : undefined}
          onClick={() => { void actions.save('update') }}>Update saved figure</button>
        <button className="button secondary compact" type="button" disabled={!actions.canExport || actions.saving}
          onClick={() => { void actions.save('new') }}>Save as new figure</button>
      </>}
      <button className="button ghost compact" type="button" onClick={actions?.cancelEdit ?? (() => finishReportSourceEdit())}>
        Cancel source edit
      </button>
    </aside>
  )
}
