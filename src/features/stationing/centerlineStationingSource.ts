import { generateCenterlineStationTicks } from '../../core/centerlineStationing'
import { splitCenterlineStroke } from '../../core/stationing/centerlineStrokeRange'
import type {
  CenterlineCandidate,
  CenterlineDirection,
  CenterlineStationLayer,
  CenterlineStationingSettings,
  CenterlineStrokeRange,
} from '../../core/types'

export type CenterlineStationingSource = {
  centerlines: Array<{
    centerline: CenterlineCandidate
    direction: CenterlineDirection
    startStation: number
    strokeRange?: CenterlineStrokeRange
  }>
}

function stationTicks(
  source: CenterlineStationingSource['centerlines'][number],
  settings: CenterlineStationingSettings,
) {
  const ticks = generateCenterlineStationTicks(
    source.centerline,
    source.direction,
    source.startStation,
    settings,
  )
  return ticks.map((tick) => ({
    ...tick,
    legacyId: tick.id,
    id: `${source.centerline.id}:${tick.id}`,
  }))
}

export function buildCenterlineStationingLayers(
  source: CenterlineStationingSource | null | undefined,
  settings: CenterlineStationingSettings,
  selectedLabelId: string | null = null,
): CenterlineStationLayer[] {
  if (!source) return []
  return source.centerlines.map((item) => ({
    centerline: item.centerline,
    direction: item.direction,
    ticks: stationTicks(item, settings),
    strokeParts: item.strokeRange
      ? splitCenterlineStroke(item.centerline, item.direction, item.startStation, item.strokeRange)
      : undefined,
    selectedLabelId,
    allowLegacyOverrides: source.centerlines.length === 1,
  }))
}
