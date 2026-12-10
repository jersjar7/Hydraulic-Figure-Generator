import type {
  FigureSettings,
  MapElementPositions,
  WetDryElementStyle,
} from '../types'
import { chartTextFont } from '../figureTextStyle'
import { mapElementTextStyle } from '../figureElements'
import { anchorBox, drawElementBox } from './mapElementLayout'
import type { MapFrame } from './view'

export function drawWetDryKey(
  context: CanvasRenderingContext2D,
  frame: MapFrame,
  settings: FigureSettings,
  position: MapElementPositions['wetDry'],
  style: WetDryElementStyle,
) {
  const padding = 12
  const swatchHeight = Math.max(10, Math.round(style.swatchSize * 0.55))
  const titleFont = chartTextFont({ ...mapElementTextStyle(style, 700), size: style.fontSize + 1 })
  const labelFont = chartTextFont(mapElementTextStyle(style))
  const rows = [
    [style.wetLabel, settings.newlyWetColor],
    [style.dryLabel, settings.newlyDryColor],
  ] as const
  context.save()
  context.font = titleFont
  const titleWidth = context.measureText(style.title).width
  context.font = labelFont
  const itemWidths = rows.map(
    ([label]) =>
      style.swatchSize + 10 + context.measureText(label).width,
  )
  const titleHeight = style.fontSize + 14
  const horizontal = style.orientation === 'horizontal'
  const width = Math.min(frame.width - 36,
    horizontal
      ? Math.max(
          titleWidth + padding * 2,
          itemWidths.reduce((total, value) => total + value, 0) +
            padding * 2 +
            20,
        )
      : Math.max(titleWidth, ...itemWidths) + padding * 2)
  const rowHeight = Math.max(style.fontSize, swatchHeight)
  const height =
    horizontal
      ? padding * 2 + titleHeight + rowHeight
      : padding * 2 + titleHeight + rows.length * (rowHeight + 8)
  const [x, y] = anchorBox(
    position.anchor,
    width,
    height,
    frame,
    18,
    position.offX,
    position.offY,
  )
  const bounds = { key: 'wetDry', x, y, width, height } as const
  drawElementBox(context, bounds, style)
  context.fillStyle = style.textColor
  context.textAlign = 'left'
  context.textBaseline = 'top'
  context.font = titleFont
  context.fillText(style.title, x + padding, y + padding, width - padding * 2)
  context.font = labelFont
  context.textBaseline = 'middle'
  const itemSpace = width - padding * 2 - (horizontal ? 20 : 0)
  const totalItemWidth = itemWidths.reduce((total, value) => total + value, 0)
  let rowX = x + padding
  rows.forEach(([label, color], index) => {
    const rowY =
      y +
      padding +
      titleHeight +
      (horizontal ? 0 : index * (rowHeight + 8))
    const itemWidth = horizontal ? itemSpace * itemWidths[index] / totalItemWidth : itemSpace
    context.fillStyle = color
    context.fillRect(rowX, rowY + (rowHeight - swatchHeight) / 2, style.swatchSize, swatchHeight)
    context.fillStyle = style.textColor
    context.fillText(
      label,
      rowX + style.swatchSize + 10,
      rowY + rowHeight / 2,
      Math.max(1, itemWidth - style.swatchSize - 10),
    )
    if (horizontal) {
      rowX += itemWidth + 20
    }
  })
  context.restore()
  return bounds
}
