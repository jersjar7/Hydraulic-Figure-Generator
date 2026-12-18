import { hydraulicLongitudinalCulvertPoints } from '../../core/hydraulic-profiles/culvertGeometry'
import { appendProfileTime } from './profileTimesteps'
import { hydraulicProfileLineSegments } from '../../core/hydraulic-profiles/clipHydraulicProfileLine'
import type { HydraulicLongitudinalScene } from '../../core/types'
import { drawChartMarkup, type ChartMarkupLayer } from '../../core/chartMarkup'
import { chartTextFont } from '../../core/figureTextStyle'
import {
  drawChartAxes,
  drawChartLabels,
  drawChartLegend,
  chartRange,
  clipChartToPlot,
  type ChartElementBounds,
} from '../chart-tools/chartCanvas'
import {
  hydraulicProfileChartAxes,
  hydraulicProfileChartLayout,
  hydraulicProfileChartLegend,
  hydraulicProfileChartSeries,
  longitudinalSubtitleKey,
} from './hydraulicProfileChartStyle'
import {
  drawHydraulicProfileFills,
  drawHydraulicProfileLineSegments,
  HYDRAULIC_PROFILE_FRAMES,
  hydraulicProfileLinePoints,
  hydraulicProfilePlotFrame,
} from './hydraulicProfileRenderer'
import { hydraulicProfileLineStyle, hydraulicProfileTextStyles, type HydraulicProfileFigureSettings } from './hydraulicProfileSettings'
import { formatLongitudinalAxisStation } from '../../core/hydraulic-profiles/longitudinalStationing'
import {
  layoutLongitudinalStationLabels,
  type LongitudinalStationLabelBounds,
} from '../chart-tools/longitudinalStationLabels'

export type HydraulicLongitudinalRenderDocument = ChartMarkupLayer & {
  scene: HydraulicLongitudinalScene
  settings: HydraulicProfileFigureSettings
}

