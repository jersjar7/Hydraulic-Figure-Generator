import {
  useEffect,
  useMemo,
  type Dispatch,
  type SetStateAction,
} from 'react'
import type {
  HydraulicCrossSectionCulvert,
  HydraulicLongitudinalScene,
  HydraulicProfileDataset,
} from '../../core/types'
import { hydraulicProfileFigure } from './hydraulicProfileFigure'

type Options = {
  conditionLabel: string
  dataset: HydraulicProfileDataset
  selectedSectionId: string
  setSelectedSectionId: Dispatch<SetStateAction<string>>
  currentCrossSectionCulvert: HydraulicCrossSectionCulvert | null
  longitudinalCandidate: HydraulicLongitudinalScene | null
}

function buildCrossSectionScenes(
  conditionLabel: string,
  dataset: HydraulicProfileDataset,
) {
  return dataset.sections.map((section) =>
    hydraulicProfileFigure.buildScene({ conditionLabel, section }),
  )
}

export function useHydraulicProfileGeneration({
  conditionLabel,
  dataset,
  selectedSectionId,
  setSelectedSectionId,
  currentCrossSectionCulvert,
  longitudinalCandidate,
}: Options) {
  const crossSectionsReady = dataset.sections.length > 0 && dataset.mappingStatus.ready
  const scenes = useMemo(
    () => crossSectionsReady
      ? buildCrossSectionScenes(conditionLabel, dataset)
      : [],
    [conditionLabel, crossSectionsReady, dataset],
  )
  const baseScene = useMemo(
    () => scenes.find(({ section }) => section.id === selectedSectionId)
      ?? scenes[0]
      ?? null,
    [scenes, selectedSectionId],
  )
  const scene = useMemo(
    () => baseScene
      ? { ...baseScene, culvert: currentCrossSectionCulvert }
      : null,
    [baseScene, currentCrossSectionCulvert],
  )
  const longitudinalScene = longitudinalCandidate?.lines.length
    ? longitudinalCandidate
    : null

  useEffect(() => {
    if (!dataset.sections.some(({ id }) => id === selectedSectionId)) {
      const nextSectionId = dataset.sections[0]?.id ?? ''
      if (nextSectionId !== selectedSectionId) setSelectedSectionId(nextSectionId)
    }
  }, [dataset.sections, selectedSectionId, setSelectedSectionId])

  return {
    scenes,
    scene,
    longitudinalScene,
  }
}
