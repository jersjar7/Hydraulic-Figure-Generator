import type { Dispatch, SetStateAction } from 'react'
import type { FigureSettings, WseAssessmentLine } from '../../core/types'
import { AssessmentLinesToolPanel } from '../assessment-lines/AssessmentLinesToolPanel'
import type { useAssessmentWorkflow } from '../assessment-lines/useAssessmentWorkflow'
import type { useAssessmentMapLayers } from '../wse-difference/useAssessmentMapLayers'
import type { HydraulicProjectWorkspaceValue } from '../project-workspace/hydraulicProjectWorkspaceContext'

type Props = {
  session: HydraulicProjectWorkspaceValue['projectSession']
  workflow: ReturnType<typeof useAssessmentWorkflow>
  layers: ReturnType<typeof useAssessmentMapLayers>
  mapSettings: FigureSettings
  setMapSettings: Dispatch<SetStateAction<FigureSettings>>
  assessmentRun: number
  busy: boolean
  selectableLines: WseAssessmentLine[]
  onScenarioChange(id: string): void
  onRunChange(index: number): void
  onIntervalChange(interval: number): void
  onGenerate(): void
  onClear(): void
  onChooseLine(id: string): void
}

export function CrossSectionMapTools({
  session, workflow, layers, mapSettings, setMapSettings, assessmentRun, busy, selectableLines,
  onScenarioChange, onRunChange, onIntervalChange, onGenerate, onClear, onChooseLine,
}: Props) {
  const { state } = workflow
  const reviewedLine = state.panelView === 'review'
    ? selectableLines.find(({ id }) => id === state.selectedLineId)
    : undefined
  return (
    <>
      <AssessmentLinesToolPanel
        busy={busy}
        scenarios={session.scenarios}
        sourceId={session.assessmentId}
        sourceRun={assessmentRun}
        sourceRuns={session.engine.runOptions(session.assessmentId)}
        collection={state.collection}
        stationed={layers.stationedAssessmentLines}
        workflow={workflow}
        settings={mapSettings}
        centerlineCandidates={layers.centerlineCandidates}
        centerlineId={state.centerlineId}
        centerlineDirection={state.direction}
        startStation={state.startStation}
        onSourceChange={onScenarioChange}
        onSourceRunChange={onRunChange}
        onIntervalChange={onIntervalChange}
        onGenerate={onGenerate}
        onClear={onClear}
        onSettingsChange={(key, value) => setMapSettings((current) => ({ ...current, [key]: value }))}
        onCenterlineChange={workflow.setCenterline}
        onCenterlineDirectionChange={workflow.setDirection}
        onStartStationChange={workflow.setStartStation}
      />
      {reviewedLine && <button className="button primary full" type="button" disabled={busy}
        onClick={() => onChooseLine(reviewedLine.id)}>Use selected crossing as section</button>}
    </>
  )
}
