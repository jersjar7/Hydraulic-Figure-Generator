import type {
  WorkspaceDraftSnapshot,
  WseDifferenceScene,
} from '../../core/types'
import { createCanvasReportFigure } from '../figures/canvasReportFigure'
import { wseDifferenceFigure } from './wseDifferenceFigure'

export function createWseReportFigure(
  canvas: HTMLCanvasElement,
  scene: WseDifferenceScene,
  workspaceDraft: WorkspaceDraftSnapshot,
) {
  const title = `WSE Difference - ${scene.existing.condition.label} vs ${scene.proposed.condition.label}`
  return createCanvasReportFigure(canvas, {
    workspaceId: wseDifferenceFigure.id,
    workspaceLabel: wseDifferenceFigure.label,
    title,
    caption: `${scene.proposed.condition.label} (${scene.proposed.run.name}) minus ${scene.existing.condition.label} (${scene.existing.run.name}). Final stored timesteps, in feet.`,
    workspaceDraft,
  })
}
