import { useCallback, useLayoutEffect, useMemo, useState, type Dispatch, type PointerEventHandler, type SetStateAction } from 'react'
import { chartAnnotations, chartPagePoint, chartPageView, type ChartMarkup } from '../../core/chartMarkup'
import { createDefaultAnnotationSettings } from '../../core/defaults'
import { hitTestAnnotationInView } from '../../core/map/annotationLayer'
import type { MapFrame } from '../../core/map/view'
import type { AnnotationTool, MapAnnotation, MapCoordinate } from '../../core/types'
import type { AnnotationPositioning } from '../annotations/annotationPositioning'
import type { AnnotationEditorView, AnnotationPanelView, AnnotationPlacedView } from '../annotations/annotationEditorTypes'
import { AnnotationCanvasToolbar } from '../annotations/components/AnnotationCanvasToolbar'
import { AnnotationSettingsPanel } from '../annotations/components/AnnotationSettingsPanel'
import { createManualAnnotationMapTool } from '../annotations/manualAnnotationMapTool'
import { useManualAnnotationController } from '../annotations/useManualAnnotationController'
import { useCanvasInteractionRuntime } from '../map-interactions/useCanvasInteractionRuntime'

type CanvasHandler = PointerEventHandler<HTMLCanvasElement>
type PointerHandlers = Partial<Record<'onPointerDown' | 'onPointerMove' | 'onPointerUp' | 'onPointerCancel' | 'onPointerLeave', CanvasHandler>>

type Options = {
  enabled: boolean
  keyboardEnabled: boolean
  frame: MapFrame
  figureKey: string | undefined
  markup?: ChartMarkup
  setMarkup: Dispatch<SetStateAction<ChartMarkup | undefined>>
  onOpenProperties(): void
  fallback?: PointerHandlers
}

export function useChartMarkup({
  enabled, keyboardEnabled, frame, figureKey, markup, setMarkup, onOpenProperties, fallback,
}: Options) {
  const annotations = chartAnnotations(markup, figureKey)
  const setAnnotations = useCallback((update: SetStateAction<MapAnnotation[]>) => {
    if (!figureKey) return
    setMarkup((current) => {
      const previous = chartAnnotations(current, figureKey)
      const next = typeof update === 'function' ? update(previous) : update
      if (Object.is(next, previous)) return current
      const updated = { ...current }
      if (next.length) updated[figureKey] = next
      else delete updated[figureKey]
      return Object.keys(updated).length ? updated : undefined
    })
  }, [figureKey, setMarkup])
  const annotationPositioning = useMemo<AnnotationPositioning>(() => {
    const view = chartPageView(frame)
    return {
      frame,
      frameBounds: { left: 0, top: 0, right: frame.width, bottom: frame.height },
      adapter: {
        space: 'frame',
        toFrame: ({ x, y }) => ({ x: x * frame.width, y: y * frame.height }),
        fromFrame: (point) => chartPagePoint(point, frame),
      },
      hitTest: (items, point) => hitTestAnnotationInView(items, view, point),
    }
  }, [frame])
  const [annotationDefaults, setAnnotationDefaults] = useState(createDefaultAnnotationSettings)
  const [panelView, setPanelView] = useState<AnnotationPanelView>('create')
  const [placedView, setPlacedView] = useState<AnnotationPlacedView>('list')
  const [editorView, setEditorView] = useState<AnnotationEditorView>('content')
  const [tool, setTool] = useState<AnnotationTool>('select')
  const [annotationStart, setAnnotationStart] = useState<MapCoordinate | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [preview, setPreview] = useState<MapAnnotation[] | null>(null)
  const [isDragging, setDragging] = useState(false)
  const controller = useManualAnnotationController({
    annotationPositioning, annotations, sceneReady: enabled, annotationDefaults, panelView, placedView,
    editorView, tool, drawing: Boolean(annotationStart), selectedId, setAnnotations, setAnnotationDefaults,
    setPanelView, setPlacedView, setEditorView, setTool, setAnnotationStart, setSelectedId,
    keyboardEnabled: enabled && keyboardEnabled,
    canvasKeyboardOnly: true,
  })
  const runtime = useCanvasInteractionRuntime({
    enabled,
    pointerInput: (event) => {
      const { currentTarget: canvas } = event
      const rect = canvas.getBoundingClientRect()
      const screenPoint = {
        x: Math.max(0, Math.min(frame.width, (event.clientX - rect.left) * frame.width / rect.width)),
        y: Math.max(0, Math.min(frame.height, (event.clientY - rect.top) * frame.height / rect.height)),
      }
      return { screenPoint, mapPoint: chartPagePoint(screenPoint, frame) }
    },
    tools: () => [createManualAnnotationMapTool({
      annotationPositioning, tool, annotations, annotationStart, defaults: annotationDefaults,
      setAnnotations: (update) => setPreview((current) => typeof update === 'function' ? update(current ?? annotations) : update),
      setSelectedId, setAnnotationStart,
      setDragging: (active) => { setDragging(active); if (!active) setPreview(null) },
      showPlacedAnnotation: (annotation) => {
        controller.selectPlacedAnnotation(annotation)
        onOpenProperties()
      },
      createAnnotation: controller.createAnnotation,
      commitAnnotationChange: controller.commitAnnotationChange,
    })],
  })
  const { clearHistory } = controller
  const { resetInteractions } = runtime
  useLayoutEffect(() => {
    clearHistory()
    setSelectedId(null)
    setPlacedView('list')
  }, [clearHistory, figureKey])
  useLayoutEffect(() => {
    resetInteractions()
    setTool('select')
    setAnnotationStart(null)
  }, [enabled, figureKey, frame, resetInteractions])

  return {
    annotations,
    addAnnotations: controller.addAnnotations,
    clearSelection: () => setSelectedId(null),
    renderDocument: { annotations: preview ?? annotations, selectedAnnotationId: selectedId },
    toolbar: enabled ? <AnnotationCanvasToolbar {...controller} onOpenProperties={onOpenProperties} /> : null,
    panel: <AnnotationSettingsPanel {...controller} />,
    canvas: {
      'data-annotation-tool': enabled ? tool : undefined,
      'data-annotation-dragging': isDragging ? true : undefined,
      onPointerDown: ((event) => {
        if (!runtime.handlePointerDown(event)) fallback?.onPointerDown?.(event)
      }) as CanvasHandler,
      onPointerMove: ((event) => {
        runtime.handlePointerMove(event)
        if (tool === 'select' && !isDragging) fallback?.onPointerMove?.(event)
      }) as CanvasHandler,
      onPointerUp: ((event) => { runtime.handlePointerUp(event); fallback?.onPointerUp?.(event) }) as CanvasHandler,
      onPointerCancel: ((event) => { runtime.handlePointerCancel(event); fallback?.onPointerCancel?.(event) }) as CanvasHandler,
      onPointerLeave: fallback?.onPointerLeave,
    },
  }
}
