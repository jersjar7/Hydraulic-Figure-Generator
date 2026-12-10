import type {
  FigureObjectDragTarget,
  MapAnnotation,
  MapCoordinate,
} from '../../core/types'
import { updateFigureObjectCommand } from '../figure-objects/figureObjectCommands'
import {
  duplicateFigureObject,
  moveFigureObjectInFrame,
} from '../figure-objects/figureObjectGeometry'
import { annotationFigureObjectAdapter, mapAnnotationFigureObjectAdapter } from './mapAnnotationFigureObject'
import { resolveAnnotationPositioning, type AnnotationPositioningOptions } from './annotationPositioning'

const FRAME_PADDING = 20

function samePoints(
  left: readonly MapCoordinate[],
  right: readonly MapCoordinate[],
) {
  return (
    left.length === right.length &&
    left.every(
      (point, index) =>
        point.x === right[index]?.x && point.y === right[index]?.y,
    )
  )
}

export function isAnchoredMapCallout(annotation: MapAnnotation) {
  return annotation.kind === 'leader' || annotation.kind === 'result'
}

export function mapAnnotationDragTarget(
  annotation: MapAnnotation,
  part: 'body' | 'segment' | 'start' | 'end',
): FigureObjectDragTarget {
  if (!isAnchoredMapCallout(annotation)) return { type: 'body' }
  if (part === 'start') return { type: 'point', pointIndex: 0 }
  if (part === 'end' || part === 'body') {
    return { type: 'point', pointIndex: 1 }
  }
  return { type: 'body' }
}

export function duplicateMapAnnotationFigureObject({
  annotation,
  index,
  id,
  offset = { x: 18, y: 18 },
  ...positioning
}: AnnotationPositioningOptions & {
  annotation: MapAnnotation
  index: number
  id: string
  offset?: { x: number; y: number }
}) {
  const context = resolveAnnotationPositioning(positioning)
  const adapter = annotationFigureObjectAdapter(context.adapter.space)
  const duplicated = adapter.fromFigureObject(
    annotation,
    duplicateFigureObject(
      adapter.toFigureObject(annotation, index),
      id,
      offset,
      context.adapter,
      context.frameBounds,
      FRAME_PADDING,
    ),
  )
  const { hydraulicExtremum: _hydraulicExtremum, sourceOverlayFeature: _sourceOverlayFeature, ...copy } = duplicated
  return {
    ...copy,
    locked: false,
    defaultPoints: copy.points.map((point) => ({ ...point })),
  }
}

export function nudgeMapAnnotationFigureObjectCommand({
  id,
  dx,
  dy,
  ...positioning
}: AnnotationPositioningOptions & {
  id: string
  dx: number
  dy: number
}) {
  const context = resolveAnnotationPositioning(positioning)
  return updateFigureObjectCommand<MapAnnotation>({
    id,
    label: 'nudge annotation',
    mergeKey: `nudge:${id}`,
    adapter: annotationFigureObjectAdapter(context.adapter.space),
    update: (object) =>
      moveFigureObjectInFrame(
        object,
        object.kind === 'annotation:leader' ||
          object.kind === 'annotation:result'
          ? { type: 'point', pointIndex: 1 }
          : { type: 'body' },
        { x: dx, y: dy },
        context.adapter,
        context.frameBounds,
        FRAME_PADDING,
      ),
  })
}

export function setMapAnnotationLockedCommand({
  id,
  locked,
}: {
  id: string
  locked: boolean
}) {
  return updateFigureObjectCommand<MapAnnotation>({
    id,
    label: locked ? 'lock annotation position' : 'unlock annotation position',
    adapter: mapAnnotationFigureObjectAdapter,
    update: (object) =>
      object.locked === locked ? object : { ...object, locked },
  })
}

export function setMapCalloutLeaderVisibleCommand({
  id,
  visible,
}: {
  id: string
  visible: boolean
}) {
  return updateFigureObjectCommand<MapAnnotation>({
    id,
    label: visible ? 'show callout leader' : 'hide callout leader',
    adapter: mapAnnotationFigureObjectAdapter,
    update: (object) =>
      !object.leader || object.leader.visible === visible
        ? object
        : {
            ...object,
            leader: { ...object.leader, visible },
          },
  })
}

export function resetMapAnnotationPositionCommand({
  id,
  points,
}: {
  id: string
  points: readonly MapCoordinate[]
}) {
  return updateFigureObjectCommand<MapAnnotation>({
    id,
    label: 'reset annotation position',
    adapter: mapAnnotationFigureObjectAdapter,
    update: (object) =>
      object.locked || samePoints(object.points, points)
        ? object
        : {
            ...object,
            points: points.map((point) => ({ ...point })),
          },
  })
}
