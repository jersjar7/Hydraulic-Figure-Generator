import type {
  ChartAxesSettings,
  ChartLayoutSettings,
  ChartLegendSettings,
  ChartLineStyle,
  ChartSeriesControl,
} from '../../core/contracts/chartStyle'
import type { HydraulicProfileLine, HydraulicProfileView } from '../../core/types'
import { isLongitudinalComparisonSlot } from '../../core/hydraulic-profiles/longitudinalProfileComparison'
import { chartLegendPlacement, withChartLegendPlacement } from '../../core/chartStyle'
import {
  defaultHydraulicProfileLineStyle,
  hydraulicProfileLineStyle,
  type HydraulicProfileFigureSettings,
} from './hydraulicProfileSettings'

function orderedSlots(
  settings: HydraulicProfileFigureSettings,
  lines: readonly HydraulicProfileLine[],
) {
  const slots = lines.map((line) => line.datasetSlot)
  const order = slots.some(isLongitudinalComparisonSlot)
    ? settings.comparisonLineOrder ?? settings.lineOrder
    : settings.lineOrder
  const known = order.filter((slot) => slots.includes(slot))
  return [...known, ...slots.filter((slot) => !known.includes(slot))]
}

export function hydraulicProfileChartLayout(
  settings: HydraulicProfileFigureSettings,
): ChartLayoutSettings {
  return { title: settings.title, orientation: settings.orientation }
}

export function longitudinalSubtitleKey(lines: readonly HydraulicProfileLine[]) {
  return lines.some(({ datasetSlot }) => isLongitudinalComparisonSlot(datasetSlot))
    ? 'longitudinal-comparison' : 'longitudinal'
}

export function updateHydraulicProfileSubtitle(settings: HydraulicProfileFigureSettings, figureKey: string, subtitle?: string) {
  const figureSubtitles = { ...settings.figureSubtitles }
  if (subtitle === undefined) delete figureSubtitles[figureKey]
  else figureSubtitles[figureKey] = subtitle
  return { ...settings, figureSubtitles }
}

export function hydraulicProfileChartLegend(
  settings: HydraulicProfileFigureSettings,
  figureKey?: string,
): ChartLegendSettings {
  return {
    visible: settings.showLegend,
    position: settings.legendPosition,
    placement: chartLegendPlacement(settings.legendPlacements, figureKey),
    backgroundColor: settings.legendBackgroundColor,
    backgroundOpacity: settings.legendBackgroundOpacity,
    borderColor: settings.legendBorderColor,
  }
}

export function hydraulicProfileChartAxes(
  settings: HydraulicProfileFigureSettings,
  view: HydraulicProfileView = 'cross-sections',
): ChartAxesSettings {
  return {
    showGrid: settings.showGrid,
    xGridSpacing: settings.xGridSpacing,
    yGridSpacing: settings.yGridSpacing,
    xMinimum: view === 'longitudinal' ? settings.longitudinalXMinimum : settings.xMinimum,
    xMaximum: view === 'longitudinal' ? settings.longitudinalXMaximum : settings.xMaximum,
    yMinimum: view === 'longitudinal' ? settings.longitudinalYMinimum : settings.yMinimum,
    yMaximum: view === 'longitudinal' ? settings.longitudinalYMaximum : settings.yMaximum,
    fontSize: settings.fontSize,
    textColor: settings.textColor,
    xLabel: settings.xAxisLabel,
    yLabel: settings.yAxisLabel,
    gridColor: settings.gridColor,
    plotBackgroundColor: settings.plotBackgroundColor,
    frameColor: settings.frameColor,
    frameWidth: settings.frameWidth,
  }
}

export function hydraulicProfileChartSeries(
  settings: HydraulicProfileFigureSettings,
  lines: readonly HydraulicProfileLine[],
  view: HydraulicProfileView = 'cross-sections',
): ChartSeriesControl<number>[] {
  const lineBySlot = new Map(lines.map((line) => [line.datasetSlot, line]))
  return orderedSlots(settings, lines).map((slot) => {
    const line = lineBySlot.get(slot)!
    return {
      id: slot,
      label: settings.lineLabels?.[view]?.[slot] ?? line.name,
      visible: (isLongitudinalComparisonSlot(slot)
        ? settings.comparisonLineOverrides?.[slot]?.visible : settings.lineVisibility[slot]) ?? true,
      style: hydraulicProfileLineStyle(settings, slot),
    }
  })
}

