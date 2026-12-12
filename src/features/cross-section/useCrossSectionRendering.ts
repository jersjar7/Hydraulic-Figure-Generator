import { useEffect, useState, type RefObject } from 'react'
import type { HydraulicEngine } from '../../core/hydraulicEngine'
import type { ChartMarkupLayer } from '../../core/chartMarkup'
import type { ChartLegendPlacement } from '../../core/contracts/chartStyle'
import { withChartLegendPlacement } from '../../core/chartStyle'
import type { ChartPlotFrame } from '../chart-tools/chartCanvas'
import { createWseDifferenceRenderDocument } from '../../core/mapRenderer'
import type {
  AssessmentMapLayer,
  CrossSectionLine,
  FigureSettings,
  HydraulicCrossSectionScene,
  MapOverlay,
  WseDifferenceScene,
} from '../../core/types'
import { wseDifferenceFigure } from '../wse-difference/wseDifferenceFigure'
import {
  renderCrossSectionDocument,
} from './crossSectionRenderer'
import type { CrossSectionFigureSettings } from './crossSectionSettings'
import { drawCrossSectionSelectionOverlay } from './crossSectionSelectionOverlay'

type Options = ChartMarkupLayer & {
  canvasRef: RefObject<HTMLCanvasElement | null>
  legendBounds: RefObject<ChartPlotFrame | undefined>
  legendPreview?: ChartLegendPlacement
  view: 'map' | 'chart'
  chartScene: HydraulicCrossSectionScene | null
  mapScene: WseDifferenceScene | null
  engine: HydraulicEngine
  mapSettings: FigureSettings
  settings: CrossSectionFigureSettings
  overlays: MapOverlay[]
  assessment: AssessmentMapLayer
  selectedLine: CrossSectionLine | null
}

export function useCrossSectionRendering({
  canvasRef,
  legendBounds,
  legendPreview,
  view,
  chartScene,
  mapScene,
  engine,
  mapSettings,
  settings,
  overlays,
  assessment,
  selectedLine,
  annotations,
  selectedAnnotationId,
}: Options) {
  const [painted, setPainted] = useState<{ scene: WseDifferenceScene; settings: FigureSettings } | null>(null)
  const [mapRenderError, setMapRenderError] = useState('')
  useEffect(() => {
    const canvas = canvasRef.current
    legendBounds.current = undefined
    setMapRenderError('')
    if (view !== 'map' || !mapScene) setPainted(null)
    if (!canvas) return
    if (view === 'chart' && chartScene) {
      const previewSettings = legendPreview ? {
        ...settings, legendPlacements: withChartLegendPlacement(settings.legendPlacements, chartScene.line.id, legendPreview),
      } : settings
      renderCrossSectionDocument(canvas, { scene: chartScene, settings: previewSettings, annotations, selectedAnnotationId },
        (bounds) => { legendBounds.current = bounds })
      return
    }
    if (view !== 'map' || !mapScene) return
    const controller = new AbortController()
    const renderCanvas = document.createElement('canvas')
    const bounds = engine.commonBounds()
    void wseDifferenceFigure
      .render({
        canvas: renderCanvas,
        document: createWseDifferenceRenderDocument({
          scene: mapScene,
          commonBounds: bounds,
          settings: mapSettings,
          overlays,
          assessment,
        }),
        signal: controller.signal,
      })
      .then(() => {
        if (controller.signal.aborted) return
        if (canvasRef.current !== canvas) return
        const context = canvas.getContext('2d')
        const overlayContext = renderCanvas.getContext('2d')
        if (!context || !overlayContext) {
          throw new Error('Selection overlay canvas is unavailable.')
        }
        drawCrossSectionSelectionOverlay(
          overlayContext,
          selectedLine,
          bounds,
          mapSettings,
          settings,
        )
        canvas.width = renderCanvas.width
        canvas.height = renderCanvas.height
        context.drawImage(renderCanvas, 0, 0)
        setPainted({ scene: mapScene, settings: mapSettings })
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setPainted(null)
          setMapRenderError(error instanceof Error ? error.message : String(error))
        }
      })
    return () => controller.abort()
  }, [
    annotations,
    assessment,
    canvasRef,
    chartScene,
    engine,
    legendBounds,
    legendPreview,
    mapScene,
    mapSettings,
    overlays,
    selectedLine,
    selectedAnnotationId,
    settings,
    view,
  ])
  const mapVisible = Boolean(mapScene && painted?.scene === mapScene)
  return { mapVisible, mapPainted: mapVisible && painted?.settings === mapSettings, mapRenderError }
}
