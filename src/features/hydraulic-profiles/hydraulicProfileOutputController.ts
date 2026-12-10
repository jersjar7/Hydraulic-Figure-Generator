import type {
  HydraulicLongitudinalScene,
  HydraulicProfileScene,
  IngestNotice,
  NewReportFigure,
} from '../../core/types'
import { chartAnnotations } from '../../core/chartMarkup'
import { createWorkspaceDraftSnapshot } from '../figures/workspaceDraftRepository'
import { downloadHydraulicLongitudinalPng, downloadHydraulicProfilePng, downloadHydraulicStationWord } from './exportHydraulicProfile'
import type { HydraulicProfileProjectState } from './hydraulicProfileProjectFile'
import {
  createHydraulicLongitudinalReportFigure,
  createHydraulicProfileReportFigure,
} from './hydraulicProfileReportAdapter'
import type { HydraulicProfileFigureSettings } from './hydraulicProfileSettings'
import { hydraulicProfileWorkspaceDraft } from './hydraulicProfileWorkspaceDraft'
import { hydraulicProfileSectionAnnotationKey } from './hydraulicProfileAnnotationKey'

type Options = {
  snapshot: HydraulicProfileProjectState
  settings: HydraulicProfileFigureSettings
  scene: HydraulicProfileScene | null
  longitudinalScene: HydraulicLongitudinalScene | null
  scenes: HydraulicProfileScene[]
  addFigure(figure: NewReportFigure): unknown
  appendNotices(notices: IngestNotice[]): void
}

export function createHydraulicProfileOutputController({
  snapshot,
  settings,
  scene,
  longitudinalScene,
  scenes,
  addFigure,
  appendNotices,
}: Options) {
  const stationAnnotations = ({ section }: HydraulicProfileScene) =>
    chartAnnotations(snapshot.chartMarkup, hydraulicProfileSectionAnnotationKey(section))
  const longitudinalAnnotations = chartAnnotations(snapshot.chartMarkup, 'longitudinal')
  const captureDraft = (selectedSectionId = snapshot.selectedSectionId) =>
    createWorkspaceDraftSnapshot(hydraulicProfileWorkspaceDraft, {
      ...snapshot,
      selectedSectionId,
    })

  const createCrossSectionFigure = (generatedScene: HydraulicProfileScene) =>
    createHydraulicProfileReportFigure(
      { scene: generatedScene, settings, annotations: stationAnnotations(generatedScene) },
      captureDraft(generatedScene.section.id),
    )

  const createExportFigure = () => {
    if (snapshot.view === 'longitudinal') {
      return longitudinalScene
        ? createHydraulicLongitudinalReportFigure(
            longitudinalScene,
            settings,
            captureDraft(),
            longitudinalAnnotations,
          )
        : null
    }
    return scene ? createCrossSectionFigure(scene) : null
  }

  const addAllToExport = () => {
    if (scenes.length === 0) return
    scenes.forEach((generatedScene) => addFigure(
      createCrossSectionFigure(generatedScene),
    ))
    appendNotices([{
      level: 'success',
      text: `${scenes.length} hydraulic cross sections were added to the Export Collection.`,
    }])
  }

  const download = () => {
    if (snapshot.view === 'longitudinal' && longitudinalScene) {
      downloadHydraulicLongitudinalPng(longitudinalScene, settings, longitudinalAnnotations)
    } else if (scene) {
      downloadHydraulicProfilePng(scene, settings, stationAnnotations(scene))
    }
  }

  const downloadStationWord = (ids: ReadonlySet<string>, signal: AbortSignal, onProgress: (completed: number) => void) =>
    downloadHydraulicStationWord(scenes.filter(({ section }) => ids.has(section.id)), settings, stationAnnotations, signal, onProgress)

  return { createExportFigure, addAllToExport, download, downloadStationWord }
}
