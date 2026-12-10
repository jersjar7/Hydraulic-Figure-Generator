import type { HydraulicProfileSection } from '../../core/types'

export function hydraulicProfileSectionAnnotationKey({ id, station }: HydraulicProfileSection) {
  return `station:${id}:${station ?? 'unassigned'}`
}