export function applyHydraulicProfileChartLayout(
  settings: HydraulicProfileFigureSettings,
  value: ChartLayoutSettings,
) {
  return { ...settings, title: value.title, orientation: value.orientation }
}

export function applyHydraulicProfileChartLegend(
  settings: HydraulicProfileFigureSettings,
  value: ChartLegendSettings,
  figureKey?: string,
) {
  return {
    ...settings,
    showLegend: value.visible,
    legendPosition: value.position,
    legendPlacements: withChartLegendPlacement(settings.legendPlacements, figureKey, value.placement),
    legendBackgroundColor: value.backgroundColor,
    legendBackgroundOpacity: value.backgroundOpacity,
    legendBorderColor: value.borderColor,
  }
}

export function applyHydraulicProfileChartAxes(
  settings: HydraulicProfileFigureSettings,
  value: ChartAxesSettings,
  view: HydraulicProfileView = 'cross-sections',
) {
  return {
    ...settings,
    ...(view === 'longitudinal'
      ? {
          longitudinalXMinimum: value.xMinimum ?? null,
          longitudinalXMaximum: value.xMaximum ?? null,
          longitudinalYMinimum: value.yMinimum,
          longitudinalYMaximum: value.yMaximum,
        }
      : { xMinimum: value.xMinimum ?? null, xMaximum: value.xMaximum ?? null, yMinimum: value.yMinimum, yMaximum: value.yMaximum }),
    showGrid: value.showGrid,
    xGridSpacing: value.xGridSpacing,
    yGridSpacing: value.yGridSpacing,
    fontSize: value.fontSize,
    textColor: value.textColor,
    xAxisLabel: value.xLabel,
    yAxisLabel: value.yLabel,
    gridColor: value.gridColor,
    plotBackgroundColor: value.plotBackgroundColor,
    frameColor: value.frameColor,
    frameWidth: value.frameWidth,
  }
}

function updateComparisonLine(
  settings: HydraulicProfileFigureSettings,
  slot: number,
  change: { style?: ChartLineStyle; visible?: boolean },
) {
  return {
    ...settings,
    comparisonLineOverrides: {
      ...settings.comparisonLineOverrides,
      [slot]: { ...settings.comparisonLineOverrides?.[slot], ...change },
    },
  }
}

export function updateHydraulicProfileLineStyle(
  settings: HydraulicProfileFigureSettings,
  slot: number,
  style: ChartLineStyle,
) {
  if (isLongitudinalComparisonSlot(slot)) return updateComparisonLine(settings, slot, { style })
  const lineStyles = [...settings.lineStyles]
  while (lineStyles.length <= slot) {
    lineStyles.push(defaultHydraulicProfileLineStyle(lineStyles.length))
  }
  lineStyles[slot] = style
  return { ...settings, lineStyles }
}

export function updateHydraulicProfileLineVisibility(
  settings: HydraulicProfileFigureSettings,
  slot: number,
  visible: boolean,
) {
  if (isLongitudinalComparisonSlot(slot)) return updateComparisonLine(settings, slot, { visible })
  const lineVisibility = [...settings.lineVisibility]
  while (lineVisibility.length <= slot) lineVisibility.push(true)
  lineVisibility[slot] = visible
  return { ...settings, lineVisibility }
}

export function moveHydraulicProfileSeries(
  settings: HydraulicProfileFigureSettings,
  lines: readonly HydraulicProfileLine[],
  slot: number,
  direction: -1 | 1,
) {
  const lineOrder = orderedSlots(settings, lines)
  const index = lineOrder.indexOf(slot)
  const target = index + direction
  if (index < 0 || target < 0 || target >= lineOrder.length) return settings
  ;[lineOrder[index], lineOrder[target]] = [lineOrder[target], lineOrder[index]]
  return lineOrder.some(isLongitudinalComparisonSlot)
    ? { ...settings, comparisonLineOrder: lineOrder }
    : { ...settings, lineOrder }
}
