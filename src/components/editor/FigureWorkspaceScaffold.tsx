import type { ReactNode } from 'react'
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
  sourceEditBanner?: ReactNode
  mapToolbarContent?: ReactNode
  workflowContent?: ReactNode
  canvasTools?: ReactNode
  showMapActions?: boolean
  settingsHeading?: string
  showSettingsPanel?: boolean
  onOpenLeftPanel(): void
  onOpenRightPanel(): void
  onCloseMobilePanels(): void
  onCloseSettingsPanel(): void
  onSettingsSectionChange(section: Key): void
  onZoomOut(): void
  onZoomIn(): void
  onFitFrame(): void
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
  sourceEditBanner,
  mapToolbarContent,
  workflowContent,
  canvasTools,
  showMapActions = true,
  settingsHeading,
  showSettingsPanel = true,
  onOpenLeftPanel,
  onOpenRightPanel,
  onCloseMobilePanels,
  onCloseSettingsPanel,
  onSettingsSectionChange,
  onZoomOut,
  onZoomIn,
  onFitFrame,
}: Props<Key>) {
  const handleSettingsTabKeyDown = useSectionTabNavigation(
    settingsSections,
    onSettingsSectionChange,
    1,
  )
  const hasInputs = Boolean(projectPanel)
  const layout = !hasInputs && !showSettingsPanel ? 'editor-canvas-only'
    : !hasInputs ? 'editor-without-inputs'
    : !showSettingsPanel ? 'editor-without-settings' : ''
  const sections = sourceEditBanner ? settingsSections.map((section) => section.key === 'export'
    ? {
        ...section,
        title: 'Download figure',
        description: 'Use Update saved figure in the editing banner to save your changes to the collection.',
      }
    : section) : settingsSections

  return (
    <FigureEditorShell
      inputsCollapsed={inputsCollapsed}
      leftPanelOpen={hasInputs && leftPanelOpen}
      rightPanelOpen={showSettingsPanel && rightPanelOpen}
      workspaceClassName={layout}
      showInputButton={hasInputs}
      showSettingsButton={showSettingsPanel}
      banner={sourceEditBanner}
      onOpenLeftPanel={onOpenLeftPanel}
      onOpenRightPanel={onOpenRightPanel}
      onCloseMobilePanels={onCloseMobilePanels}
    >
      {projectPanel}
      <FigureMapWorkspace
        figureLabel={figureLabel}
        comparisonDescription={comparisonDescription}
        busy={busy}
        notices={notices}
        onZoomOut={onZoomOut}
        onZoomIn={onZoomIn}
        onFitFrame={onFitFrame}
        toolbarContent={mapToolbarContent}
        workflowContent={workflowContent}
        canvasTools={canvasTools}
        showMapActions={showMapActions}
      >
        {mapContent}
      </FigureMapWorkspace>
      {showSettingsPanel && <FigureSettingsSidebar<Key>
        mobileOpen={rightPanelOpen}
        sections={sections}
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
