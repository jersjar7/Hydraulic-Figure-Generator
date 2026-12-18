import type {
  HydraulicCrossSectionScene,
  NewReportFigure,
  WorkspaceDraftSnapshot,
} from '../../core/types'
import { createCanvasReportFigure } from '../figures/canvasReportFigure'
import { crossSectionFigure } from './crossSectionFigure'
import { comparisonTimeLabel } from '../../core/hydraulics/resultTimesteps'

export function createCrossSectionReportFigure(
  canvas: HTMLCanvasElement,
  scene: HydraulicCrossSectionScene,
  baselineLabel: string,
  comparisonLabel: string,
  workspaceDraft: WorkspaceDraftSnapshot,
): NewReportFigure {
  const title = `Cross-Section Comparison - ${scene.line.label}`
  const time = comparisonTimeLabel(scene.baseline, scene.comparison)
  return createCanvasReportFigure(canvas, {
    workspaceId: crossSectionFigure.id,
    workspaceLabel: crossSectionFigure.label,
    title: [title, time].filter(Boolean).join(' · '),
    caption: `${baselineLabel} (${scene.baseline.run.name}) and ${comparisonLabel} (${scene.comparison.run.name}) at ${scene.line.label}. ${time ? `${time}. ` : ''}Distance and elevation in feet.`,
    workspaceDraft,
  })
}
