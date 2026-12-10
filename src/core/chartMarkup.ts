import type { MapAnnotation, MapCoordinate } from './types'
import { drawAnnotations, drawAnnotationSelection } from './map/annotationLayer'
import type { MapFrame } from './map/view'

// Chart markup is stored in fractions of the figure page. Rendering always
// uses the full output page, independent of the editor's scroll and zoom.
export type ChartMarkup = Readonly<Record<string, MapAnnotation[]>>
export type ChartMarkupLayer = { annotations?: MapAnnotation[]; selectedAnnotationId?: string | null }

const EMPTY_ANNOTATIONS: MapAnnotation[] = []

export function chartAnnotations(markup: ChartMarkup | undefined, key: string | undefined) {
  return (key && markup && Object.hasOwn(markup, key) ? markup[key] : undefined) ?? EMPTY_ANNOTATIONS
}

export function chartPageView(frame: MapFrame) {
  return { toScreen: (x: number, y: number): [number, number] => [x * frame.width, y * frame.height] }
}

export function chartPagePoint(point: MapCoordinate, frame: MapFrame): MapCoordinate {
  return { x: point.x / frame.width, y: point.y / frame.height }
}

export function drawChartMarkup(
  context: CanvasRenderingContext2D,
  annotations: MapAnnotation[] | undefined,
  selectedId?: string | null,
) {
  if (!annotations?.length) return
  const view = chartPageView(context.canvas)
  drawAnnotations(context, annotations, view)
  const selected = annotations.find((item) => item.id === selectedId && item.visible !== false)
  if (selected) drawAnnotationSelection(context, selected, view)
}
