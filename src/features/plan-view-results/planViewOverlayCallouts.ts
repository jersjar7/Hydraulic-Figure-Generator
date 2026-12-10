import { overlayCalloutTargets } from '../../core/map/overlayCallouts'
import { FRAMES, canvasPointToMap, mapPointToCanvas } from '../../core/mapRenderer'
import type { AnnotationDefaults, Bounds, MapAnnotation, MapOverlay, PlanViewResultSettings } from '../../core/types'

export function buildPlanViewOverlayCallouts(
  overlay: MapOverlay,
  existing: MapAnnotation[],
  defaults: AnnotationDefaults,
  bounds: Bounds,
  settings: PlanViewResultSettings,
): MapAnnotation[] {
  const placed = new Set(existing.flatMap(({ sourceOverlayFeature }) =>
    sourceOverlayFeature?.overlayId === overlay.id ? [sourceOverlayFeature.featureIndex] : []))
  const frame = FRAMES[settings.orientation]
  return overlayCalloutTargets(overlay).flatMap(({ point, text, sourceOverlayFeature }, index) => {
    if (placed.has(sourceOverlayFeature.featureIndex)) return []
    const screen = mapPointToCanvas(point, bounds, settings)
    const side = index % 2 ? 1 : -1
    const label = canvasPointToMap(
      Math.max(62, Math.min(frame.width - 62, screen.x + side * 72)),
      Math.max(26, Math.min(frame.height - 26, screen.y - 38)),
      bounds, settings,
    )
    return [{
      id: crypto.randomUUID(), kind: 'leader', text, sourceOverlayFeature,
      color: defaults.color, fillColor: defaults.fillColor, lineWidth: defaults.lineWidth,
      fontSize: defaults.fontSize, dashed: defaults.dashed, rotation: defaults.rotation,
      background: true, points: [point, label], defaultPoints: [point, label],
      locked: false, leaderVisible: true,
    }]
  })
}
