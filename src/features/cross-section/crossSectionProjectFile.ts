import { parseComparisonTimesteps } from '../../core/hydraulics/resultTimesteps'
import { CROSS_SECTION_FIGURE_ID } from '../../core/figureIds'
import { validTextOverrides } from '../../core/figureTextStyle'
import type { CrossSectionLine } from '../../core/types'
import { COLOR_RAMP_KEYS } from '../../core/colorRamps'
import type { CrossSectionMapView } from './crossSectionWorkspaceDefaults'
import type { ChartMarkup } from '../../core/chartMarkup'
import { parseChartMarkup } from '../../core/projectFiles/chartMarkupValidation'
import { bool, finite, oneOf, ranged, shape } from '../../core/projectFiles/validationPrimitives'
import type { HydraulicProjectDocument } from '../project-document/hydraulicProjectDocument'
import type { ScenarioSelection } from '../project-session/useProjectSession'
import {
  createDefaultCrossSectionSettings,
  CROSS_SECTION_TEXT_LABELS,
  type CrossSectionFigureSettings,
} from './crossSectionSettings'
import { assertValidChartStyle, validChartLegendPlacements } from '../../core/chartStyle'
import { assessmentWorkflow } from '../../core/projectFiles/documentValidation'
import type { PersistedAssessmentWorkflow } from '../assessment-lines/useAssessmentWorkflow'
import {
  crossSectionChartAxes,
  crossSectionChartLayout,
  crossSectionChartLegend,
  crossSectionChartSeries,
} from './crossSectionChartStyle'

export const CROSS_SECTION_PROJECT_VERSION = 2

export type CrossSectionAssessmentDraft = PersistedAssessmentWorkflow & {
  interval: number
  run?: number
}

export type CrossSectionProjectState = {
  reviewedComparison?: string
  assessment?: CrossSectionAssessmentDraft
  settings: CrossSectionFigureSettings
  mapView?: Partial<CrossSectionMapView>
  chartMarkup?: ChartMarkup
  selectedLine: CrossSectionLine | null
  selectedAssessmentLineId: string
  scenarioSelection: ScenarioSelection
  project: HydraulicProjectDocument
}

type CrossSectionProjectEnvelope = CrossSectionProjectState & {
  version: number
  figureId: typeof CROSS_SECTION_FIGURE_ID
}

function finitePoint(point: unknown) {
  if (!point || typeof point !== 'object') return false
  const value = point as { x?: unknown; y?: unknown }
  return Number.isFinite(value.x) && Number.isFinite(value.y)
}

function validLine(line: unknown): line is CrossSectionLine | null {
  if (line == null) return true
  if (!line || typeof line !== 'object') return false
  const value = line as Partial<CrossSectionLine>
  return (
    typeof value.id === 'string' &&
    typeof value.label === 'string' &&
    (value.direction === 'a-to-b' || value.direction === 'b-to-a') &&
    Array.isArray(value.points) &&
    value.points.length >= 2 &&
    value.points.every(finitePoint)
  )
}

