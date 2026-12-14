import type {
  CenterlineCandidate, CenterlineDirection, CenterlineStrokeParts, CenterlineStrokeRange,
} from '../contracts/stationing'
import { centerlineDistances, centerlineOffsetAtStation, centerlinePointAtOffset } from './centerlineTicks'

export function isCenterlineStrokeRange(value: unknown): value is CenterlineStrokeRange {
  if (!value || typeof value !== 'object') return false
  const range = value as CenterlineStrokeRange
  return Number.isFinite(range.startStation) && Number.isFinite(range.endStation)
    && range.startStation < range.endStation && Number.isFinite(range.width) && range.width > 0
}

// Station fields display up to thousandths of a foot.
const STATION_ROUNDING = 0.0005

export function strokeRangeFitsCenterline(
  range: CenterlineStrokeRange, startStation: number, lengthFeet: number,
) {
  return isCenterlineStrokeRange(range)
    && range.startStation >= startStation - STATION_ROUNDING
    && range.endStation <= startStation + lengthFeet + STATION_ROUNDING
}

export function splitCenterlineStroke(
  centerline: CenterlineCandidate,
  direction: CenterlineDirection,
  startStation: number,
  range: CenterlineStrokeRange,
): CenterlineStrokeParts | undefined {
  if (!strokeRangeFitsCenterline(range, startStation, centerline.lengthFeet)) return undefined
  const a = centerlineOffsetAtStation(centerline, direction, startStation, range.startStation)
  const b = centerlineOffsetAtStation(centerline, direction, startStation, range.endStation)
  const from = Math.max(0, Math.min(a, b))
  const to = Math.min(centerline.lengthFeet, Math.max(a, b))
  if (from >= to) return undefined
  const distances = centerlineDistances(centerline)
  const fromPoint = centerlinePointAtOffset(centerline, distances, from, direction).mapPoint
  const toPoint = centerlinePointAtOffset(centerline, distances, to, direction).mapPoint
  const before = from > 0
    ? [...centerline.mapPoints.filter((_, index) => distances[index] < from), fromPoint] : []
  const after = to < centerline.lengthFeet
    ? [toPoint, ...centerline.mapPoints.filter((_, index) => distances[index] > to)] : []
  return {
    before,
    within: [fromPoint, ...centerline.mapPoints.filter((_, index) =>
      distances[index] > from && distances[index] < to), toPoint],
    after,
    width: range.width,
  }
}
