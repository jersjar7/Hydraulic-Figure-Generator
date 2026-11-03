import { ArrowRight } from 'lucide-react'
import { FigureEditorShell } from '../../components/editor/FigureEditorShell'
import { FIGURE_WORKSPACES } from '../figures/workspaceRegistry'
import { useHydraulicProjectWorkspace } from './useHydraulicProjectWorkspace'

const workflowGuidance: Record<string, { order: number; output: string; inputs: string }> = {
  'plan-view-hydraulic-results': { order: 0, output: 'Map a hydraulic result', inputs: 'SMS geometry + solution H5' },
  'hydraulic-profiles-sections': { order: 1, output: 'Plot a section or longitudinal profile', inputs: 'SMS Summary Table + Profile Values text' },
  'fra-wse-difference': { order: 2, output: 'Map changes between scenarios', inputs: 'Two scenarios: geometry + solution H5' },
  'fra-cross-section-comparison': { order: 3, output: 'Compare scenarios along a section', inputs: 'Scenario H5 files + a section on the map' },
}

export function ProjectWorkspaceStart() {
  const { setActiveFigureId } = useHydraulicProjectWorkspace()
  const workspaces = [...FIGURE_WORKSPACES].sort((left, right) =>
    workflowGuidance[left.id].order - workflowGuidance[right.id].order,
  )

  return (
    <FigureEditorShell
      inputsCollapsed={false}
      leftPanelOpen={false}
      rightPanelOpen={false}
      onOpenLeftPanel={() => undefined}
      onOpenRightPanel={() => undefined}
      onCloseMobilePanels={() => undefined}
      workspaceClassName="project-workspace-start"
      showPanelButtons={false}
    >
      <section className="workspace-start-content" aria-labelledby="workspace-start-title">
        <header>
          <span className="eyebrow">Fish passage report figures</span>
          <h2 id="workspace-start-title">Choose a figure</h2>
          <p>Start with the result you need. Each editor guides you through SMS inputs, figure styling, and export.</p>
        </header>
        <div className="workspace-start-options">
          {workspaces.map((workspace) => {
            const Icon = workspace.icon
            return (
              <button
                className="workspace-start-option"
                type="button"
                key={workspace.id}
                aria-label={`Open ${workspace.figure.label}`}
                onClick={() => setActiveFigureId(workspace.id)}
              >
                <span className="workspace-start-icon" aria-hidden="true">
                  <Icon size={24} />
                </span>
                <span>
                  <span className="workspace-start-purpose">{workflowGuidance[workspace.id].output}</span>
                  <strong>{workspace.figure.label}</strong>
                  <small>{workspace.figure.description}</small>
                  <span className="workspace-start-inputs">{workflowGuidance[workspace.id].inputs}</span>
                </span>
                <ArrowRight size={18} aria-hidden="true" />
              </button>
            )
          })}
        </div>
        <p className="workspace-start-note">SMS 13.4.8 · English units · Add figures to the Export Collection to assemble your report.</p>
      </section>
    </FigureEditorShell>
  )
}
