import type {
  ChartAxesSettings,
  ChartLayoutSettings,
  ChartLegendSettings,
  ChartLineStyle,
} from '../../core/contracts/chartStyle'

export type ChartPlotFrame = {
  left: number
  top: number
  width: number
  height: number
}

export type ChartNumericDomain = { minimum: number; maximum: number }
export type ChartElementBounds = { title: ChartPlotFrame; legend?: ChartPlotFrame }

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
    xTick?(value: number, decimals: number): string
    yTick?(value: number, decimals: number): string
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
  context.font = `${axes.fontSize}px Arial`
  context.fillStyle = axes.textColor
  context.textAlign = 'center'
  context.textBaseline = 'top'
  for (const value of xTicks.values) {
    const location = x(value)
    if (axes.showGrid) {
      context.strokeStyle = axes.gridColor
      context.lineWidth = 1
      context.beginPath()
      context.moveTo(location, plot.top)
      context.lineTo(location, plot.top + plot.height)
      context.stroke()
    }
    context.fillStyle = axes.textColor
    context.fillText(
      options.xTick?.(value, xTicks.decimals) ?? value.toFixed(xTicks.decimals),
      location,
      plot.top + plot.height + 12,
    )
  }
  context.textAlign = 'right'
  context.textBaseline = 'middle'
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
    context.fillStyle = axes.textColor
    context.fillText(
      options.yTick?.(value, yTicks.decimals) ?? value.toFixed(yTicks.decimals),
      plot.left - 12,
      location,
    )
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
) {
  if (!legend.visible || entries.length === 0) return
  const size = Math.max(12, fontSize - 2)
  context.save()
  context.font = `${size}px Arial`
  context.textAlign = 'left'
  context.textBaseline = 'middle'
  const width = Math.max(...entries.map((entry) => context.measureText(entry.label).width)) + 72
  const height = entries.length * (size + 11) + 18
  const left = legend.position.endsWith('right')
    ? plot.left + plot.width - width - 15
    : plot.left + 15
  const top = legend.position.startsWith('bottom')
    ? plot.top + plot.height - height - 15
    : plot.top + 15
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
    const location = top + 20 + index * (size + 11)
    context.strokeStyle = entry.style.color
    context.lineWidth = entry.style.width
    context.setLineDash(entry.style.dash)
    context.beginPath()
    context.moveTo(left + 12, location)
    context.lineTo(left + 48, location)
    context.stroke()
    context.setLineDash([])
    context.fillStyle = textColor
    context.fillText(entry.label, left + 57, location)
  })
  context.restore()
  return { left, top, width, height }
}

export function drawChartLabels(
  context: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  plot: ChartPlotFrame,
  layout: ChartLayoutSettings,
  axes: ChartAxesSettings,
  subtitle?: string,
) {
  context.save()
  context.fillStyle = axes.textColor
  context.textAlign = 'center'
  context.font = `700 ${axes.fontSize + 8}px Arial`
  const titleWidth = context.measureText(layout.title).width
  context.fillText(layout.title, canvas.width / 2, 43)
  if (subtitle) {
    context.font = `600 ${axes.fontSize + 1}px Arial`
    context.fillText(subtitle, canvas.width / 2, 78)
  }
  context.font = `${axes.fontSize + 2}px Arial`
  context.fillText(axes.xLabel, plot.left + plot.width / 2, plot.top + plot.height + 58)
  context.translate(35, plot.top + plot.height / 2)
  context.rotate(-Math.PI / 2)
  context.fillText(axes.yLabel, 0, 0)
  context.restore()
  return { left: (canvas.width - titleWidth) / 2, top: 43 - axes.fontSize - 8, width: titleWidth, height: axes.fontSize + 14 }
}
