import type {
  ChartAxesSettings,
  ChartLayoutSettings,
  ChartLegendSettings,
  ChartLineStyle,
} from '../../core/contracts/chartStyle'
import { chartTextFont, type ChartTextStyle } from '../../core/figureTextStyle'
import { chartLegendOrigin } from './chartLegendDrag'

export type ChartPlotFrame = {
  left: number
  top: number
  width: number
  height: number
}

export type ChartNumericDomain = { minimum: number; maximum: number }
export type ChartElementBounds = { title: ChartPlotFrame; legend?: ChartPlotFrame }
type ChartTickFormatter = (value: number, decimals: number) => string
type ChartLabelStyles = { title: ChartTextStyle; subtitle: ChartTextStyle; axisTitles: ChartTextStyle; axisTicks: ChartTextStyle }

export type ChartLegendEntry = {
  label: string
  style: ChartLineStyle
}

function niceStep(span: number, targetTicks: number) {
  const rough = span / Math.max(1, targetTicks)
  const magnitude = 10 ** Math.floor(Math.log10(Math.max(rough, 1e-6)))
  return [1, 2, 5, 10]
    .map((factor) => factor * magnitude)
    .find((candidate) => candidate >= rough) ?? 10 * magnitude
}

export function clipChartToPlot(context: CanvasRenderingContext2D, plot: ChartPlotFrame) {
  context.save()
  context.beginPath()
  context.rect(plot.left, plot.top, plot.width, plot.height)
  context.clip()
}

export function chartRange(autoMin: number, autoMax: number, min?: number | null, max?: number | null) {
  const span = autoMax - autoMin
  const lower = min ?? (max != null && max <= autoMin ? max - span : autoMin)
  const upper = max ?? (min != null && min >= autoMax ? min + span : autoMax)
  return upper > lower && Number.isFinite(upper - lower) ? [lower, upper] as const : [autoMin, autoMax] as const
}

function chartTicks({ minimum, maximum }: ChartNumericDomain, spacing: number | null, target: number) {
  const span = maximum - minimum
  const step = spacing != null && spacing > 0 && span / spacing < 200 ? spacing : niceStep(span, target)
  const start = Math.ceil(minimum / step) * step
  const count = Math.min(200, Math.max(0, Math.floor((maximum - start) / step + 1.00001)))
  const [mantissa, exponent = '0'] = step.toString().split('e')
  const decimals = Math.min(15, Math.max(0, (mantissa.split('.')[1]?.length ?? 0) - Number(exponent)))
  return { decimals, values: Array.from({ length: count }, (_, index) => start + index * step) }
}

export function measureChartTickWidth(
  context: CanvasRenderingContext2D,
  domain: ChartNumericDomain,
  spacing: number | null,
  target: number,
  style: ChartTextStyle,
  format?: ChartTickFormatter,
) {
  const ticks = chartTicks(domain, spacing, target)
  context.save()
  context.font = chartTextFont(style)
  const width = Math.max(0, ...ticks.values.map((value) =>
    context.measureText(format?.(value, ticks.decimals) ?? value.toFixed(ticks.decimals)).width,
  ))
  context.restore()
  return width
}

export function chartRgba(hex: string, opacity: number) {
  const red = Number.parseInt(hex.slice(1, 3), 16)
  const green = Number.parseInt(hex.slice(3, 5), 16)
  const blue = Number.parseInt(hex.slice(5, 7), 16)
  return `rgba(${red}, ${green}, ${blue}, ${opacity})`
}

export function roundedChartBox(
  context: CanvasRenderingContext2D,
  left: number,
  top: number,
  width: number,
  height: number,
  fill = 'rgba(255, 255, 255, 0.94)',
  stroke = '#aeb8c3',
) {
  context.beginPath()
  context.roundRect(left, top, width, height, 5)
  context.fillStyle = fill
  context.fill()
  context.strokeStyle = stroke
  context.lineWidth = 1
  context.stroke()
}

