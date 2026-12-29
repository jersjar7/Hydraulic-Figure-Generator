import type {
  HydraulicProfileDatasetConfiguration,
  HydraulicProfileMappingStatus,
} from '../types'
import type { HydraulicProfileStationReferenceScore } from './analyzeStationReferences'

function detectedReference(scores: HydraulicProfileStationReferenceScore[]) {
  const [best, runnerUp] = scores
  if (!best || best.lowestSectionCount === 0) return null
  if (runnerUp && best.lowestSectionCount === runnerUp.lowestSectionCount) return null
  return best.slot
}

export function resolveHydraulicProfileMapping(
  configuration: HydraulicProfileDatasetConfiguration,
  scores: HydraulicProfileStationReferenceScore[],
): HydraulicProfileMappingStatus {
  const recommendedSlot = detectedReference(scores)
  const configuredSlot = configuration.stationReferenceSlot
  const grounds = configuration.definitions.filter(({ kind }) => kind === 'ground')
  const rankedGround = scores.find(({ slot }) => grounds.some((ground) => ground.slot === slot))
  const groundSlot = rankedGround?.slot ?? grounds[0]?.slot
  const referenceSlot = configuredSlot ?? groundSlot ?? recommendedSlot
  const source = configuredSlot != null
    ? 'configured' as const
    : referenceSlot != null && referenceSlot === recommendedSlot
      ? 'detected' as const
      : groundSlot != null ? 'assigned-ground' as const : 'unresolved' as const
  if (referenceSlot == null) {
    return {
      ready: false,
      referenceSlot,
      recommendedSlot,
      source,
      message: 'Choose the ground profile used to order sections and assign station labels.',
    }
  }
  let message = null
  if (configuredSlot == null && recommendedSlot != null) {
    if (groundSlot == null) {
      message = `No dataset is marked as ground. The preview uses Dataset ${referenceSlot + 1}, which has the lowest values, to order stations.`
    } else if (recommendedSlot !== referenceSlot) {
      const groundName = grounds.find(({ slot }) => slot === groundSlot)?.name
      message = `Dataset ${recommendedSlot + 1} has the lowest values. The preview uses the assigned ground, Dataset ${referenceSlot + 1} (${groundName}), to order stations.`
    }
  }
  return {
    ready: true,
    referenceSlot,
    recommendedSlot,
    source,
    message,
  }
}
