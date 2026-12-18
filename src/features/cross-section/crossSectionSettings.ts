import type { ComparisonTimesteps } from '../../core/types'
import {
  createDefaultChartAxesSettings,
  createDefaultChartLegendSettings,
} from '../../core/chartStyle'
import type {
  ChartLegendPosition,
  ChartLegendPlacements,
  ChartLineStyle,
} from '../../core/contracts/chartStyle'
import { defaultChartTextStyles, resolveTextOverrides, type ChartTextStyle } from '../../core/figureTextStyle'

export const CROSS_SECTION_TEXT_LABELS = {
  title: 'Title',
  legend: 'Legend',
  axisTitles: 'Axis titles',
  axisTicks: 'Axis tick labels',
  section: 'Section name',
  direction: 'Looking direction note',
  averages: 'Average WSE labels',
  difference: 'WSE rise/drop label',
} as const

export type CrossSectionTextTarget = keyof typeof CROSS_SECTION_TEXT_LABELS

export type CrossSectionLineStyle = ChartLineStyle
export type CrossSectionSeriesKey =
  | 'existing-ground'
  | 'proposed-ground'
  | 'existing-wse'
  | 'proposed-wse'

export type CrossSectionFigureSettings = {
  timesteps?: ComparisonTimesteps
  orientation: 'landscape' | 'portrait'
  dryDepth: number
  sampleSpacing: number
  title: string
  sectionName: string
  lookingDirection: 'downstream' | 'upstream'
  downstreamSide: 'left' | 'right'
  showGrid: boolean
  xGridSpacing: number | null
  yGridSpacing: number | null
  showLegend: boolean
  showExistingGround: boolean
  showProposedGround: boolean
  showExistingWse: boolean
  showProposedWse: boolean
  showAverageWse: boolean
  showDifferenceArrow: boolean
  existingGroundStyle: CrossSectionLineStyle
  proposedGroundStyle: CrossSectionLineStyle
  existingWseStyle: CrossSectionLineStyle
  proposedWseStyle: CrossSectionLineStyle
  arrowColor: string
  textColor: string
  fontSize: number
  textStyles?: Partial<Record<CrossSectionTextTarget, Partial<ChartTextStyle>>>
  yMinimum: number | null
  yMaximum: number | null
  xAxisLabel: string
  yAxisLabel: string
  gridColor: string
  plotBackgroundColor: string
  frameColor: string
  frameWidth: number
  legendPosition: ChartLegendPosition
  legendPlacements?: ChartLegendPlacements
  legendBackgroundColor: string
  legendBackgroundOpacity: number
  legendBorderColor: string
  existingGroundLabel: string
  proposedGroundLabel: string
  existingWseLabel: string
  proposedWseLabel: string
  seriesOrder: CrossSectionSeriesKey[]
}

export function crossSectionTextStyles(settings: CrossSectionFigureSettings) {
  const defaults = defaultChartTextStyles(settings.fontSize, settings.textColor)
  const base = defaults.axisTicks
  const section: ChartTextStyle = { ...base, size: Math.max(14, base.size - 2), weight: 600 }
  const styles = {
    ...defaults,
    section,
    direction: { ...base, size: Math.max(13, base.size - 3) },
    averages: { ...section, color: settings.existingWseStyle.color },
    difference: { ...section, weight: 700 as const, color: settings.arrowColor },
  }
  return resolveTextOverrides(styles, settings.textStyles)
}

export const CROSS_SECTION_DEFAULT_SERIES_LABELS = {
  'existing-ground': '{baseline} Ground',
  'proposed-ground': '{comparison} Ground',
  'existing-wse': '{baselineRun} WSE',
  'proposed-wse': '{comparisonRun} WSE',
} as const

export function createDefaultCrossSectionSettings(): CrossSectionFigureSettings {
  const axes = createDefaultChartAxesSettings('Elevation (feet)')
  const legend = createDefaultChartLegendSettings()
  return {
    orientation: 'landscape',
    dryDepth: 0,
    sampleSpacing: 1,
    title: 'Water-Surface Elevation Comparison',
    sectionName: 'Assessment Section',
    lookingDirection: 'downstream',
    downstreamSide: 'right',
    showGrid: true,
    xGridSpacing: axes.xGridSpacing,
    yGridSpacing: axes.yGridSpacing,
    showLegend: true,
    showExistingGround: true,
    showProposedGround: true,
    showExistingWse: true,
    showProposedWse: true,
    showAverageWse: true,
    showDifferenceArrow: true,
    existingGroundStyle: {
      color: '#b8862b',
      width: 2.5,
      dash: [12, 7],
    },
    proposedGroundStyle: {
      color: '#6f4728',
      width: 3,
      dash: [],
    },
    existingWseStyle: {
      color: '#00a2c7',
      width: 2.5,
      dash: [12, 4, 2, 4],
    },
    proposedWseStyle: {
      color: '#155da8',
      width: 2.5,
      dash: [10, 6],
    },
    arrowColor: '#c62828',
    textColor: '#17263b',
    fontSize: 18,
    yMinimum: axes.yMinimum,
    yMaximum: axes.yMaximum,
    xAxisLabel: axes.xLabel,
    yAxisLabel: axes.yLabel,
    gridColor: axes.gridColor,
    plotBackgroundColor: axes.plotBackgroundColor,
    frameColor: axes.frameColor,
    frameWidth: axes.frameWidth,
    legendPosition: legend.position,
    legendBackgroundColor: legend.backgroundColor,
    legendBackgroundOpacity: legend.backgroundOpacity,
    legendBorderColor: legend.borderColor,
    existingGroundLabel: CROSS_SECTION_DEFAULT_SERIES_LABELS['existing-ground'],
    proposedGroundLabel: CROSS_SECTION_DEFAULT_SERIES_LABELS['proposed-ground'],
    existingWseLabel: CROSS_SECTION_DEFAULT_SERIES_LABELS['existing-wse'],
    proposedWseLabel: CROSS_SECTION_DEFAULT_SERIES_LABELS['proposed-wse'],
    seriesOrder: [
      'existing-ground',
      'proposed-ground',
      'existing-wse',
      'proposed-wse',
    ],
  }
}