export function drawChartAxes(
  context: CanvasRenderingContext2D,
  plot: ChartPlotFrame,
  xDomain: ChartNumericDomain,
  yDomain: ChartNumericDomain,
  axes: ChartAxesSettings,
  targetXTicks: number,
  options: {
    xTick?: ChartTickFormatter
    yTick?: ChartTickFormatter
    tickText?: ChartTextStyle
    yTickMaxWidth?: number
    drawPlotFills?(x: (value: number) => number, y: (value: number) => number): void
    reverseX?: boolean
  } = {},
) {
  const x = (value: number) => {
    const fraction = (value - xDomain.minimum) / (xDomain.maximum - xDomain.minimum)
    return plot.left + (options.reverseX ? 1 - fraction : fraction) * plot.width
  }
  const y = (value: number) => plot.top
    + ((yDomain.maximum - value) / (yDomain.maximum - yDomain.minimum)) * plot.height
  const xTicks = chartTicks(xDomain, axes.xGridSpacing, targetXTicks)
  const yTicks = chartTicks(yDomain, axes.yGridSpacing, 8)

  context.save()
  context.fillStyle = axes.plotBackgroundColor
  context.fillRect(plot.left, plot.top, plot.width, plot.height)
  options.drawPlotFills?.(x, y)
  context.font = options.tickText ? chartTextFont(options.tickText) : `${axes.fontSize}px Arial`
  const tickColor = options.tickText?.color ?? axes.textColor
  context.textAlign = 'center'
  context.textBaseline = 'top'
  let xLabelRight = -Infinity
  for (const value of options.reverseX ? xTicks.values.toReversed() : xTicks.values) {
    const location = x(value)
    if (axes.showGrid) {
      context.strokeStyle = axes.gridColor
      context.lineWidth = 1
      context.beginPath()
      context.moveTo(location, plot.top)
      context.lineTo(location, plot.top + plot.height)
      context.stroke()
    }
    const label = options.xTick?.(value, xTicks.decimals) ?? value.toFixed(xTicks.decimals)
    const maxWidth = Math.min(plot.width, 2 * Math.min(location - 8, context.canvas.width - location - 8))
    const halfWidth = options.tickText ? Math.min(context.measureText(label).width, maxWidth) / 2 : 0
    if (location - halfWidth >= xLabelRight) {
      context.fillStyle = tickColor
      context.fillText(label, location, plot.top + plot.height + 12, options.tickText ? maxWidth : undefined)
      xLabelRight = options.tickText ? location + halfWidth + 6 : -Infinity
    }
  }
  context.textAlign = 'right'
  context.textBaseline = 'middle'
  let yLabelTop = Infinity
  for (const value of yTicks.values) {
    const location = y(value)
    if (axes.showGrid) {
      context.strokeStyle = axes.gridColor
      context.lineWidth = 1
      context.beginPath()
      context.moveTo(plot.left, location)
      context.lineTo(plot.left + plot.width, location)
      context.stroke()
    }
    const halfHeight = (options.tickText?.size ?? 0) / 2
    if (location + halfHeight <= yLabelTop) {
      context.fillStyle = tickColor
      context.fillText(
        options.yTick?.(value, yTicks.decimals) ?? value.toFixed(yTicks.decimals),
        plot.left - 12,
        location,
        options.yTickMaxWidth,
      )
      yLabelTop = options.tickText ? location - halfHeight - 4 : Infinity
    }
  }
  context.strokeStyle = axes.frameColor
  context.lineWidth = axes.frameWidth
  context.strokeRect(plot.left, plot.top, plot.width, plot.height)
  context.restore()
  return { x, y }
}

export function drawChartLegend(
  context: CanvasRenderingContext2D,
  entries: readonly ChartLegendEntry[],
  plot: ChartPlotFrame,
  legend: ChartLegendSettings,
  textColor: string,
  fontSize: number,
  text?: ChartTextStyle,
) {
  if (!legend.visible || entries.length === 0) return
  const size = text?.size ?? Math.max(12, fontSize - 2)
  context.save()
  context.font = text ? chartTextFont(text) : `${size}px Arial`
  context.textAlign = 'left'
  context.textBaseline = 'middle'
  const rowHeight = size + 11
  const rows = Math.min(entries.length, Math.max(1, Math.floor((plot.height - 48) / rowHeight)))
  const columns = Math.ceil(entries.length / rows)
  const columnWidth = Math.min(
    Math.max(...entries.map((entry) => context.measureText(entry.label).width)) + 72,
    (plot.width - 30) / columns,
  )
  const swatchWidth = Math.min(36, columnWidth * 0.45)
  const width = columnWidth * columns
  const height = rows * rowHeight + 18
  const { left, top } = legend.placement
    ? chartLegendOrigin(context.canvas, { width, height }, legend.placement)
    : {
        left: legend.position.endsWith('right') ? plot.left + plot.width - width - 15 : plot.left + 15,
        top: legend.position.startsWith('bottom') ? plot.top + plot.height - height - 15 : plot.top + 15,
      }
  roundedChartBox(
    context,
    left,
    top,
    width,
    height,
    chartRgba(legend.backgroundColor, legend.backgroundOpacity),
    legend.borderColor,
  )
  entries.forEach((entry, index) => {
    const columnLeft = left + Math.floor(index / rows) * columnWidth
    const location = top + 12 + size / 2 + (index % rows) * rowHeight
    context.strokeStyle = entry.style.color
    context.lineWidth = Math.min(entry.style.width, rowHeight - 4)
    context.setLineDash(entry.style.dash)
    context.beginPath()
    context.moveTo(columnLeft + 12, location)
    context.lineTo(columnLeft + 12 + swatchWidth, location)
    context.stroke()
    context.setLineDash([])
    context.fillStyle = text?.color ?? textColor
    context.fillText(entry.label, columnLeft + 21 + swatchWidth, location, Math.max(1, columnWidth - swatchWidth - 30))
  })
  context.restore()
  return { left, top, width, height }
}

