import type { HydraulicProfileDatasetConfiguration } from '../types'

export function applyHydraulicProfileStationGround(
  configuration: HydraulicProfileDatasetConfiguration,
  stationGroundSlot: number,
): HydraulicProfileDatasetConfiguration {
  const selected = configuration.definitions.find(({ slot }) => slot === stationGroundSlot)
  if (!selected) return configuration
  if (selected.kind === 'ground') return { ...configuration, stationReferenceSlot: stationGroundSlot }

  const grounds = configuration.definitions.filter(({ kind }) => kind === 'ground')
  const previous = grounds.length === 1 && configuration.definitions.every(({ kind }) => kind !== 'other')
    ? grounds[0] : undefined
  return {
    ...configuration,
    stationReferenceSlot: stationGroundSlot,
    definitions: configuration.definitions.map((definition) => {
      if (definition.slot === stationGroundSlot) {
        return { ...definition, kind: 'ground', name: previous?.name ?? `Dataset ${definition.slot + 1}` }
      }
      if (definition.slot === previous?.slot) {
        return { ...definition, kind: 'wse', name: `Dataset ${definition.slot + 1}` }
      }
      return definition
    }),
  }
}
