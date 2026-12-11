import { createDefaultFigureSettings } from '../../core/defaults'
import type { FigureSettings, MapViewSettings } from '../../core/types'

export type CrossSectionMapView = MapViewSettings & Pick<FigureSettings, 'differenceRamp' | 'showResultFill'>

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
  orientation, zoom, rotation, basemapOpacity, panX, panY, differenceRamp, showResultFill,
}: CrossSectionMapView): Partial<CrossSectionMapView> | undefined {
  const view = { orientation, zoom, rotation, basemapOpacity, panX, panY, differenceRamp, showResultFill }
  const changes = (Object.keys(view) as (keyof CrossSectionMapView)[])
    .filter((key) => view[key] !== DEFAULT_MAP_SETTINGS[key])
  return changes.length ? Object.fromEntries(changes.map((key) => [key, view[key]])) : undefined
}
