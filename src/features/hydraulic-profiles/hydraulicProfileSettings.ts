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
import { isLongitudinalComparisonSlot } from '../../core/hydraulic-profiles/longitudinalProfileComparison'
import type { ProfileTimestepsByView } from './profileTimesteps'
import {
  createDefaultLongitudinalStationingSettings,
  type HydraulicProfileView,
  type LongitudinalStationingSettings,
} from '../../core/types'

export type HydraulicProfileLineStyle = ChartLineStyle

export const PROFILE_TEXT_LABELS = {
  legend: 'Legend',
  title: 'Title',
  subtitle: 'Subtitle',
  axisTitles: 'Axis titles',
  axisTicks: 'Axis tick labels',
  thalweg: 'Thalweg label',
  direction: 'Looking direction note',
  station: 'Station marker labels',
} as const

export type HydraulicProfileTextTarget = keyof typeof PROFILE_TEXT_LABELS

export type HydraulicProfileFigureSettings = {
  orientation: 'landscape' | 'portrait'
  title: string
  figureSubtitles?: Record<string, string>
  profileTimesteps?: ProfileTimestepsByView
  sectionStationOverrides?: Record<string, number | null>
  lookingDirection: 'downstream' | 'upstream'
  reverseCrossSectionAxis: boolean
  reverseLongitudinalAxis: boolean
  showGrid: boolean
  xGridSpacing: number | null
  yGridSpacing: number | null
  showLegend: boolean
  showEarthFill: boolean
  showInundation: boolean
  groundFillOpacity: number
  waterFillOpacity: number
  showThalweg: boolean
  yMinimum: number | null
  xMinimum: number | null
  xMaximum: number | null
  longitudinalXMinimum: number | null
  longitudinalXMaximum: number | null
  longitudinalYMinimum: number | null
  longitudinalYMaximum: number | null
  yMaximum: number | null
  fontSize: number
  textColor: string
  textStyles?: Partial<Record<HydraulicProfileTextTarget, Partial<ChartTextStyle>>>
  earthFillGroundSlot: number | null
  clipWseAtGround: boolean
  wseClippingGroundSlot: number | null
  inundationGroundSlot: number | null
  inundationSurfaceSlot: number | null
  lineStyles: HydraulicProfileLineStyle[]
  lineVisibility: boolean[]
  lineOrder: number[]
  comparisonLineOrder?: number[]
  lineLabels?: Partial<Record<HydraulicProfileView, Record<number, string>>>
  comparisonLineOverrides?: Partial<Record<number, { style?: HydraulicProfileLineStyle; visible?: boolean }>>
  legendPosition: ChartLegendPosition
  legendPlacements?: ChartLegendPlacements
  legendBackgroundColor: string
  legendBackgroundOpacity: number
  legendBorderColor: string
  xAxisLabel: string
  yAxisLabel: string
  gridColor: string
  plotBackgroundColor: string
  frameColor: string
  frameWidth: number
  longitudinalStationing: LongitudinalStationingSettings
}

const LINE_COLORS = [
  '#7a5a36',
  '#1769aa',
  '#2c9c62',
  '#a63dd3',
  '#ef941a',
  '#168c9b',
  '#c0443e',
  '#6477c9',
  '#5f7d3d',
  '#7c4f9f',
  '#3f6978',
  '#9b5b3f',
  '#536f9d',
]

export function hydraulicProfileTextStyles(settings: HydraulicProfileFigureSettings, thalwegColor?: string) {
  const defaults = defaultChartTextStyles(settings.fontSize, settings.textColor)
  const base = defaults.axisTicks
  const secondarySize = Math.max(13, base.size - 3)
  const styles: Record<HydraulicProfileTextTarget, ChartTextStyle> = {
    ...defaults,
    thalweg: { ...base, size: secondarySize, weight: 600, color: thalwegColor ?? base.color },
    direction: { ...base, size: Math.max(14, base.size - 2), weight: 600 },
    station: { ...base, size: secondarySize, weight: 600 },
  }
  return resolveTextOverrides(styles, settings.textStyles)
}

export function defaultHydraulicProfileLineStyle(slot: number): HydraulicProfileLineStyle {
  if (isLongitudinalComparisonSlot(slot)) {
    const color = slot === -1 ? '#5f7d3d' : slot === -2 ? '#168c9b' : LINE_COLORS[(-slot - 3) % LINE_COLORS.length]
    return { color, width: 2.5, dash: [10, 6] }
  }
  return {
    color: LINE_COLORS[slot % LINE_COLORS.length],
    width: slot === 0 ? 3 : 2.25,
    dash: slot >= 4 ? [10, 6] : [],
  }
}

export function hydraulicProfileLineStyle(
  settings: HydraulicProfileFigureSettings,
  slot: number,
) {
  if (isLongitudinalComparisonSlot(slot)) {
    return settings.comparisonLineOverrides?.[slot]?.style ?? defaultHydraulicProfileLineStyle(slot)
  }
  return settings.lineStyles[slot] ?? defaultHydraulicProfileLineStyle(slot)
}

export function createDefaultHydraulicProfileSettings(): HydraulicProfileFigureSettings {
  const axes = createDefaultChartAxesSettings()
  const legend = createDefaultChartLegendSettings()
  return {
    orientation: 'landscape',
    title: 'Hydraulic Cross Section',
    lookingDirection: 'downstream',
    reverseCrossSectionAxis: false,
    reverseLongitudinalAxis: false,
    showGrid: true,
    xGridSpacing: axes.xGridSpacing,
    yGridSpacing: axes.yGridSpacing,
    showLegend: true,
    showEarthFill: true,
    showInundation: true,
    groundFillOpacity: 100,
    waterFillOpacity: 22,
    showThalweg: true,
    yMinimum: null,
    xMinimum: null,
    xMaximum: null,
    longitudinalXMinimum: null,
    longitudinalXMaximum: null,
    longitudinalYMinimum: null,
    longitudinalYMaximum: null,
    yMaximum: null,
    fontSize: 18,
    textColor: '#263746',
    earthFillGroundSlot: null,
    clipWseAtGround: true,
    wseClippingGroundSlot: null,
    inundationGroundSlot: null,
    inundationSurfaceSlot: null,
    lineStyles: LINE_COLORS.map((_, slot) => defaultHydraulicProfileLineStyle(slot)),
    lineVisibility: LINE_COLORS.map(() => true),
    lineOrder: LINE_COLORS.map((_, slot) => slot),
    legendPosition: legend.position,
    legendBackgroundColor: legend.backgroundColor,
    legendBackgroundOpacity: legend.backgroundOpacity,
    legendBorderColor: legend.borderColor,
    xAxisLabel: axes.xLabel,
    yAxisLabel: axes.yLabel,
    gridColor: axes.gridColor,
    plotBackgroundColor: axes.plotBackgroundColor,
    frameColor: axes.frameColor,
    frameWidth: axes.frameWidth,
    longitudinalStationing: createDefaultLongitudinalStationingSettings(),
  }
}
