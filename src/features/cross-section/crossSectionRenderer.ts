import { comparisonTimeLabel } from '../../core/hydraulics/resultTimesteps'
import type {
  HydraulicCrossSectionScene,
  MapElementBounds,
} from '../../core/types'
import { drawChartMarkup, type ChartMarkupLayer } from '../../core/chartMarkup'
import { chartTextFont, type ChartTextStyle } from '../../core/figureTextStyle'
import {
  crossSectionTextStyles,
  type CrossSectionFigureSettings,
  type CrossSectionLineStyle,
} from './crossSectionSettings'
import {
  drawChartAxes,
  drawChartLabels,
  drawChartLegend,
  layoutChartPlot,
  type ChartPlotFrame,
} from '../chart-tools/chartCanvas'
import {
  crossSectionChartAxes,
  crossSectionChartLayout,
  crossSectionChartLegend,
  crossSectionChartSeries,
} from './crossSectionChartStyle'

export const CROSS_SECTION_FRAMES = {
  landscape: { width: 1500, height: 900 },
  portrait: { width: 1050, height: 1350 },
} as const

export type CrossSectionRenderDocument = ChartMarkupLayer & {
  scene: HydraulicCrossSectionScene
  settings: CrossSectionFigureSettings
}

function profileValues(
  scene: HydraulicCrossSectionScene,
  settings: CrossSectionFigureSettings,
) {
  const values: number[] = []
  for (const sample of scene.samples) {
    if (settings.showExistingGround && sample.baselineGround != null) {
      values.push(sample.baselineGround)
    }
    if (settings.showProposedGround && sample.comparisonGround != null) {
      values.push(sample.comparisonGround)
    }
    if (settings.showExistingWse && sample.baselineWse != null) {
      values.push(sample.baselineWse)
    }
    if (settings.showProposedWse && sample.comparisonWse != null) {
      values.push(sample.comparisonWse)
    }
  }
  if (scene.baselineAverage.value != null) values.push(scene.baselineAverage.value)
  if (scene.comparisonAverage.value != null) {
    values.push(scene.comparisonAverage.value)
  }
  return values
}

function drawProfile(
  context: CanvasRenderingContext2D,
  samples: HydraulicCrossSectionScene['samples'],
  value: (sample: HydraulicCrossSectionScene['samples'][number]) => number | null,
  x: (distance: number) => number,
  y: (elevation: number) => number,
  style: CrossSectionLineStyle,
) {
  context.save()
  context.strokeStyle = style.color
  context.lineWidth = style.width
  context.setLineDash(style.dash)
  context.lineJoin = 'round'
  context.lineCap = 'round'
  context.beginPath()
  let drawing = false
  for (const sample of samples) {
    const elevation = value(sample)
    if (elevation == null) {
      drawing = false
      continue
    }
    if (drawing) context.lineTo(x(sample.distance), y(elevation))
    else context.moveTo(x(sample.distance), y(elevation))
    drawing = true
  }
  context.stroke()
  context.restore()
}

function roundedBox(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  context.beginPath()
  context.roundRect(x, y, width, height, 5)
  context.fillStyle = 'rgba(255, 255, 255, 0.93)'
  context.fill()
  context.strokeStyle = '#a9b4c2'
  context.lineWidth = 1
  context.stroke()
}

function drawAverageLabel(
  context: CanvasRenderingContext2D,
  text: string,
  value: number,
  x: number,
  y: number,
  style: ChartTextStyle,
) {
  context.save()
  context.font = chartTextFont(style)
  context.textBaseline = 'middle'
  const label = `${text}: ${value.toFixed(2)} ft`
  const width = Math.min(context.canvas.width - 24, context.measureText(label).width + 20)
  const height = style.size + 14
  const left = Math.min(x, context.canvas.width - width - 12)
  const top = Math.max(12, Math.min(y - height / 2, context.canvas.height - height - 12))
  roundedBox(context, left, top, width, height)
  context.fillStyle = style.color
  context.fillText(label, left + 10, top + height / 2, width - 20)
  context.restore()
}

