import type { Dispatch, SetStateAction } from 'react'
import type {
  PlanViewResultScene,
  PlanViewResultSettings,
} from '../../core/types'
import type { usePlanViewAnnotations } from './usePlanViewAnnotations'
import type { usePlanViewFigureDocument } from './usePlanViewFigureDocument'
import type { usePlanViewFigureSet } from './usePlanViewFigureSet'
import type { usePlanViewStationing } from './usePlanViewStationing'
import type { useHydraulicProjectWorkspace } from '../project-workspace/useHydraulicProjectWorkspace'
import { useWorkspaceDraftRetention } from '../project-workspace/useWorkspaceDraftRetention'
import type { useCenterlineStationingSource } from '../stationing/useCenterlineStationingSource'
import type { useMapElementController } from '../figures/useMapElementController'
import { planViewResultWorkspaceDraft } from './planViewResultWorkspaceDraft'
import type { PlanViewParameterStyleRegistry } from './planViewParameterStyles'

const initialSource = planViewResultWorkspaceDraft.serializeDraft(planViewResultWorkspaceDraft.createInitialDraft())

type Options = {
  settings: PlanViewResultSettings
  mode: 'figure' | 'set'
  reviewedSource: string | undefined
  restoreSourceReview(key: string | undefined, mode?: 'figure' | 'set'): void
  setSettings: Dispatch<SetStateAction<PlanViewResultSettings>>
  parameterStyles: PlanViewParameterStyleRegistry
  setParameterStyles: Dispatch<SetStateAction<PlanViewParameterStyleRegistry>>
  scenarios: ReturnType<typeof useHydraulicProjectWorkspace>['projectSession']['scenarios']
  projectSession: ReturnType<typeof useHydraulicProjectWorkspace>['projectSession']
  projectDocument: ReturnType<typeof useHydraulicProjectWorkspace>['projectDocument']
  figureSet: ReturnType<typeof usePlanViewFigureSet>
  figureDocument: ReturnType<typeof usePlanViewFigureDocument>
  stationingSource: ReturnType<typeof useCenterlineStationingSource>
  stationing: ReturnType<typeof usePlanViewStationing>
  annotations: ReturnType<typeof usePlanViewAnnotations>
  elements: ReturnType<typeof useMapElementController<PlanViewResultSettings>>
  setScene: Dispatch<SetStateAction<PlanViewResultScene | null>>
}

export function usePlanViewWorkspacePersistence(options: Options) {
  const snapshot = {
    mode: options.mode,
    settings: options.settings,
    reviewedSource: options.reviewedSource,
    parameterStyles: options.parameterStyles,
    scenarioSelection: {
      baselineId: options.projectSession.baselineId,
      comparisonId: options.projectSession.comparisonId,
      assessmentId: options.projectSession.assessmentId,
      runByScenario: options.projectSession.runByScenario,
      labels: Object.fromEntries(
        options.scenarios.map((scenario) => [scenario.key, scenario.label]),
      ),
      crsOverrides: options.projectSession.crsOverrides,
    },
    project: options.projectDocument.document,
    figureSet: options.figureSet.figureSet,
    figureDocument: options.figureDocument.settings,
    stationingSource: { ...options.stationingSource.state },
    annotations: options.annotations.singleAnnotations,
    annotationDefaults: options.annotations.annotationDefaults,
  }
  const hydrateDraft = (
    loaded: ReturnType<typeof planViewResultWorkspaceDraft.parseDraft>,
  ) => {
    options.setSettings(loaded.settings)
    options.restoreSourceReview(loaded.reviewedSource, loaded.mode ?? (loaded.reviewedSource ? 'figure' : 'set'))
    options.setParameterStyles(loaded.parameterStyles)
    options.projectDocument.loadDocument(loaded.project)
    options.projectSession.loadSelection(loaded.scenarioSelection)
    options.figureSet.load(loaded.figureSet ?? options.figureSet.figureSet)
    options.figureDocument.load(loaded.figureDocument)
    options.stationingSource.load(loaded.stationingSource ?? {})
    options.annotations.load(loaded)
    options.elements.clearHistory()
    options.stationing.clearSelection()
    options.setScene(null)
  }
  const draftRetention = useWorkspaceDraftRetention({
    module: planViewResultWorkspaceDraft,
    initialSource,
    snapshot,
    hydrate: hydrateDraft,
  })
  return { draftRetention }
}
