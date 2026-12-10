import { Images } from 'lucide-react'
import { useHydraulicProjectWorkspace } from '../project-workspace/useHydraulicProjectWorkspace'
import { REPORT_ASSEMBLY_WORKSPACE_ID } from './reportAssemblyWorkspaceId'

export function ExportCollectionButton() {
  const { activeFigureId, reportAssembly, reportSourceEdit, setCollectionSelection, setActiveFigureId } =
    useHydraulicProjectWorkspace()
  const active = activeFigureId === REPORT_ASSEMBLY_WORKSPACE_ID
  const label = `Export Collection (${reportAssembly.figureCount})`

  return (
    <button
      className={`button secondary compact export-collection-button${active ? ' active' : ''}`}
      type="button"
      aria-current={active ? 'page' : undefined}
      aria-label={label}
      title={label}
      onClick={() => {
        if (!active) setCollectionSelection(reportSourceEdit?.figureId ?? null)
        setActiveFigureId(REPORT_ASSEMBLY_WORKSPACE_ID)
      }}
    >
      <Images size={16} aria-hidden="true" />
      <span>{label}</span>
      <span className="report-collection-short-label" aria-hidden="true">Collection</span>
    </button>
  )
}
