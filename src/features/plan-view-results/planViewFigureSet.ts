import type { FigureSetDocument, FigureSetItem } from '../../core/types'
import { FINAL_TIMESTEP, resultTimestepKeys, timestepLabel } from '../../core/hydraulics/resultTimesteps'
import type { HydraulicEngine } from '../../core/hydraulicEngine'
import { runDisplayName } from '../../core/hydraulicEngine'
import type { MapAnnotation, PlanViewResultSettings } from '../../core/types'
import {
  isPlanViewGeometryOutput,
  planViewGeometryOutputOptions,
} from '../../core/hydraulics/planViewGeometryResults'
import {
  settingsForPlanViewOutput,
  type PlanViewParameterStyleRegistry,
} from './planViewParameterStyles'

export const PLAN_VIEW_FIGURE_SET_RECIPE_ID = 'plan-view-scalar-results'

export type PlanViewFigureSetSelection =
  | {
      kind: 'scalar'
      scenarioId: string
      runIndex: number
      timestep?: string
      resultParameter: string
    }
  | {
      kind: 'geometry'
      scenarioId: string
      resultParameter: string
    }

export type PlanViewFigureSetItem = FigureSetItem<
  PlanViewFigureSetSelection,
  PlanViewResultSettings
> & { annotations?: MapAnnotation[] }

const BATCH_VIEW_KEYS = ['orientation', 'zoom', 'rotation', 'basemapOpacity', 'panX', 'panY', 'showOverlays'] as const
type BatchViewKey = (typeof BATCH_VIEW_KEYS)[number]
export type PlanViewBatchView = Partial<Pick<PlanViewResultSettings, BatchViewKey>>

export function changedBatchView(previous: PlanViewResultSettings, next: PlanViewResultSettings): PlanViewBatchView {
  return Object.fromEntries(BATCH_VIEW_KEYS.filter(key => previous[key] !== next[key]).map(key => [key, next[key]]))
}

export function readBatchView(value: unknown): PlanViewBatchView {
  if (!value || typeof value !== 'object') return {}
  const view = value as PlanViewBatchView
  return Object.fromEntries(BATCH_VIEW_KEYS.filter(key => {
    const setting = view[key]
    if (key === 'showOverlays') return typeof setting === 'boolean'
    return key === 'orientation' ? setting === 'portrait' || setting === 'landscape'
      : typeof setting === 'number' && Number.isFinite(setting)
  }).map(key => [key, view[key]]))
}

export type PlanViewFigureSetDocument = FigureSetDocument<PlanViewFigureSetItem> & {
  view?: PlanViewBatchView
  scope?: PlanViewFigureSetScope
}

export type PlanViewFigureSetScope = {
  scenarioIds: string[]
  runIndicesByScenario: Record<string, number[]>
  resultParametersByScenario: Record<string, string[]>
  timestepsByScenario?: Record<string, string[]>
}

export type PlanViewFigureSetCatalog = Pick<
  HydraulicEngine,
  'condition' | 'runOptions' | 'scalarResultOptions'
>

function itemId(selection: PlanViewFigureSetSelection) {
  return [
    PLAN_VIEW_FIGURE_SET_RECIPE_ID,
    selection.scenarioId,
    selection.kind === 'scalar' ? selection.runIndex : 'geometry',
    selection.resultParameter,
    ...(selection.kind === 'scalar' && selection.timestep ? [selection.timestep] : []),
  ].map(encodeURIComponent).join(':')
}

function itemSettings(
  baseSettings: PlanViewResultSettings,
  result: {
    paramName: string
    label: string
    units: string
    defaultRamp: PlanViewResultSettings['ramp']
  },
  parameterStyles: PlanViewParameterStyleRegistry,
) {
  return settingsForPlanViewOutput(baseSettings, result, parameterStyles)
}

export function expandPlanViewFigureSet(
  catalog: PlanViewFigureSetCatalog,
  scope: PlanViewFigureSetScope,
  baseSettings: PlanViewResultSettings,
  parameterStyles: PlanViewParameterStyleRegistry = {},
): PlanViewFigureSetItem[] {
  const items: PlanViewFigureSetItem[] = []
  for (const scenarioId of scope.scenarioIds) {
    const condition = catalog.condition(scenarioId)
    const runs = catalog.runOptions(scenarioId)
    const runIndices = scope.runIndicesByScenario[scenarioId] ?? []
    const parameters = scope.resultParametersByScenario[scenarioId] ?? []
    const geometryOptions = planViewGeometryOutputOptions(condition)
    for (const result of geometryOptions) {
      if (!parameters.includes(result.paramName)) continue
      const selection: PlanViewFigureSetSelection = {
        kind: 'geometry',
        scenarioId,
        resultParameter: result.paramName,
      }
      const title = [condition?.label ?? scenarioId, result.label].join(' - ')
      items.push({
        id: itemId(selection),
        recipeId: PLAN_VIEW_FIGURE_SET_RECIPE_ID,
        figureId: 'plan-view-hydraulic-results',
        title,
        caption: title,
        included: true,
        selection,
        settings: itemSettings(baseSettings, result, parameterStyles),
      })
    }
    for (const runIndex of runIndices) {
      const run = runs[runIndex]
      if (!run) continue
      const options = catalog.scalarResultOptions(scenarioId, runIndex)
      for (const resultParameter of parameters) {
        if (isPlanViewGeometryOutput(resultParameter)) continue
        const result = options.find(
          (option) => option.paramName === resultParameter,
        )
        if (!result) continue
        const selectedTimes = scope.timestepsByScenario?.[scenarioId] ?? [FINAL_TIMESTEP]
        const available = resultTimestepKeys(run.run.params?.[resultParameter])
        for (const timestep of selectedTimes) {
          if (timestep !== FINAL_TIMESTEP && (!available.includes(timestep) ||
            (timestep === available.at(-1) && selectedTimes.includes(FINAL_TIMESTEP)))) continue
          const selection: PlanViewFigureSetSelection = {
            kind: 'scalar',
            scenarioId,
            runIndex,
            resultParameter,
            ...(timestep !== FINAL_TIMESTEP && { timestep }),
          }
          const title = [
            condition?.label ?? scenarioId,
            runDisplayName(run.run.name),
            result.label,
            ...(selection.timestep ? [timestepLabel(selection.timestep)] : []),
          ].join(' - ')
          items.push({
            id: itemId(selection),
            recipeId: PLAN_VIEW_FIGURE_SET_RECIPE_ID,
            figureId: 'plan-view-hydraulic-results',
            title,
            caption: title,
            included: true,
            selection,
            settings: { ...itemSettings(baseSettings, result, parameterStyles), timestep: selection.timestep },
          })
        }
      }
    }
  }
  return items
}

export function createPlanViewFigureSetDocument(
  items: PlanViewFigureSetItem[] = [],
): PlanViewFigureSetDocument {
  return {
    id: 'plan-view-results-set',
    name: 'Plan-View Hydraulic Results',
    items,
  }
}
