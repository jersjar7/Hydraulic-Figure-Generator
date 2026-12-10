import type { Dispatch, SetStateAction } from 'react'
import type { ChartMarkup } from '../../core/chartMarkup'
import type {
  CrossSectionLine,
  FigureSettings,
  IngestNotice,
} from '../../core/types'
import type { useAssessmentWorkflow } from '../assessment-lines/useAssessmentWorkflow'
import { createHydraulicProjectInputActions } from '../project-workspace/hydraulicProjectInputActions'
import type { HydraulicProjectWorkspaceValue } from '../project-workspace/hydraulicProjectWorkspaceContext'
import type { CrossSectionFigureSettings } from './crossSectionSettings'
import { createDefaultCrossSectionSettings } from './crossSectionSettings'
import { createDefaultCrossSectionMapSettings } from './crossSectionWorkspaceDefaults'
import type { useCrossSectionGeneration } from './useCrossSectionGeneration'
import type { useCrossSectionSelection } from './useCrossSectionSelection'
import type { useCrossSectionWorkspaceUi } from './useCrossSectionWorkspaceUi'
import { useCrossSectionDraftRetention } from './useCrossSectionDraftRetention'

type Options = {
  reviewedComparison?: string
  restoreReview(key?: string): void
  invalidateReview(): void
  projectSession: HydraulicProjectWorkspaceValue['projectSession']
  projectDocument: HydraulicProjectWorkspaceValue['projectDocument']
  assessmentWorkflow: ReturnType<typeof useAssessmentWorkflow>
  assessmentInterval: number
  assessmentRunOverride: number | null
  settings: CrossSectionFigureSettings
  mapSettings: FigureSettings
  chartMarkup?: ChartMarkup
  selectedLine: CrossSectionLine | null
  selectedAssessmentLineId: string
  setAssessmentInterval: Dispatch<SetStateAction<number>>
  setAssessmentRunOverride: Dispatch<SetStateAction<number | null>>
  setSettings: Dispatch<SetStateAction<CrossSectionFigureSettings>>
  setMapSettings: Dispatch<SetStateAction<FigureSettings>>
  setChartMarkup: Dispatch<SetStateAction<ChartMarkup | undefined>>
  generation: ReturnType<typeof useCrossSectionGeneration>
  selection: ReturnType<typeof useCrossSectionSelection>
  ui: ReturnType<typeof useCrossSectionWorkspaceUi>
  appendNotices(notices: IngestNotice[]): void
}

export function useCrossSectionWorkspaceLifecycle(options: Options) {
  const { centerlineId, direction, startStation, overrides } = options.assessmentWorkflow.state
  const workspaceDraft = useCrossSectionDraftRetention({
    reviewedComparison: options.reviewedComparison,
    restoreReview: options.restoreReview,
    assessment: { centerlineId, direction, startStation, overrides, interval: options.assessmentInterval, run: options.assessmentRunOverride ?? undefined },
    restoreAssessment: (assessment) => {
      const interval = assessment?.interval ?? 1
      options.setAssessmentInterval(interval)
      options.setAssessmentRunOverride(assessment?.run ?? null)
      options.assessmentWorkflow.load(assessment ?? {}, interval)
    },
    settings: options.settings,
    mapSettings: options.mapSettings,
    chartMarkup: options.chartMarkup,
    selectedLine: options.selectedLine,
    selectedAssessmentLineId: options.selectedAssessmentLineId,
    projectSession: options.projectSession,
    projectDocument: options.projectDocument,
    setSettings: options.setSettings,
    setMapSettings: options.setMapSettings,
    setChartMarkup: options.setChartMarkup,
    loadSelection: options.selection.loadSelection,
    invalidateFigures: options.generation.invalidateFigures,
  })
  const projectInputs = createHydraulicProjectInputActions({
    assessmentId: options.projectSession.assessmentId,
    overlays: options.projectDocument.overlays,
    ingest: options.projectSession.ingest,
    removeCondition: options.projectSession.removeCondition,
    renameCondition: options.projectSession.renameCondition,
    applyProjectionOverride: options.projectSession.applyProjectionOverride,
    changeRole: options.projectSession.changeRole,
    changeRun: options.projectSession.changeRun,
    setOverlays: options.projectDocument.setOverlays,
    onFilesChanged: () => {
      options.invalidateReview()
      options.generation.invalidateFigures()
      options.assessmentWorkflow.invalidate(options.assessmentInterval)
    },
    onSelectionChanged: options.generation.invalidateFigures,
    onAssessmentSourceChanged: () =>
      options.assessmentWorkflow.clear(options.assessmentInterval),
    setBusy: options.ui.setBusy,
    appendNotices: options.appendNotices,
  })

  const changeAssessmentInterval = (interval: number) => {
    options.setAssessmentInterval(interval)
    options.assessmentWorkflow.clear(interval)
  }
  const resetProject = () => {
    options.restoreReview()
    options.projectSession.reset()
    options.projectDocument.resetDocument()
    options.assessmentWorkflow.reset(1)
    options.setSettings(createDefaultCrossSectionSettings())
    options.setMapSettings(createDefaultCrossSectionMapSettings())
    options.setChartMarkup(undefined)
    options.setAssessmentInterval(1)
    options.setAssessmentRunOverride(null)
    options.generation.invalidateFigures()
    options.selection.loadSelection(null, '')
    options.ui.resetForProject()
  }

  return {
    workspaceDraft,
    projectInputs,
    changeAssessmentInterval,
    resetProject,
  }
}