export function renderHydraulicLongitudinalDocument(
  canvas: HTMLCanvasElement,
  document: HydraulicLongitudinalRenderDocument,
  onElements?: (elements: ChartElementBounds) => void,
): LongitudinalStationLabelBounds[] {
  const { scene, settings } = document
  const frame = HYDRAULIC_PROFILE_FRAMES[settings.orientation]
  canvas.width = frame.width
  canvas.height = frame.height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas rendering is unavailable.')
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, canvas.width, canvas.height)

  const series = hydraulicProfileChartSeries(settings, scene.lines, 'longitudinal')
  const visibleSlots = new Set(series.filter(({ visible }) => visible).map(({ id }) => id))
  const visibleLines = scene.lines.filter(({ datasetSlot }) => visibleSlots.has(datasetSlot))
  const culvertPoints = scene.culverts.flatMap(hydraulicLongitudinalCulvertPoints)
  const points = [...visibleLines.flatMap(hydraulicProfileLinePoints), ...culvertPoints]
  if (points.length === 0) return []
  const rawXMinimum = Math.min(...points.map(({ distance }) => distance))
  const rawXMaximum = Math.max(...points.map(({ distance }) => distance))
  const rawYMinimum = Math.min(...points.map(({ elevation }) => elevation))
  const rawYMaximum = Math.max(...points.map(({ elevation }) => elevation))
  const xSpan = Math.max(1, rawXMaximum - rawXMinimum)
  const ySpan = Math.max(1, rawYMaximum - rawYMinimum)
  const axes = hydraulicProfileChartAxes(settings, 'longitudinal')
  const [xMinimum, xMaximum] = chartRange(
    rawXMinimum - xSpan * 0.03, rawXMaximum + xSpan * 0.03,
    axes.xMinimum == null ? null : axes.xMinimum - scene.stationStart,
    axes.xMaximum == null ? null : axes.xMaximum - scene.stationStart,
  )
  const [yMinimum, yMaximum] = chartRange(rawYMinimum - ySpan * 0.12, rawYMaximum + ySpan * 0.12, axes.yMinimum, axes.yMaximum)
  const text = hydraulicProfileTextStyles(settings)
  const xDomain = { minimum: xMinimum, maximum: xMaximum }
  const yDomain = { minimum: yMinimum, maximum: yMaximum }
  const xTick = (value: number, decimals: number) => formatLongitudinalAxisStation(value, scene.stationStart, decimals)
  const { plot, targetXTicks, yTickMaxWidth } = hydraulicProfilePlotFrame(context, settings, text, xDomain, yDomain, xTick)
  const { x, y } = drawChartAxes(
    context,
    plot,
    xDomain,
    yDomain,
    axes,
    targetXTicks,
    {
      xTick,
      tickText: text.axisTicks,
      yTickMaxWidth,
      reverseX: settings.reverseLongitudinalAxis,
      drawPlotFills: (x, y) => drawHydraulicProfileFills(context, plot, settings, scene.lines, scene.grounds[0], x, y),
    },
  )

  clipChartToPlot(context, plot)
  visibleLines.forEach((line) => drawHydraulicProfileLineSegments(
    context,
    hydraulicProfileLineSegments(line),
    x,
    y,
    hydraulicProfileLineStyle(settings, line.datasetSlot),
  ))
  scene.culverts.forEach((culvert) => drawHydraulicProfileLineSegments(
    context,
    [hydraulicLongitudinalCulvertPoints(culvert)],
    x,
    y,
    { color: culvert.color, width: culvert.lineWidth, dash: culvert.dash },
  ))

  context.restore()
  context.save()
  context.font = chartTextFont(text.station)
  context.textAlign = 'center'
  const labelHeight = Math.max(24, text.station.size + 9)
  const labelBounds: LongitudinalStationLabelBounds[] = []
  const markers = settings.longitudinalStationing.showCrossSectionMarkers
    ? scene.markers.filter((marker) => marker.station >= xMinimum && marker.station <= xMaximum)
    : []
  const markerLabels = layoutLongitudinalStationLabels(
    markers.map((marker) => ({
      id: marker.id,
      anchorX: x(marker.station),
      width: Math.min(plot.width - 2, context.measureText(marker.label).width + 14),
      height: labelHeight,
    })),
    {
      minimumX: plot.left + 1,
      maximumX: plot.left + plot.width - 1,
      placement: settings.longitudinalStationing.labelPlacement,
      avoidOverlap: settings.longitudinalStationing.avoidLabelOverlap,
      stagger: settings.longitudinalStationing.staggerLabels,
    },
  )
  markers.forEach((marker) => {
    const location = x(marker.station)
    context.strokeStyle = '#7b8794'
    context.lineWidth = 1
    context.setLineDash([7, 4, 2, 4])
    context.beginPath()
    context.moveTo(location, plot.top)
    context.lineTo(location, plot.top + plot.height)
    context.stroke()
    context.setLineDash([])
    const layout = markerLabels.find(({ id }) => id === marker.id)
    if (!layout) return
    const automaticTop = layout.side === 'top'
      ? plot.top + 8 + layout.lane * (layout.height + 5)
      : plot.top + plot.height - layout.height - 8 - layout.lane * (layout.height + 5)
    const width = layout.width
    const offset = settings.longitudinalStationing.labelPositions[marker.id]
      ?? { offsetX: 0, offsetY: 0 }
    const left = Math.max(
      8,
      Math.min(canvas.width - width - 8, layout.left + offset.offsetX),
    )
    const top = Math.max(
      8,
      Math.min(canvas.height - layout.height - 8, automaticTop + offset.offsetY),
    )
    const anchorY = layout.side === 'top' ? plot.top : plot.top + plot.height
    if (Math.abs(offset.offsetX) > 0.5 || Math.abs(offset.offsetY) > 0.5) {
      context.strokeStyle = '#536576'
      context.lineWidth = 1.25
      context.beginPath()
      context.moveTo(location, anchorY)
      context.lineTo(
        Math.max(left, Math.min(location, left + width)),
        Math.max(top, Math.min(anchorY, top + layout.height)),
      )
      context.stroke()
    }
    context.fillStyle = 'rgba(255,255,255,0.95)'
    context.strokeStyle = '#9aa4af'
    context.beginPath()
    context.roundRect(left, top, width, layout.height, 3)
    context.fill()
    context.stroke()
    context.fillStyle = text.station.color
    context.textBaseline = 'middle'
    context.fillText(marker.label, left + width / 2, top + layout.height / 2, width - 14)
    labelBounds.push({
      id: marker.id,
      anchorX: location,
      anchorY,
      x: left,
      y: top,
      width,
      height: layout.height,
    })
  })
  context.restore()

  const legend = drawChartLegend(
    context,
    [
      ...series.filter(({ visible }) => visible).map(({ label, style }) => ({ label, style })),
      ...scene.culverts.map((culvert) => ({
        label: culvert.name,
        style: { color: culvert.color, width: culvert.lineWidth, dash: culvert.dash },
      })),
    ],
    plot,
    hydraulicProfileChartLegend(settings, 'longitudinal'),
    axes.textColor,
    axes.fontSize,
    text.legend,
  )
  const title = drawChartLabels(
    context,
    canvas,
    plot,
    hydraulicProfileChartLayout(settings),
    axes,
    appendProfileTime(settings.figureSubtitles?.[longitudinalSubtitleKey(scene.lines)] ?? scene.conditionLabel, settings.profileTimesteps, 'longitudinal'),
    text,
  )
  onElements?.({ title, legend })
  drawChartMarkup(context, document.annotations, document.selectedAnnotationId)
  return labelBounds
}
