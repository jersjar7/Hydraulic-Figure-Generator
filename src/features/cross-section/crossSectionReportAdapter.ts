import type {
  HydraulicCrossSectionScene,
  NewReportFigure,
  WorkspaceDraftSnapshot,
} from '../../core/types'
import { createCanvasReportFigure } from '../figures/canvasReportFigure'
import { crossSectionFigure } from './crossSectionFigure'

export function createCrossSectionReportFigure(
  canvas: HTMLCanvasElement,
  scene: HydraulicCrossSectionScene,
  baselineLabel: string,
  comparisonLabel: string,
  workspaceDraft: WorkspaceDraftSnapshot,
): NewReportFigure {
  const title = `Cross-Section Comparison - ${scene.line.label}`
  return createCanvasReportFigure(canvas, {
    workspaceId: crossSectionFigure.id,
    workspaceLabel: crossSectionFigure.label,
    title,
    caption: `${baselineLabel} (${scene.baseline.run.name}) and ${comparisonLabel} (${scene.comparison.run.name}) at ${scene.line.label}. Distance and elevation in feet.`,
    workspaceDraft,
  })
}
