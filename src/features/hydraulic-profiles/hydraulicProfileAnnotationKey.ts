import type { HydraulicProfileSection } from '../../core/types'

export function hydraulicProfileSectionAnnotationKey({ id, station, automaticStation }: HydraulicProfileSection) {
  const originalStation = automaticStation === undefined ? station : automaticStation
  return `station:${id}:${originalStation ?? 'unassigned'}`
}

export function hydraulicProfileSectionTitle(section: HydraulicProfileSection) {
  return section.station == null ? section.stationLabel : `Station ${section.stationLabel}`
}