function drawDifferenceArrow(
  context: CanvasRenderingContext2D,
  scene: HydraulicCrossSectionScene,
  x: number,
  y: (elevation: number) => number,
  color: string,
  style: ChartTextStyle,
) {
  const baseline = scene.baselineAverage.value
  const comparison = scene.comparisonAverage.value
  if (baseline == null || comparison == null) return
  const yBaseline = y(baseline)
  const yComparison = y(comparison)
  const top = Math.min(yBaseline, yComparison)
  const bottom = Math.max(yBaseline, yComparison)
  const head = 9

  context.save()
  context.strokeStyle = color
  context.fillStyle = color
  context.lineWidth = 3
  context.beginPath()
  context.moveTo(x, top)
  context.lineTo(x, bottom)
  context.stroke()
  context.beginPath()
  context.moveTo(x, top)
  context.lineTo(x - head, top + head)
  context.lineTo(x + head, top + head)
  context.closePath()
  context.fill()
  context.beginPath()
  context.moveTo(x, bottom)
  context.lineTo(x - head, bottom - head)
  context.lineTo(x + head, bottom - head)
  context.closePath()
  context.fill()

  const difference = comparison - baseline
  const description =
    difference < 0 ? '100-Year WSE Drop' : difference > 0 ? '100-Year WSE Rise' : 'No WSE Change'
  const lines = [description, `${Math.abs(difference).toFixed(2)} ft`]
  context.font = chartTextFont(style)
  const width = Math.min(context.canvas.width - 24, Math.max(...lines.map((line) => context.measureText(line).width)) + 18)
  const lineHeight = style.size + 3
  const height = lineHeight * 2 + 12
  const labelX = Math.min(x + 14, context.canvas.width - width - 12)
  const labelY = Math.max(12, Math.min((top + bottom) / 2 - height / 2, context.canvas.height - height - 12))
  roundedBox(context, labelX, labelY, width, height)
  context.fillStyle = style.color
  context.textBaseline = 'middle'
  lines.forEach((line, index) => context.fillText(line, labelX + 9, labelY + 6 + (index + 0.5) * lineHeight, width - 18))
  context.restore()
}

