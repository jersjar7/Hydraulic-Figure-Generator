import type {
  Dispatch,
  SetStateAction,
} from 'react'
import type { CrossSectionLine, FigureSettings } from '../../core/types'
import type { ChartMarkup } from '../../core/chartMarkup'
import type { HydraulicProjectWorkspaceValue } from '../project-workspace/hydraulicProjectWorkspaceContext'
import { useWorkspaceDraftRetention } from '../project-workspace/useWorkspaceDraftRetention'
import type { CrossSectionAssessmentDraft, CrossSectionProjectState } from './crossSectionProjectFile'
import type { CrossSectionFigureSettings } from './crossSectionSettings'
import { crossSectionWorkspaceDraft } from './crossSectionWorkspaceDraft'
import { createDefaultCrossSectionMapSettings, crossSectionMapViewChanges } from './crossSectionWorkspaceDefaults'

type Options = {
  reviewedComparison?: string
  restoreReview(key?: string): void
  assessment: CrossSectionAssessmentDraft
  restoreAssessment(assessment?: CrossSectionAssessmentDraft): void
  settings: CrossSectionFigureSettings
  mapSettings: FigureSettings
  chartMarkup?: ChartMarkup
  selectedLine: CrossSectionLine | null
  selectedAssessmentLineId: string
  projectSession: HydraulicProjectWorkspaceValue['projectSession']
  projectDocument: HydraulicProjectWorkspaceValue['projectDocument']
  setSettings: Dispatch<SetStateAction<CrossSectionFigureSettings>>
  setMapSettings: Dispatch<SetStateAction<FigureSettings>>
  setChartMarkup: Dispatch<SetStateAction<ChartMarkup | undefined>>
  loadSelection(line: CrossSectionLine | null, assessmentLineId: string): void
  invalidateFigures(): void
}

export function useCrossSectionDraftRetention({
  reviewedComparison,
  restoreReview,
  assessment,
  restoreAssessment,
  settings,
  mapSettings,
  chartMarkup,
  selectedLine,
  selectedAssessmentLineId,
  projectSession,
  projectDocument,
  setSettings,
  setMapSettings,
  setChartMarkup,
  loadSelection,
  invalidateFigures,
}: Options) {
  const snapshot: CrossSectionProjectState = {
    reviewedComparison,
    assessment,
    settings,
    mapView: crossSectionMapViewChanges(mapSettings),
    chartMarkup,
    selectedLine,
    selectedAssessmentLineId,
    scenarioSelection: {
      baselineId: projectSession.baselineId,
      comparisonId: projectSession.comparisonId,
      assessmentId: projectSession.assessmentId,
      runByScenario: projectSession.runByScenario,
      labels: Object.fromEntries(
        projectSession.scenarios.map((scenario) => [
          scenario.key,
          scenario.label,
        ]),
      ),
      crsOverrides: projectSession.crsOverrides,
    },
    project: projectDocument.document,
  }
  const hydrate = (draft: CrossSectionProjectState) => {
    restoreReview(draft.reviewedComparison)
    restoreAssessment(draft.assessment)
    setSettings(draft.settings)
    setMapSettings({ ...createDefaultCrossSectionMapSettings(), ...draft.mapView })
    setChartMarkup(draft.chartMarkup)
    loadSelection(draft.selectedLine, draft.selectedAssessmentLineId)
    projectSession.loadSelection(draft.scenarioSelection)
    projectDocument.loadDocument(draft.project)
    invalidateFigures()
  }

  const retention = useWorkspaceDraftRetention({
    module: crossSectionWorkspaceDraft,
    snapshot,
    hydrate,
  })

  return { snapshot, hydrate, capture: retention.capture }
}
