import { useCallback, useEffect, useState, type SetStateAction } from 'react'
import { createDefaultAnnotationSettings } from '../../core/defaults'
import type {
  AnnotationDefaults,
  AnnotationTool,
  Bounds,
  FigureSettings,
  MapAnnotation,
  MapCoordinate,
} from '../../core/types'
import type {
  AnnotationEditorView,
  AnnotationPanelView,
  AnnotationPlacedView,
} from '../annotations/annotationEditorTypes'
import { useManualAnnotationController } from '../annotations/useManualAnnotationController'

type Options = {
  bounds: Bounds
  settings: FigureSettings
  sceneReady: boolean
  keyboardEnabled: boolean
  batchItemId?: string
  batchAnnotations?: MapAnnotation[]
  onBatchAnnotationsChange(update: SetStateAction<MapAnnotation[]>): void
}

const NO_ANNOTATIONS: MapAnnotation[] = []

export function usePlanViewAnnotations({
  bounds,
  settings,
  sceneReady,
  keyboardEnabled,
  batchItemId,
  batchAnnotations,
  onBatchAnnotationsChange,
}: Options) {
  const [singleAnnotations, setSingleAnnotations] = useState<MapAnnotation[]>([])
  const annotations = batchItemId ? batchAnnotations ?? NO_ANNOTATIONS : singleAnnotations
  const setAnnotations = useCallback((update: SetStateAction<MapAnnotation[]>) => {
    if (batchItemId) onBatchAnnotationsChange(update)
    else setSingleAnnotations(update)
  }, [batchItemId, onBatchAnnotationsChange])
  const [annotationDefaults, setAnnotationDefaults] =
    useState<AnnotationDefaults>(createDefaultAnnotationSettings)
  const [panelView, setPanelView] = useState<AnnotationPanelView>('create')
  const [placedView, setPlacedView] = useState<AnnotationPlacedView>('list')
  const [editorView, setEditorView] = useState<AnnotationEditorView>('content')
  const [tool, setTool] = useState<AnnotationTool>('select')
  const [annotationStart, setAnnotationStart] =
    useState<MapCoordinate | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)

  const controller = useManualAnnotationController({
    bounds,
    settings,
    sceneReady,
    annotations,
    annotationDefaults,
    panelView,
    placedView,
    editorView,
    tool,
    drawing: Boolean(annotationStart),
    selectedId,
    setAnnotations,
    setAnnotationDefaults,
    setPanelView,
    setPlacedView,
    setEditorView,
    setTool,
    setAnnotationStart,
    setSelectedId,
    keyboardEnabled,
  })

  const load = (value: {
    annotations?: MapAnnotation[]
    annotationDefaults?: AnnotationDefaults
  }) => {
    controller.clearHistory()
    setSingleAnnotations(value.annotations ?? [])
    setAnnotationDefaults(
      value.annotationDefaults ?? createDefaultAnnotationSettings(),
    )
    setSelectedId(null)
    setAnnotationStart(null)
    setTool('select')
    setPanelView('create')
    setPlacedView('list')
    setDragging(false)
  }

  const reset = () => load({})
  const { clearHistory } = controller
  useEffect(() => {
    clearHistory()
    setSelectedId(null)
    setAnnotationStart(null)
    setTool('select')
    setDragging(false)
  }, [batchItemId, clearHistory])

  return {
    annotations,
    singleAnnotations,
    annotationDefaults,
    annotationStart,
    tool,
    selectedId,
    dragging,
    setAnnotations,
    setAnnotationStart,
    setSelectedId,
    setDragging,
    controller,
    load,
    reset,
  }
}
