import { createDefaultFigureSettings } from '../../core/defaults'
import type { MapViewSettings } from '../../core/types'

const DEFAULT_MAP_SETTINGS = createDefaultFigureSettings()

export function createDefaultCrossSectionMapSettings() {
  return {
    ...createDefaultFigureSettings(),
    showTitle: false,
    showLegend: false,
    showNorth: true,
    showScale: true,
    showWetDryKey: false,
    showAssessmentLabels: false,
  }
}

export function crossSectionMapViewChanges({
  orientation, zoom, rotation, basemapOpacity, panX, panY,
}: MapViewSettings): Partial<MapViewSettings> | undefined {
  const view = { orientation, zoom, rotation, basemapOpacity, panX, panY }
  const changes = (Object.keys(view) as (keyof MapViewSettings)[])
    .filter((key) => view[key] !== DEFAULT_MAP_SETTINGS[key])
  return changes.length ? Object.fromEntries(changes.map((key) => [key, view[key]])) : undefined
}