export function renderCrossSectionDocument(
  canvas: HTMLCanvasElement,
  document: CrossSectionRenderDocument,
  onLegendBounds?: (bounds: ChartPlotFrame | undefined) => void,
): MapElementBounds[] {
  const { scene, settings } = document
  const frameSize = CROSS_SECTION_FRAMES[settings.orientation]
  canvas.width = frameSize.width
  canvas.height = frameSize.height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas rendering is unavailable.')
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, canvas.width, canvas.height)

  const portrait = settings.orientation === 'portrait'
  const maximumDistance = Math.max(
    1,
    scene.samples.at(-1)?.distance ?? 1,
  )
  const values = profileValues(scene, settings)
  const rawMinimum = values.length > 0 ? Math.min(...values) : 0
  const rawMaximum = values.length > 0 ? Math.max(...values) : 1
  const elevationSpan = Math.max(rawMaximum - rawMinimum, 1)
  const automaticMinimum = rawMinimum - elevationSpan * 0.12
  const automaticMaximum = rawMaximum + elevationSpan * 0.12
  const requestedMinimum = settings.yMinimum ?? automaticMinimum
  const requestedMaximum = settings.yMaximum ?? automaticMaximum
  const elevationMinimum = requestedMaximum > requestedMinimum ? requestedMinimum : automaticMinimum
  const elevationMaximum = requestedMaximum > requestedMinimum ? requestedMaximum : automaticMaximum
  const axes = crossSectionChartAxes(settings)
  const text = crossSectionTextStyles(settings)
  const xDomain = { minimum: 0, maximum: maximumDistance }
  const yDomain = { minimum: elevationMinimum, maximum: elevationMaximum }
  const margins = portrait ? { left: 105, right: 60, top: 150, bottom: 150 } : { left: 120, right: 80, top: 120, bottom: 120 }
  const targetXTicks = portrait ? 6 : 10
  const { plot, yTickMaxWidth } = layoutChartPlot(context, text, axes, xDomain, yDomain, margins, targetXTicks)
  const { x, y } = drawChartAxes(
    context,
    plot,
    xDomain,
    yDomain,
    axes,
    targetXTicks,
    { tickText: text.axisTicks, yTickMaxWidth },
  )

  const profileValuesBySeries = {
    'existing-ground': (sample: HydraulicCrossSectionScene['samples'][number]) => sample.baselineGround,
    'proposed-ground': (sample: HydraulicCrossSectionScene['samples'][number]) => sample.comparisonGround,
    'existing-wse': (sample: HydraulicCrossSectionScene['samples'][number]) => sample.baselineWse,
    'proposed-wse': (sample: HydraulicCrossSectionScene['samples'][number]) => sample.comparisonWse,
  }
  const series = crossSectionChartSeries(settings, scene)
  series.filter((item) => item.visible).forEach((item) => drawProfile(
    context,
    scene.samples,
    profileValuesBySeries[item.id],
    x,
    y,
    item.style,
  ))

  if (settings.showAverageWse) {
    const averages = [
      {
        average: scene.baselineAverage,
        label: `Avg. ${scene.baseline.condition.label} WSE`,
        color: settings.existingWseStyle.color,
        labelX: plot.left + 18,
        labelOffsetY: -22,
      },
      {
        average: scene.comparisonAverage,
        label: `Avg. ${scene.comparison.condition.label} WSE`,
        color: settings.proposedWseStyle.color,
        labelX: plot.left + plot.width * 0.28,
        labelOffsetY: 22,
      },
    ]
    for (const item of averages) {
      if (item.average.value == null) continue
      const start = item.average.wetStart ?? 0
      const end = item.average.wetEnd ?? maximumDistance
      context.save()
      context.strokeStyle = item.color
      context.lineWidth = 4
      context.setLineDash([])
      context.beginPath()
      context.moveTo(x(start), y(item.average.value))
      context.lineTo(x(end), y(item.average.value))
      context.stroke()
      context.restore()
      drawAverageLabel(
        context,
        item.label,
        item.average.value,
        item.labelX,
        y(item.average.value) + item.labelOffsetY,
        { ...text.averages, color: settings.textStyles?.averages?.color ?? item.color },
      )
    }
  }

  if (settings.showDifferenceArrow) {
    drawDifferenceArrow(
      context,
      scene,
      plot.left + plot.width * 0.58,
      y,
      settings.arrowColor,
      text.difference,
    )
  }
  const legend = drawChartLegend(
    context,
    series.filter((item) => item.visible).map((item) => ({ label: item.label, style: item.style })),
    plot,
    crossSectionChartLegend(settings, scene.line.id),
    axes.textColor,
    axes.fontSize,
    text.legend,
  )
  onLegendBounds?.(legend)
  drawChartLabels(
    context,
    canvas,
    plot,
    crossSectionChartLayout(settings),
    axes,
    comparisonTimeLabel(scene.baseline, scene.comparison),
    text,
  )

  context.save()
  const direction = scene.line.source === 'manual'
    ? `Section order ${scene.line.direction === 'a-to-b' ? 'A to B' : 'B to A'}`
    : `Cross section is looking ${settings.lookingDirection}`
  const sectionText = settings.sectionName || scene.line.label
  context.font = chartTextFont(text.section)
  const nameWidth = context.measureText(sectionText).width
  context.font = chartTextFont(text.direction)
  const infoWidth = Math.min(plot.width - 28, Math.max(nameWidth, context.measureText(direction).width) + 26)
  const infoHeight = text.section.size + text.direction.size + 31
  const infoX = plot.left + plot.width - infoWidth - 14
  const infoY = plot.top + plot.height - infoHeight - 14
  roundedBox(context, infoX, infoY, infoWidth, infoHeight)
  context.textBaseline = 'middle'
  context.font = chartTextFont(text.section)
  context.fillStyle = text.section.color
  context.fillText(sectionText, infoX + 13, infoY + 9 + text.section.size / 2, infoWidth - 26)
  context.font = chartTextFont(text.direction)
  context.fillStyle = text.direction.color
  context.fillText(direction, infoX + 13, infoY + 19 + text.section.size + text.direction.size / 2, infoWidth - 26)
  context.restore()

  drawChartMarkup(context, document.annotations, document.selectedAnnotationId)
  return []
}
