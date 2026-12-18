import type { HydraulicEngine } from '../../core/hydraulicEngine'
import { timestepLabel } from '../../core/hydraulics/resultTimesteps'
import type {
  CenterlineStationLayer,
  IngestNotice,
  MapAnnotation,
  MapOverlay,
  PlanViewResultScene,
  PlanViewResultSettings,
  WorkspaceDraftSnapshot,
} from '../../core/types'
import { createCanvasReportFigure } from '../figures/canvasReportFigure'
import { exportPlanViewResult, renderPlanViewResultExport } from './exportPlanViewResult'
import { planViewResultFigure } from './planViewResultFigure'

type Options = {
  scene: PlanViewResultScene | null
  engine: HydraulicEngine
  settings: PlanViewResultSettings
  overlays: MapOverlay[]
  centerlineStationing: CenterlineStationLayer[]
  annotations: MapAnnotation[]
  captureDraft(): WorkspaceDraftSnapshot
  appendNotices(notices: IngestNotice[]): void
  renderExport?: typeof renderPlanViewResultExport
}

export function createPlanViewWorkspaceOutputController({
  scene,
  engine,
  settings,
  overlays,
  centerlineStationing,
  annotations,
  captureDraft,
  appendNotices,
  renderExport = renderPlanViewResultExport,
}: Options) {
  const renderOptions = scene && { scene, engine, settings, overlays, centerlineStationing, annotations }
  const download = () => {
    if (renderOptions) void exportPlanViewResult({ ...renderOptions, appendNotices })
  }

  const createExportFigure = async (signal?: AbortSignal) => {
    if (!scene || !renderOptions || signal?.aborted) return null
    const condition = scene.condition.label
    const runName = scene.selection?.run.name
    const time = scene.selection?.timestep ? timestepLabel(scene.selection.timestep) : ''
    const title = [runName?.startsWith(`${condition} `) ? undefined : condition, runName, scene.result.label, time]
      .filter(Boolean).join(' · ')
    const run = scene.selection ? ` for ${scene.selection.run.name}` : ''
    const workspaceDraft = captureDraft()
    const canvas = await renderExport(renderOptions, signal)
    if (signal?.aborted) return null
    return createCanvasReportFigure(canvas, {
      workspaceId: planViewResultFigure.id,
      workspaceLabel: planViewResultFigure.label,
      title,
      caption: `${scene.result.label}${run}, ${scene.condition.label}${time ? ` at ${time}` : ''}.`,
      workspaceDraft,
    })
  }

  return { download, createExportFigure }
}
