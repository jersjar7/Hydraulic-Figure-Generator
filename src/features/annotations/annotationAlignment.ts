import type { Bounds, FigureSettings, MapAnnotation } from '../../core/types'
import { nudgeSelectedAnnotationCommand } from './annotationEditorOperations'
import { isAnchoredMapCallout } from './mapAnnotationManipulation'
import { resolveAnnotationPositioning, type AnnotationPositioningOptions } from './annotationPositioning'

export type AnnotationAlignment = 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom'

// Align the label's reference point in page space. The sampled point of a
// callout stays fixed, including when the map is rotated or zoomed.
export function alignAnnotationCommand(
  selected: MapAnnotation,
  alignment: AnnotationAlignment,
  bounds: Bounds,
  settings: FigureSettings,
) {
  return alignAnnotationInFrameCommand(selected, alignment, { bounds, settings })
}

export function alignAnnotationInFrameCommand(
  selected: MapAnnotation,
  alignment: AnnotationAlignment,
  positioning: AnnotationPositioningOptions,
) {
  if (selected.locked || (selected.kind !== 'text' && !isAnchoredMapCallout(selected))) return null
  const point = selected.points[isAnchoredMapCallout(selected) ? 1 : 0]
  if (!point) return null
  const { adapter, frame } = resolveAnnotationPositioning(positioning)
  const position = adapter.toFrame(point)
  const horizontal = alignment === 'left' || alignment === 'center' || alignment === 'right'
  const target = horizontal
    ? alignment === 'left' ? 48 : alignment === 'right' ? frame.width - 48 : frame.width / 2
    : alignment === 'top' ? 96 : alignment === 'bottom' ? frame.height - 48 : frame.height / 2
  const command = nudgeSelectedAnnotationCommand({
    selected, ...positioning,
    dx: horizontal ? target - position.x : 0,
    dy: horizontal ? 0 : target - position.y,
  })
  return command ? { ...command, label: `align annotation ${alignment}`, mergeKey: undefined } : null
}
