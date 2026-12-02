import type { ComponentProps } from 'react'
import { HydraulicProjectPanel } from '../../components/project-data/HydraulicProjectPanel'
import type { ScenarioRoleOption } from '../../components/project-data/projectWorkflowTypes'
import type {
  PlanViewOutputOption,
  PlanViewResultSettings,
} from '../../core/types'
import { planViewResultFigure } from './planViewResultFigure'
import { PlanViewMapContentSection } from './PlanViewMapContentSection'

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
  onResultParameterChange(paramName: string): void
  onShowOverlaysChange(visible: boolean): void
  onReviewSource?: () => void
}

export function PlanViewProjectWorkflowPanel({
  settings,
  resultOptions,
  waitingForDatasets,
  onResultParameterChange,
  onShowOverlaysChange,
  onReviewSource,
  ...panelProps
}: Props) {
  return (
    <HydraulicProjectPanel
      {...panelProps}
      inputCapabilities={planViewResultFigure.editor.inputs}
      scenarioRoles={SCENARIO_ROLES}
      showOverlays={settings.showOverlays}
      onShowOverlaysChange={onShowOverlaysChange}
      modelsFooter={
        <>
          <PlanViewMapContentSection
            resultParameter={settings.resultParameter}
            resultOptions={resultOptions}
            waitingForDatasets={waitingForDatasets}
            showOverlays={settings.showOverlays}
            onResultParameterChange={onResultParameterChange}
            onShowOverlaysChange={onShowOverlaysChange}
          />
          {onReviewSource && (
            <button className="button primary full" type="button" onClick={onReviewSource}>
              Review SMS source
            </button>
          )}
        </>
      }
    />
  )
}
