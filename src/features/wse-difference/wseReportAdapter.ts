import type {
  WorkspaceDraftSnapshot,
  WseDifferenceScene,
} from '../../core/types'
import { createCanvasReportFigure } from '../figures/canvasReportFigure'
import { wseDifferenceFigure } from './wseDifferenceFigure'
import { comparisonTimeLabel } from '../../core/hydraulics/resultTimesteps'

export function createWseReportFigure(
  canvas: HTMLCanvasElement,
  scene: WseDifferenceScene,
  workspaceDraft: WorkspaceDraftSnapshot,
) {
  const title = `WSE Difference - ${scene.existing.condition.label} vs ${scene.proposed.condition.label}`
  const time = comparisonTimeLabel(scene.existing, scene.proposed)
  return createCanvasReportFigure(canvas, {
    workspaceId: wseDifferenceFigure.id,
    workspaceLabel: wseDifferenceFigure.label,
    title: [title, time].filter(Boolean).join(' · '),
    caption: `${scene.proposed.condition.label} (${scene.proposed.run.name}) minus ${scene.existing.condition.label} (${scene.existing.run.name}). ${time || 'Final stored timesteps'}, in feet.`,
    workspaceDraft,
  })
}
