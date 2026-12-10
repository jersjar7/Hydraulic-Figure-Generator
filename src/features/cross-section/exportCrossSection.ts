import type { HydraulicCrossSectionScene, MapAnnotation } from '../../core/types'
import { crossSectionFigure } from './crossSectionFigure'
import { renderCrossSectionDocument } from './crossSectionRenderer'
import type { CrossSectionFigureSettings } from './crossSectionSettings'

export function renderCrossSectionExport(
  scene: HydraulicCrossSectionScene,
  settings: CrossSectionFigureSettings,
  annotations?: MapAnnotation[],
) {
  const canvas = document.createElement('canvas')
  renderCrossSectionDocument(canvas, { scene, settings, annotations })
  return canvas
}

export function downloadCrossSectionPng(
  scene: HydraulicCrossSectionScene,
  settings: CrossSectionFigureSettings,
  annotations?: MapAnnotation[],
) {
  const canvas = renderCrossSectionExport(scene, settings, annotations)
  const link = document.createElement('a')
  link.download = crossSectionFigure.exportFileName(scene)
  link.href = canvas.toDataURL('image/png')
  link.click()
}
