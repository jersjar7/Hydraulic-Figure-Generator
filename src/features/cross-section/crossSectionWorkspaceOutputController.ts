import type { HydraulicCrossSectionScene, WorkspaceDraftSnapshot } from '../../core/types'
import { createCrossSectionReportFigure } from './crossSectionReportAdapter'
import type { CrossSectionFigureSettings } from './crossSectionSettings'
import { downloadCrossSectionPng, renderCrossSectionExport } from './exportCrossSection'

type Options = {
  scene: HydraulicCrossSectionScene | null
  settings: CrossSectionFigureSettings
  baselineLabel: string
  comparisonLabel: string
  captureDraft(): WorkspaceDraftSnapshot
  renderExport?: typeof renderCrossSectionExport
}

export function createCrossSectionWorkspaceOutputController({
  scene,
  settings,
  baselineLabel,
  comparisonLabel,
  captureDraft,
  renderExport = renderCrossSectionExport,
}: Options) {
  const download = () => {
    if (scene) downloadCrossSectionPng(scene, settings)
  }
  const createExportFigure = () => {
    if (!scene) return null
    return createCrossSectionReportFigure(
      renderExport(scene, settings),
      scene,
      baselineLabel,
      comparisonLabel,
      captureDraft(),
    )
  }
  return { download, createExportFigure }
}
