import type {
  FigureObject,
  FigureCoordinateSpace,
  MapAnnotation,
} from '../../core/types'
import type { FigureObjectAdapter } from '../figure-objects/figureObjectAdapter'

export function annotationFigureObjectAdapter(space: FigureCoordinateSpace): FigureObjectAdapter<MapAnnotation> {
  return {
    toFigureObject: (annotation, index) => ({
      id: annotation.id,
      kind: `annotation:${annotation.kind}`,
      coordinateSpace: space,
      visible: true,
      locked: annotation.locked ?? false,
      zIndex: index,
      points: annotation.points.map((point) => ({ ...point })),
      ...(annotation.kind === 'leader' || annotation.kind === 'result'
        ? {
            anchor: {
              pointIndex: 0,
              fixed: Boolean(annotation.hydraulicExtremum || annotation.sourceOverlayFeature),
            },
            leader: {
              visible: annotation.leaderVisible ?? true,
              fromPointIndex: 0,
              toPointIndex: 1,
            },
          }
        : {}),
    }),
    fromFigureObject: (annotation, object) => {
      const callout = annotation.kind === 'leader' || annotation.kind === 'result'
      return {
        ...annotation,
        id: object.id,
        points: object.points.map((point) => ({ ...point })),
        ...(annotation.locked !== undefined || object.locked
          ? { locked: object.locked }
          : {}),
        ...(callout && (annotation.leaderVisible !== undefined || object.leader?.visible === false)
          ? { leaderVisible: object.leader?.visible ?? true }
          : {}),
      }
    },
  }
}

export const mapAnnotationFigureObjectAdapter = annotationFigureObjectAdapter('map')

export function mapAnnotationAsFigureObject(
  annotation: MapAnnotation,
  index = 0,
): FigureObject {
  return mapAnnotationFigureObjectAdapter.toFigureObject(annotation, index)
}
