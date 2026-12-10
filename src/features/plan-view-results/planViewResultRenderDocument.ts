import type { HydraulicEngine } from '../../core/hydraulicEngine'
import type {
  CenterlineStationLayer,
  MapAnnotation,
  MapElementKey,
  MapOverlay,
  PlanViewResultScene,
  PlanViewResultSettings,
} from '../../core/types'
import type { PlanViewResultRenderDocument } from '../../core/map/planViewResultRenderer'

type RenderMode = 'editor' | 'published'

type Options = {
  engine: HydraulicEngine
  scene: PlanViewResultScene
  settings: PlanViewResultSettings
  overlays: MapOverlay[]
  centerlineStationing?: CenterlineStationLayer[]
  annotations?: MapAnnotation[]
  selectedAnnotationId?: string | null
  selectedElementKey?: MapElementKey | null
  mode?: RenderMode
}

export function createPlanViewResultRenderDocument({
  engine,
  scene,
  settings,
  overlays,
  centerlineStationing,
  annotations = [],
  selectedAnnotationId = null,
  selectedElementKey = null,
  mode = 'editor',
}: Options): PlanViewResultRenderDocument {
  return {
    scene,
    view: {
      bounds: settings.siteBounds ?? engine.commonBounds(),
      settings,
    },
    layers: {
      overlays,
      centerlineStationing: (centerlineStationing ?? []).map((layer) => ({
        ...layer,
        selectedLabelId:
          mode === 'published'
            ? null
            : layer.selectedLabelId,
      })),
      annotations,
    },
    selection: {
      selectedAnnotationId: mode === 'published' ? null : selectedAnnotationId,
      selectedElementKey: mode === 'published' ? null : selectedElementKey,
    },
  }
}
