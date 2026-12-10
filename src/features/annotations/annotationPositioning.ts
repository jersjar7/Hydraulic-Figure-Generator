import { hitTestAnnotation, type AnnotationHit } from '../../core/map/annotationLayer'
import type { MapFrame } from '../../core/map/view'
import type { Bounds, FigureObjectBounds, FigureSettings, MapAnnotation, MapCoordinate } from '../../core/types'
import type { FigureCoordinateAdapter } from '../figure-objects/figureObjectCoordinates'
import { createMapFigureObjectContext } from '../figure-objects/mapFigureObjectContext'

export type AnnotationPositioning = {
  frame: MapFrame
  frameBounds: FigureObjectBounds
  adapter: FigureCoordinateAdapter
  hitTest(annotations: MapAnnotation[], point: MapCoordinate): AnnotationHit | null
}

export type AnnotationPositioningOptions =
  | { bounds: Bounds; settings: FigureSettings }
  | { annotationPositioning: AnnotationPositioning }

export function resolveAnnotationPositioning(options: AnnotationPositioningOptions): AnnotationPositioning {
  if ('annotationPositioning' in options) return options.annotationPositioning
  const { bounds, settings } = options
  return {
    ...createMapFigureObjectContext(bounds, settings),
    hitTest: (annotations, { x, y }) => hitTestAnnotation(annotations, bounds, settings, x, y),
  }
}
