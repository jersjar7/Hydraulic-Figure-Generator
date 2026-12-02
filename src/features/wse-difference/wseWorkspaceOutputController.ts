import type { HydraulicEngine } from '../../core/hydraulicEngine'
import { createWseDifferenceRenderDocument } from '../../core/mapRenderer'
import type {
  AssessmentMapLayer,
  FigureSettings,
  IngestNotice,
  MapAnnotation,
  MapOverlay,
  WorkspaceDraftSnapshot,
  WseDifferenceScene,
} from '../../core/types'
import { createWseMapExportAction } from './wseMapExportAction'
import { createWseReportFigure } from './wseReportAdapter'
import { renderWseDifferenceExport } from './exportWseDifference'

type Options = {
  scene: WseDifferenceScene | null
  engine: HydraulicEngine
  settings: FigureSettings
  overlays: MapOverlay[]
  assessment: AssessmentMapLayer
  annotations: MapAnnotation[]
  captureDraft(): WorkspaceDraftSnapshot
  setBusy(busy: boolean): void
  appendNotices(notices: IngestNotice[]): void
  renderExport?: typeof renderWseDifferenceExport
}

export function createWseWorkspaceOutputController({
  scene,
  engine,
  settings,
  overlays,
  assessment,
  annotations,
  captureDraft,
  setBusy,
  appendNotices,
  renderExport = renderWseDifferenceExport,
}: Options) {
  const createDocument = () => scene ? createWseDifferenceRenderDocument({
    scene,
    commonBounds: engine.commonBounds(),
    settings,
    overlays,
    assessment,
    annotations,
  }) : null
  const downloadMap = createWseMapExportAction({ createDocument, setBusy, appendNotices })
  const createExportFigure = async (signal?: AbortSignal) => {
    const document = createDocument()
    if (!scene || !document || signal?.aborted) return null
    const draft = captureDraft()
    setBusy(true)
    try {
      const canvas = await renderExport({ document, signal })
      return signal?.aborted ? null : createWseReportFigure(canvas, scene, draft)
    } finally {
      setBusy(false)
    }
  }

  return { downloadMap, createExportFigure }
}
