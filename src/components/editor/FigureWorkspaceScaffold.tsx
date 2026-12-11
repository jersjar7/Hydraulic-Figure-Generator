import { Images } from 'lucide-react'
import { useContext, useId, useRef, type ReactNode } from 'react'
import { HydraulicProjectWorkspaceContext } from '../../features/project-workspace/hydraulicProjectWorkspaceContext'
import { SavedFiguresRail, type SavedFiguresTools } from '../../features/project-workspace/SavedFiguresRail'
import type { IngestNotice } from '../../core/types'
import { FigureEditorShell } from './FigureEditorShell'
import { FigureMapWorkspace } from './FigureMapWorkspace'
import {
  FigureSettingsSidebar,
  type FigureSettingsSection,
} from './FigureSettingsSidebar'
import { useSectionTabNavigation } from './useSectionTabNavigation'

type Props<Key extends string> = {
  figureLabel: string
  comparisonDescription: string
  inputsCollapsed: boolean
  leftPanelOpen: boolean
  rightPanelOpen: boolean
  busy: boolean
  notices: IngestNotice[]
  settingsSections: readonly FigureSettingsSection<Key>[]
  activeSettingsSection: Key
  projectPanel: ReactNode
  mapContent: ReactNode
  settingsContent: ReactNode
  settingsFooter?: ReactNode
  savedFigures?: SavedFiguresTools
  mapToolbarContent?: ReactNode
  workflowContent?: ReactNode
  canvasTools?: ReactNode
  onCanvasBackgroundClick?(): void
  settingsHeading?: string
  showSettingsPanel?: boolean
  onOpenLeftPanel(): void
  onOpenRightPanel(): void
  onCloseMobilePanels(): void
  onCloseSettingsPanel(): void
  onSettingsSectionChange(section: Key): void
}

export function FigureWorkspaceScaffold<Key extends string>({
  figureLabel,
  comparisonDescription,
  inputsCollapsed,
  leftPanelOpen,
  rightPanelOpen,
  busy,
  notices,
  settingsSections,
  activeSettingsSection,
  projectPanel,
  mapContent,
  settingsContent,
  settingsFooter,
  savedFigures,
  mapToolbarContent,
  workflowContent,
  canvasTools,
  onCanvasBackgroundClick,
  settingsHeading,
  showSettingsPanel = true,
  onOpenLeftPanel,
  onOpenRightPanel,
  onCloseMobilePanels,
  onCloseSettingsPanel,
  onSettingsSectionChange,
}: Props<Key>) {
  const handleSettingsTabKeyDown = useSectionTabNavigation(
    settingsSections,
    onSettingsSectionChange,
    1,
  )
  const project = useContext(HydraulicProjectWorkspaceContext)
  const railId = useId()
  const railTrigger = useRef<HTMLButtonElement>(null)
  const railEnabled = Boolean(project && savedFigures)
  const railOpen = railEnabled && project?.railWorkspace === project?.activeFigureId
  const count = project?.reportAssembly.document.groups.find(({ workspaceId }) =>
    workspaceId === project.activeFigureId)?.figures.length ?? 0
  const closeRail = () => {
    project?.setRailWorkspace(undefined)
    railTrigger.current?.focus()
  }
  const hasInputs = Boolean(projectPanel || railOpen)
  const layout = !hasInputs && !showSettingsPanel ? 'editor-canvas-only'
    : !hasInputs ? 'editor-without-inputs'
    : !showSettingsPanel ? 'editor-without-settings' : ''

  return (
    <FigureEditorShell
      inputsCollapsed={!railOpen && inputsCollapsed}
      leftPanelOpen={railOpen || hasInputs && leftPanelOpen}
      rightPanelOpen={!railOpen && showSettingsPanel && rightPanelOpen}
      workspaceClassName={layout}
      showInputButton={Boolean(projectPanel) && !railOpen}
      showSettingsButton={showSettingsPanel}
      onOpenLeftPanel={onOpenLeftPanel}
      onOpenRightPanel={() => { if (railOpen) closeRail(); onOpenRightPanel() }}
      onCloseMobilePanels={() => { if (railOpen) closeRail(); onCloseMobilePanels() }}
    >
      {railOpen && savedFigures
        ? <SavedFiguresRail {...savedFigures} id={railId} onClose={closeRail}
          onProjectData={projectPanel ? () => { closeRail(); onOpenLeftPanel() } : undefined} />
        : projectPanel}
      <FigureMapWorkspace
        figureLabel={figureLabel}
        comparisonDescription={comparisonDescription}
        busy={busy}
        notices={notices}
        toolbarContent={mapToolbarContent}
        workflowContent={workflowContent}
        canvasTools={canvasTools}
        canvasCorner={railEnabled && <button className="button secondary compact saved-figures-trigger"
          ref={railTrigger} type="button" title={savedFigures?.actions.target?.title}
          aria-expanded={railOpen} aria-controls={railOpen ? railId : undefined}
          onClick={() => {
            if (railOpen) closeRail()
            else { onCloseMobilePanels(); project?.setRailWorkspace(project.activeFigureId) }
          }}>
          <Images size={15} aria-hidden="true" /> Saved figures ({count})
          {savedFigures?.actions.target && <span className="saved-figures-edit-dot" aria-label="Editing a saved figure" />}
        </button>}
        onCanvasBackgroundClick={onCanvasBackgroundClick}
      >
        {mapContent}
      </FigureMapWorkspace>
      {showSettingsPanel && <FigureSettingsSidebar<Key>
        mobileOpen={!railOpen && rightPanelOpen}
        sections={settingsSections}
        activeSection={activeSettingsSection}
        onSectionChange={onSettingsSectionChange}
        onSectionKeyDown={handleSettingsTabKeyDown}
        onMobileClose={onCloseSettingsPanel}
        footer={settingsFooter}
        heading={settingsHeading}
      >
        {settingsContent}
      </FigureSettingsSidebar>}
    </FigureEditorShell>
  )
}
