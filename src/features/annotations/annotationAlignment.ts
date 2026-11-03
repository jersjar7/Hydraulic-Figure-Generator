import { FRAMES, mapPointToCanvas } from '../../core/mapRenderer'
import type { Bounds, FigureSettings, MapAnnotation } from '../../core/types'
import { nudgeSelectedAnnotationCommand } from './annotationEditorOperations'
import { isAnchoredMapCallout } from './mapAnnotationManipulation'

export type AnnotationAlignment = 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom'

// Align the label's reference point in page space. The sampled point of a
// callout stays fixed, including when the map is rotated or zoomed.
export function alignAnnotationCommand(
  selected: MapAnnotation,
  alignment: AnnotationAlignment,
  bounds: Bounds,
  settings: FigureSettings,
) {
  if (selected.locked || (selected.kind !== 'text' && !isAnchoredMapCallout(selected))) return null
  const point = selected.points[isAnchoredMapCallout(selected) ? 1 : 0]
  if (!point) return null
  const position = mapPointToCanvas(point, bounds, settings)
  const frame = FRAMES[settings.orientation]
  const horizontal = alignment === 'left' || alignment === 'center' || alignment === 'right'
  const target = horizontal
    ? alignment === 'left' ? 48 : alignment === 'right' ? frame.width - 48 : frame.width / 2
    : alignment === 'top' ? 96 : alignment === 'bottom' ? frame.height - 48 : frame.height / 2
  const command = nudgeSelectedAnnotationCommand({
    selected, bounds, settings,
    dx: horizontal ? target - position.x : 0,
    dy: horizontal ? 0 : target - position.y,
  })
  return command ? { ...command, label: `align annotation ${alignment}`, mergeKey: undefined } : null
}
