import type {
  PlanViewResultSettings,
  ScalarResultMetadata,
} from '../../core/types'
import { withPlanViewOutputSettings } from './planViewOutputSettings'

export const PLAN_VIEW_PARAMETER_STYLE_KEYS = [
  'ramp',
  'showResultFill',
  'legendMin',
  'legendMax',
  'scalarLegendInterval',
  'showContours',
  'contourInterval',
  'contourColor',
  'contourWidth',
  'contourPattern',
  'meshLineColor',
  'meshLineWidth',
  'meshLineOpacity',
  'meshLinePattern',
  'velocityVectors',
] as const satisfies readonly (keyof PlanViewResultSettings)[]

export type PlanViewParameterStyleKey =
  (typeof PLAN_VIEW_PARAMETER_STYLE_KEYS)[number]

export type PlanViewParameterStyle = Pick<
  PlanViewResultSettings,
  PlanViewParameterStyleKey
>

export type PlanViewParameterStyleRegistry = Record<
  string,
  PlanViewParameterStyle
>

const parameterStyleKeys = new Set<keyof PlanViewResultSettings>(
  PLAN_VIEW_PARAMETER_STYLE_KEYS,
)

export function isPlanViewParameterStyleKey(
  key: keyof PlanViewResultSettings,
): key is PlanViewParameterStyleKey {
  return parameterStyleKeys.has(key)
}

export function capturePlanViewParameterStyle(
  settings: PlanViewResultSettings,
): PlanViewParameterStyle {
  return {
    ramp: settings.ramp,
    showResultFill: settings.showResultFill,
    legendMin: settings.legendMin,
    legendMax: settings.legendMax,
    scalarLegendInterval: settings.scalarLegendInterval,
    showContours: settings.showContours,
    contourInterval: settings.contourInterval,
    contourColor: settings.contourColor,
    contourWidth: settings.contourWidth,
    contourPattern: settings.contourPattern,
    meshLineColor: settings.meshLineColor,
    meshLineWidth: settings.meshLineWidth,
    meshLineOpacity: settings.meshLineOpacity,
    meshLinePattern: settings.meshLinePattern,
    velocityVectors: { ...settings.velocityVectors },
  }
}

export function withPlanViewParameterStyle(
  settings: PlanViewResultSettings,
  style: PlanViewParameterStyle,
): PlanViewResultSettings {
  return {
    ...settings,
    ...style,
    velocityVectors: { ...style.velocityVectors },
  }
}

export function settingsForPlanViewOutput(
  baseSettings: PlanViewResultSettings,
  output: ScalarResultMetadata,
  registry: PlanViewParameterStyleRegistry,
): PlanViewResultSettings {
  const outputSettings = withPlanViewOutputSettings(
    structuredClone(baseSettings),
    output,
  )
  const savedStyle = registry[output.paramName]
  return savedStyle
    ? withPlanViewParameterStyle(outputSettings, savedStyle)
    : outputSettings
}

export function updatePlanViewParameterStyle(
  registry: PlanViewParameterStyleRegistry,
  settings: PlanViewResultSettings,
): PlanViewParameterStyleRegistry {
  return {
    ...registry,
    [settings.resultParameter]: capturePlanViewParameterStyle(settings),
  }
}

export function withPlanViewSiteLayout(
  result: PlanViewResultSettings,
  site: PlanViewResultSettings,
): PlanViewResultSettings {
  return {
    ...site,
    ...capturePlanViewParameterStyle(result),
    resultParameter: result.resultParameter,
    timestep: result.timestep,
    titleTemplate: result.titleTemplate,
    elementStyles: {
      ...site.elementStyles,
      diffLegend: {
        ...site.elementStyles.diffLegend,
        title: result.elementStyles.diffLegend.title,
        units: result.elementStyles.diffLegend.units,
      },
    },
  }
}