export function chartLabelOffsets(text: ChartLabelStyles) {
  const titleY = Math.max(43, text.title.size + 10)
  return {
    titleY,
    subtitleY: Math.max(78, titleY + text.subtitle.size + 12),
    xTitleOffset: Math.max(58, text.axisTitles.size + text.axisTicks.size + 20),
    yTitleX: Math.max(35, text.axisTitles.size + 6),
  }
}

export function layoutChartPlot(
  context: CanvasRenderingContext2D,
  text: ChartLabelStyles,
  axes: Pick<ChartAxesSettings, 'xGridSpacing' | 'yGridSpacing'>,
  xDomain: ChartNumericDomain,
  yDomain: ChartNumericDomain,
  margins: { left: number; right: number; top: number; bottom: number },
  targetXTicks: number,
  xTick?: ChartTickFormatter,
) {
  const { width, height } = context.canvas
  const { subtitleY, xTitleOffset, yTitleX } = chartLabelOffsets(text)
  const yWidth = measureChartTickWidth(context, yDomain, axes.yGridSpacing, 8, text.axisTicks)
  const xWidth = measureChartTickWidth(context, xDomain, axes.xGridSpacing, targetXTicks, text.axisTicks, xTick)
  const xInset = Math.min(width / 8, xWidth / 2 + 10)
  const left = Math.max(margins.left, xInset, Math.min(width / 2, yTitleX + yWidth + 24))
  const right = Math.max(margins.right, xInset)
  const top = Math.max(margins.top, subtitleY + text.axisTicks.size / 2 + 22)
  const bottom = Math.max(margins.bottom, xTitleOffset + 18)
  return { plot: { left, top, width: width - left - right, height: height - top - bottom }, yTickMaxWidth: left - yTitleX - 24 }
}

export function drawChartLabels(
  context: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  plot: ChartPlotFrame,
  layout: ChartLayoutSettings,
  axes: ChartAxesSettings,
  subtitle?: string,
  text?: ChartLabelStyles,
) {
  const { titleY, subtitleY, xTitleOffset, yTitleX } = text
    ? chartLabelOffsets(text)
    : { titleY: 43, subtitleY: 78, xTitleOffset: 58, yTitleX: 35 }
  const titleSize = text?.title.size ?? axes.fontSize + 8
  const pageTextWidth = canvas.width - 32
  context.save()
  context.textAlign = 'center'
  context.font = text ? chartTextFont(text.title) : `700 ${titleSize}px Arial`
  context.fillStyle = text?.title.color ?? axes.textColor
  const titleWidth = Math.min(pageTextWidth, context.measureText(layout.title).width)
  context.fillText(layout.title, canvas.width / 2, titleY, pageTextWidth)
  if (subtitle) {
    context.font = text ? chartTextFont(text.subtitle) : `600 ${axes.fontSize + 1}px Arial`
    context.fillStyle = text?.subtitle.color ?? axes.textColor
    context.fillText(subtitle, canvas.width / 2, subtitleY, pageTextWidth)
  }
  context.font = text ? chartTextFont(text.axisTitles) : `${axes.fontSize + 2}px Arial`
  context.fillStyle = text?.axisTitles.color ?? axes.textColor
  context.fillText(axes.xLabel, plot.left + plot.width / 2, plot.top + plot.height + xTitleOffset, plot.width)
  context.translate(yTitleX, plot.top + plot.height / 2)
  context.rotate(-Math.PI / 2)
  context.fillText(axes.yLabel, 0, 0, plot.height)
  context.restore()
  return { left: (canvas.width - titleWidth) / 2, top: titleY - titleSize, width: titleWidth, height: titleSize + 6 }
}
