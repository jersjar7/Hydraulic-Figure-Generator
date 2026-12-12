import type { ChartLegendPlacement } from '../../core/contracts/chartStyle'
import type { MapFrame } from '../../core/map/view'
import type { MapInteractionTool, ScreenPoint } from '../map-interactions/mapInteraction'
import type { ChartPlotFrame } from './chartCanvas'

const LEGEND_PAGE_INSET = 5

function legendTravel(page: MapFrame, box: MapFrame) {
  return {
    x: Math.max(0, page.width - box.width - 2 * LEGEND_PAGE_INSET),
    y: Math.max(0, page.height - box.height - 2 * LEGEND_PAGE_INSET),
  }
}

export function chartLegendOrigin(page: MapFrame, box: MapFrame, placement: ChartLegendPlacement) {
  const travel = legendTravel(page, box)
  return { left: LEGEND_PAGE_INSET + placement.x * travel.x, top: LEGEND_PAGE_INSET + placement.y * travel.y }
}

export function hitChartLegend(box: ChartPlotFrame | undefined, point: ScreenPoint) {
  return Boolean(box && point.x >= box.left && point.x <= box.left + box.width
    && point.y >= box.top && point.y <= box.top + box.height)
}

export type ChartLegendDragTarget = {
  bounds(): ChartPlotFrame | undefined
  onSelect(): void
  onChange(placement: ChartLegendPlacement): void
}

export function createChartLegendDragTool(
  page: MapFrame,
  target: ChartLegendDragTarget,
  preview: (placement?: ChartLegendPlacement) => void,
): MapInteractionTool {
  return {
    id: 'chart-legend',
    begin: ({ screenPoint: start }) => {
      const box = target.bounds()
      if (!box || !hitChartLegend(box, start)) return null
      const travel = legendTravel(page, box)
      const fraction = (offset: number, range: number) => range > 0 ? Math.max(0, Math.min(1, offset / range)) : 0
      const placementAt = (point: ScreenPoint) => ({
        x: fraction(box.left + point.x - start.x - LEGEND_PAGE_INSET, travel.x),
        y: fraction(box.top + point.y - start.y - LEGEND_PAGE_INSET, travel.y),
      })
      return {
        handled: true,
        capturePointer: true,
        session: {
          id: 'move-chart-legend',
          move: ({ screenPoint }) => preview(placementAt(screenPoint)),
          finish: ({ screenPoint }) => {
            if (screenPoint.x !== start.x || screenPoint.y !== start.y) {
              target.onChange(placementAt(screenPoint))
            } else {
              target.onSelect()
            }
            preview()
          },
          cancel: () => preview(),
        },
      }
    },
  }
}
