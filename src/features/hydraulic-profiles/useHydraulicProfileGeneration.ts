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
  HydraulicProfileScene,
} from '../../core/types'
import { hydraulicProfileFigure } from './hydraulicProfileFigure'

type Options = {
  conditionLabel: string
  dataset: HydraulicProfileDataset
  selectedSectionId: string
  setSelectedSectionId: Dispatch<SetStateAction<string>>
  crossSectionCulverts: HydraulicCrossSectionCulvert[]
  longitudinalCandidate: HydraulicLongitudinalScene | null
}

function buildCrossSectionScenes(
  conditionLabel: string,
  dataset: HydraulicProfileDataset,
): HydraulicProfileScene[] {
  return dataset.sections.map((section) =>
    hydraulicProfileFigure.buildScene({ conditionLabel, section }),
  )
}

export function useHydraulicProfileGeneration({
  conditionLabel,
  dataset,
  selectedSectionId,
  setSelectedSectionId,
  crossSectionCulverts,
  longitudinalCandidate,
}: Options) {
  const crossSectionsReady = dataset.sections.length > 0 && dataset.mappingStatus.ready
  const baseScenes = useMemo(
    () => crossSectionsReady
      ? buildCrossSectionScenes(conditionLabel, dataset)
      : [],
    [conditionLabel, crossSectionsReady, dataset],
  )
  const scenes = useMemo(() => {
    const culverts = new Map(crossSectionCulverts.map((culvert) => [culvert.sectionId, culvert]))
    return baseScenes.map((scene) => {
      const culvert = culverts.get(scene.section.id)
      return culvert ? { ...scene, culvert } : scene
    })
  }, [baseScenes, crossSectionCulverts])
  const scene = useMemo(
    () => scenes.find(({ section }) => section.id === selectedSectionId)
      ?? scenes[0]
      ?? null,
    [scenes, selectedSectionId],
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
