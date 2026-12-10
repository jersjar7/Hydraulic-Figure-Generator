import type { HydraulicEngine } from '../../core/hydraulicEngine'
import type {
  IngestNotice,
  CenterlineStationLayer,
  MapAnnotation,
  MapOverlay,
  PlanViewResultScene,
  PlanViewResultSettings,
} from '../../core/types'
import { planViewResultFigure } from './planViewResultFigure'
import { createPlanViewResultRenderDocument } from './planViewResultRenderDocument'

type Options = {
  scene: PlanViewResultScene
  engine: HydraulicEngine
  settings: PlanViewResultSettings
  overlays: MapOverlay[]
  centerlineStationing?: CenterlineStationLayer[]
  annotations?: MapAnnotation[]
  appendNotices(notices: IngestNotice[]): void
}

export async function renderPlanViewResultExport(options: Omit<Options, 'appendNotices'>, signal?: AbortSignal) {
  const canvas = document.createElement('canvas')
  await planViewResultFigure.render({
    canvas,
    document: createPlanViewResultRenderDocument({ ...options, mode: 'published' }),
    signal,
  })
  return canvas
}

export async function exportPlanViewResult({ appendNotices, ...options }: Options) {
  try {
    const canvas = await renderPlanViewResultExport(options)
    const anchor = document.createElement('a')
    anchor.href = canvas.toDataURL('image/png')
    anchor.download = planViewResultFigure.exportFileName(options.scene)
    anchor.click()
  } catch (error) {
    appendNotices([{
      level: 'error',
      text: `Map export failed: ${error instanceof Error ? error.message : String(error)}`,
    }])
  }
}
