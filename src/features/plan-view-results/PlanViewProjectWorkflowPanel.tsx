import type { ComponentProps } from 'react'
import { HydraulicProjectPanel } from '../../components/project-data/HydraulicProjectPanel'
import type { ScenarioRoleOption } from '../../components/project-data/projectWorkflowTypes'
import type {
  PlanViewOutputOption,
  PlanViewResultSettings,
} from '../../core/types'
import { planViewResultFigure } from './planViewResultFigure'
import { PlanViewMapContentSection } from './PlanViewMapContentSection'
import { PlanViewOverlayStrokeRange, type PlanViewStrokeRangeControls } from './PlanViewOverlayStrokeRange'

const SCENARIO_ROLES: readonly ScenarioRoleOption[] = [
  { role: 'baseline', label: 'Scenario', required: true },
]

type HydraulicPanelProps = ComponentProps<typeof HydraulicProjectPanel>

type Props = Omit<
  HydraulicPanelProps,
  | 'inputCapabilities'
  | 'scenarioRoles'
  | 'showOverlays'
  | 'modelsFooter'
  | 'onShowOverlaysChange'
> & {
  settings: PlanViewResultSettings
  resultOptions: PlanViewOutputOption[]
  waitingForDatasets: boolean
  batchMode?: boolean
  strokeRanges?: PlanViewStrokeRangeControls
  onResultParameterChange(paramName: string): void
  onShowOverlaysChange(visible: boolean): void
}

export function PlanViewProjectWorkflowPanel({
  settings,
  resultOptions,
  waitingForDatasets,
  batchMode,
  strokeRanges,
  onResultParameterChange,
  onShowOverlaysChange,
  ...panelProps
}: Props) {
  return (
    <HydraulicProjectPanel
      {...panelProps}
      inputCapabilities={planViewResultFigure.editor.inputs}
      scenarioRoles={batchMode ? [] : SCENARIO_ROLES}
      showOverlays={settings.showOverlays}
      onShowOverlaysChange={onShowOverlaysChange}
      renderOverlayDetails={strokeRanges ? (overlay) =>
        <PlanViewOverlayStrokeRange overlay={overlay} controls={strokeRanges} /> : undefined}
      modelsFooter={!batchMode && (
        <PlanViewMapContentSection
          resultParameter={settings.resultParameter}
          resultOptions={resultOptions}
          waitingForDatasets={waitingForDatasets}
          showOverlays={settings.showOverlays}
          onResultParameterChange={onResultParameterChange}
          onShowOverlaysChange={onShowOverlaysChange}
        />
      )}
    />
  )
}
