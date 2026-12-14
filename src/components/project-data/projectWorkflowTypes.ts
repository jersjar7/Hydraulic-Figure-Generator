import type { WorkspaceInputCapability } from '../../core/contracts/workspace'
import type { ReactNode } from 'react'
import type {
  ConditionData,
  ConditionKey,
  MapOverlay,
  RunSelection,
  ScenarioRole,
  StationedAssessmentLineCollection,
  WseAssessmentLineCollection,
} from '../../core/types'
import type { HydraulicInputReference } from '../../features/project-lifecycle/workspaceSessionProjectFile'
import type {
  AssessmentLinesReviewPanelProps,
} from '../../features/assessment-lines/AssessmentLinesReviewPanel'
import type {
  AssessmentStationingControlsProps,
} from '../../features/assessment-lines/AssessmentStationingControls'
import type {
  AssessmentPanelView,
} from '../../features/assessment-lines/useAssessmentWorkflow'

export type AssessmentReviewProps = AssessmentLinesReviewPanelProps &
  AssessmentStationingControlsProps & {
    view: AssessmentPanelView
    onOpen(): void
    onBack(): void
  }

export type ScenarioRoleOption = {
  role: ScenarioRole
  label: string
  required: boolean
}

export type ProjectDataPanelProps = {
  inputCapabilities: readonly WorkspaceInputCapability[]
  mobileOpen: boolean
  collapsed: boolean
  busy: boolean
  scenarios: ConditionData[]
  missingInputReferences?: readonly HydraulicInputReference[]
  scenarioRoles?: readonly ScenarioRoleOption[]
  baselineId: ConditionKey
  comparisonId: ConditionKey
  assessmentId: ConditionKey
  runByScenario: Record<ConditionKey, number>
  assessmentLines: WseAssessmentLineCollection
  assessmentReview: AssessmentReviewProps
  overlays: MapOverlay[]
  showOverlays: boolean
  modelsFooter?: ReactNode
  modelsNavigationRevision?: number
  onCollapse(): void
  onExpand(): void
  onMobileClose(): void
  onH5Files(files: File[]): void
  onOverlayFiles(files: File[]): void
  onAddOverlayCallouts?(overlay: MapOverlay): void
  renderOverlayDetails?(overlay: MapOverlay): ReactNode
  onRemoveCondition(key: ConditionKey): void
  onRenameCondition(key: ConditionKey, label: string): void
  onProjectionOverride(key: ConditionKey, crs: string): void
  onRoleChange(role: ScenarioRole, key: ConditionKey): void
  onRunChange(key: ConditionKey, index: number): void
  runsFor(key: ConditionKey): RunSelection[]
  onAssessmentIntervalChange(interval: number): void
  onGenerateAssessmentLines(): void
  onClearAssessmentLines(): void
  onShowOverlaysChange(visible: boolean): void
  onUpdateOverlay(id: string, patch: Partial<MapOverlay>): void
  onRemoveOverlay(id: string): void
  onReset(): void
}

export type ProjectWorkflowContext = ProjectDataPanelProps & {
  stationed: StationedAssessmentLineCollection | null
  sourceLabel: string
  hasSourceRuns: boolean
  openReview(): void
}
