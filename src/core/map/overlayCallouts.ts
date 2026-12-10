import type { GeoJsonGeometry, MapCoordinate, MapOverlay } from '../types'
import { lonLatToMercator } from './overlayLayer'

function projectedPoint(value: unknown): MapCoordinate | undefined {
  if (!Array.isArray(value) || !Number.isFinite(value[0]) || !Number.isFinite(value[1])
    || Math.abs(value[0]) > 180 || Math.abs(value[1]) > 90) return
  const [x, y] = lonLatToMercator(value[0], Math.max(-85.05112878, Math.min(85.05112878, value[1])))
  return { x, y }
}

function midpoint(path: unknown): { point: MapCoordinate; length: number } | undefined {
  if (!Array.isArray(path)) return
  const points = path.map(projectedPoint)
  const segments = points.flatMap((start, index) => {
    const end = points[index + 1]
    return start && end ? [{ start, end, length: Math.hypot(end.x - start.x, end.y - start.y) }] : []
  })
  const length = segments.reduce((total, segment) => total + segment.length, 0)
  let remaining = length / 2
  for (const segment of segments) {
    if (segment.length > 0 && remaining <= segment.length) {
      const fraction = remaining / segment.length
      return { length, point: {
        x: segment.start.x + (segment.end.x - segment.start.x) * fraction,
        y: segment.start.y + (segment.end.y - segment.start.y) * fraction,
      } }
    }
    remaining -= segment.length
  }
  const point = points.find(Boolean)
  return point ? { point, length } : undefined
}

function anchor(geometry: GeoJsonGeometry): MapCoordinate | undefined {
  const { type, coordinates } = geometry
  if (type === 'Point') return projectedPoint(coordinates)
  if (type === 'LineString') return midpoint(coordinates)?.point
  if (type === 'MultiPoint' && Array.isArray(coordinates)) return coordinates.map(projectedPoint).find(Boolean)
  if (type === 'MultiLineString' && Array.isArray(coordinates)) {
    return coordinates.map(midpoint).filter((part) => part !== undefined).sort((a, b) => b.length - a.length)[0]?.point
  }
  if (type === 'GeometryCollection') return geometry.geometries?.map(anchor).find(Boolean)
}

function labelValue(value: unknown) {
  return typeof value === 'string' ? value.trim() : typeof value === 'number' && Number.isFinite(value) ? String(value) : ''
}

export function overlayLabelFields(overlay: MapOverlay) {
  return [...new Set(overlay.geojson.features.flatMap(({ properties }) =>
    Object.entries(properties ?? {}).filter(([, value]) => labelValue(value)).map(([key]) => key)))].sort()
}

export function overlayCalloutTargets(overlay: MapOverlay) {
  return overlay.geojson.features.flatMap((feature, featureIndex) => {
    const point = feature.geometry && anchor(feature.geometry)
    if (!point) return []
    const text = overlay.labelField ? labelValue(feature.properties?.[overlay.labelField]) : ''
    return [{ point, text: text || `Feature ${featureIndex + 1}`, sourceOverlayFeature: { overlayId: overlay.id, featureIndex } }]
  })
}
