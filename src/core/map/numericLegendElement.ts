import type {
  DifferenceLegendElementStyle,
  MapElementPositions,
} from '../types'
import { chartTextFont } from '../figureTextStyle'
import { mapElementTextStyle } from '../figureElements'
import { anchorBox, drawElementBox } from './mapElementLayout'
import type { MapFrame } from './view'

type NumericLegendOptions = {
  title: string
  labels: string[]
  bandCount: number
  colorForBand(band: number): string
}

function legendLabelIndices(bands: number, space: number, minimumSpacing: number) {
  const intervals = Math.max(1, Math.min(bands, Math.floor(space / minimumSpacing)))
  return Array.from({ length: intervals + 1 }, (_, index) => Math.round(index * bands / intervals))
}

export function drawNumericLegend(
  context: CanvasRenderingContext2D,
  options: NumericLegendOptions,
  frame: MapFrame,
  position: MapElementPositions['diffLegend'],
  style: DifferenceLegendElementStyle,
) {
  const padding = 12
  const titleHeight = style.fontSize + 14
  const titleFont = chartTextFont({ ...mapElementTextStyle(style, 700), size: style.fontSize + 2 })
  const valueFont = chartTextFont(mapElementTextStyle(style))
  context.save()
  context.font = titleFont
  const titleWidth = context.measureText(options.title).width
  context.font = valueFont
  const labelWidth = Math.max(
    0,
    ...options.labels.map((label) => context.measureText(label).width),
  )

  const horizontal = style.orientation === 'horizontal'
  const blockHeight = Math.min(
    Math.max(style.swatchSize, style.fontSize + 4),
    (frame.height - 36 - padding * 2 - titleHeight - style.fontSize / 2) / options.bandCount,
  )
  const swatchWidth = Math.round(style.swatchSize * 1.7)
  const horizontalBlockWidth = Math.max(
    style.swatchSize * 2,
    labelWidth + 36,
  )
  const idealWidth = horizontal
    ? Math.max(
        padding * 2 + titleWidth,
        padding * 2 + horizontalBlockWidth * options.bandCount,
      )
    : Math.max(
        padding * 2 + titleWidth,
        padding * 2 + swatchWidth + 12 + labelWidth,
      )
  const width = Math.min(frame.width - 36, idealWidth)
  const height = horizontal
    ? padding * 2 + titleHeight + style.swatchSize + style.fontSize + 14
    : padding * 2 + titleHeight + options.bandCount * blockHeight + style.fontSize / 2
  const [x, y] = anchorBox(
    position.anchor,
    width,
    height,
    frame,
    18,
    position.offX,
    position.offY,
  )
  const bounds = { key: 'diffLegend', x, y, width, height } as const
  drawElementBox(context, bounds, style)
  context.fillStyle = style.textColor
  context.font = titleFont
  context.textAlign = 'left'
  context.textBaseline = 'top'
  context.fillText(options.title, x + padding, y + padding, width - padding * 2)

  const barX = x + padding
  const barTop = y + padding + titleHeight
  context.font = valueFont
  context.strokeStyle = style.borderColor
  if (horizontal) {
    const barWidth = width - padding * 2
    const bandWidth = barWidth / options.bandCount
    for (let band = 0; band < options.bandCount; band += 1) {
      context.fillStyle = options.colorForBand(band)
      context.fillRect(
        barX + band * bandWidth,
        barTop,
        bandWidth,
        style.swatchSize,
      )
    }
    context.strokeRect(barX + 0.5, barTop + 0.5, barWidth, style.swatchSize)
    context.fillStyle = style.textColor
    context.textBaseline = 'top'
    legendLabelIndices(options.bandCount, barWidth, labelWidth + 14).forEach((index) => {
      const labelX = barX + (index * barWidth) / options.bandCount
      context.textAlign =
        index === 0
          ? 'left'
          : index === options.bandCount
            ? 'right'
            : 'center'
      context.fillText(options.labels[index], labelX, barTop + style.swatchSize + 7, barWidth / 2)
    })
  } else {
    const barHeight = options.bandCount * blockHeight
    const barBottom = barTop + barHeight
    for (let band = 0; band < options.bandCount; band += 1) {
      context.fillStyle = options.colorForBand(band)
      context.fillRect(
        barX,
        barBottom - (band + 1) * blockHeight,
        swatchWidth,
        blockHeight,
      )
    }
    context.strokeRect(barX + 0.5, barTop + 0.5, swatchWidth, barHeight)
    context.fillStyle = style.textColor
    context.textAlign = 'left'
    context.textBaseline = 'middle'
    legendLabelIndices(options.bandCount, barHeight, style.fontSize + 4).forEach((index) => {
      const labelY = barBottom - index * blockHeight
      context.beginPath()
      context.moveTo(barX + swatchWidth, labelY)
      context.lineTo(barX + swatchWidth + 5, labelY)
      context.stroke()
      context.fillText(options.labels[index], barX + swatchWidth + 9, labelY, width - padding * 2 - swatchWidth - 9)
    })
  }
  context.restore()
  return bounds
}