function hydrateSettings(value: unknown): CrossSectionFigureSettings {
  if (!value || typeof value !== 'object') {
    throw new Error('Cross-section settings are missing.')
  }
  const incoming = value as Partial<CrossSectionFigureSettings>
  if (!validChartLegendPlacements(incoming.legendPlacements)) throw new Error('Cross-section legend placements are malformed.')
  if (!validTextOverrides(incoming.textStyles, CROSS_SECTION_TEXT_LABELS)) {
    throw new Error('Cross-section text styles are malformed.')
  }
  const defaults = createDefaultCrossSectionSettings()
  const validSeriesOrder = Array.isArray(incoming.seriesOrder)
    && incoming.seriesOrder.length === defaults.seriesOrder.length
    && new Set(incoming.seriesOrder).size === defaults.seriesOrder.length
    && incoming.seriesOrder.every((key) => defaults.seriesOrder.includes(key))
  const settings = {
    ...defaults,
    ...incoming,
    ...(incoming.timesteps !== undefined && { timesteps: parseComparisonTimesteps(incoming.timesteps) }),
    title: incoming.title === '100-Year Water-Surface Elevation Comparison' ? defaults.title : incoming.title ?? defaults.title,
    existingGroundLabel: incoming.existingGroundLabel === 'Existing Ground' ? defaults.existingGroundLabel : incoming.existingGroundLabel ?? defaults.existingGroundLabel,
    proposedGroundLabel: incoming.proposedGroundLabel === 'Proposed Ground' ? defaults.proposedGroundLabel : incoming.proposedGroundLabel ?? defaults.proposedGroundLabel,
    existingWseLabel: incoming.existingWseLabel === 'Existing 100-Year WSE' ? defaults.existingWseLabel : incoming.existingWseLabel ?? defaults.existingWseLabel,
    proposedWseLabel: incoming.proposedWseLabel === 'Proposed 100-Year WSE' ? defaults.proposedWseLabel : incoming.proposedWseLabel ?? defaults.proposedWseLabel,
    existingGroundStyle: {
      ...defaults.existingGroundStyle,
      ...incoming.existingGroundStyle,
    },
    proposedGroundStyle: {
      ...defaults.proposedGroundStyle,
      ...incoming.proposedGroundStyle,
    },
    existingWseStyle: {
      ...defaults.existingWseStyle,
      ...incoming.existingWseStyle,
    },
    proposedWseStyle: {
      ...defaults.proposedWseStyle,
      ...incoming.proposedWseStyle,
    },
    seriesOrder: validSeriesOrder ? incoming.seriesOrder! : defaults.seriesOrder,
  }
  if (
    !Number.isFinite(settings.dryDepth) ||
    settings.dryDepth < 0 ||
    !Number.isFinite(settings.sampleSpacing) ||
    settings.sampleSpacing <= 0 ||
    !Number.isFinite(settings.fontSize) ||
    settings.fontSize < 8
  ) {
    throw new Error('Cross-section settings contain invalid numeric values.')
  }
  assertValidChartStyle({
    layout: crossSectionChartLayout(settings),
    legend: crossSectionChartLegend(settings),
    axes: crossSectionChartAxes(settings),
    lines: crossSectionChartSeries(settings).map((series) => series.style),
  })
  return settings
}

export function serializeCrossSectionProject(
  state: CrossSectionProjectState,
) {
  const envelope: CrossSectionProjectEnvelope = {
    version: CROSS_SECTION_PROJECT_VERSION,
    figureId: CROSS_SECTION_FIGURE_ID,
    ...state,
    ...(state.chartMarkup ? { chartMarkup: parseChartMarkup(state.chartMarkup) } : {}),
  }
  return JSON.stringify(envelope, null, 2)
}

export function parseCrossSectionProject(
  text: string,
): CrossSectionProjectState {
  const parsed = JSON.parse(text) as Partial<CrossSectionProjectEnvelope>
  if (parsed.figureId !== CROSS_SECTION_FIGURE_ID) {
    throw new Error('This is not a Cross-Section Comparison project file.')
  }
  if (![1, CROSS_SECTION_PROJECT_VERSION].includes(Number(parsed.version))) {
    throw new Error(
      `Cross-section project version ${String(parsed.version)} is not supported.`,
    )
  }
  if (!validLine(parsed.selectedLine)) {
    throw new Error('The saved cross-section line is malformed.')
  }
  if (
    !parsed.scenarioSelection ||
    typeof parsed.scenarioSelection !== 'object' ||
    !parsed.project ||
    !Array.isArray(parsed.project.overlays)
  ) {
    throw new Error('The saved hydraulic project state is malformed.')
  }
  const assessment = parsed.assessment
  const stationing = assessment ? assessmentWorkflow(assessment, 'Cross-section assessment') : undefined
  return {
    ...(typeof parsed.reviewedComparison === 'string' ? { reviewedComparison: parsed.reviewedComparison } : {}),
    ...(assessment && stationing && {
      assessment: {
        ...stationing,
        interval: Number.isFinite(assessment.interval) && assessment.interval > 0 ? assessment.interval : 1,
        ...(Number.isInteger(assessment.run) && Number(assessment.run) >= 0 ? { run: assessment.run } : {}),
      },
    }),
    settings: hydrateSettings(parsed.settings),
    ...(parsed.chartMarkup !== undefined ? { chartMarkup: parseChartMarkup(parsed.chartMarkup) } : {}),
    ...(parsed.mapView !== undefined ? {
      mapView: shape(parsed.mapView, 'Cross-section map view', {
        orientation: oneOf(['landscape', 'portrait']),
        zoom: ranged(0.35, 4),
        rotation: ranged(-180, 180),
        basemapOpacity: ranged(0, 1),
        panX: finite,
        panY: finite,
        differenceRamp: oneOf(COLOR_RAMP_KEYS),
        showResultFill: bool,
      }),
    } : {}),
    selectedLine: parsed.selectedLine ?? null,
    selectedAssessmentLineId:
      typeof parsed.selectedAssessmentLineId === 'string'
        ? parsed.selectedAssessmentLineId
        : '',
    scenarioSelection: parsed.scenarioSelection as ScenarioSelection,
    project: parsed.project,
  }
}
