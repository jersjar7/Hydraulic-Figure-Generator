import { useEffect, type RefObject } from 'react'
import type { ChartMarkupLayer } from '../../core/chartMarkup'
import type {
  HydraulicLongitudinalScene,
  HydraulicProfileScene,
  HydraulicProfileView,
} from '../../core/types'
import { renderHydraulicProfileDocument } from './hydraulicProfileRenderer'
import { renderHydraulicLongitudinalDocument } from './hydraulicLongitudinalRenderer'
import type { ChartElementBounds } from '../chart-tools/chartCanvas'
import type { HydraulicProfileFigureSettings } from './hydraulicProfileSettings'
import type { LongitudinalStationLabelBounds } from '../chart-tools/longitudinalStationLabels'

type Options = ChartMarkupLayer & {
  canvasRef: RefObject<HTMLCanvasElement | null>
  longitudinalLabelBoundsRef: RefObject<LongitudinalStationLabelBounds[]>
  elementBoundsRef: RefObject<ChartElementBounds | null>
  view: HydraulicProfileView
  scene: HydraulicProfileScene | null
  longitudinalScene: HydraulicLongitudinalScene | null
  settings: HydraulicProfileFigureSettings
}

export function useHydraulicProfileRendering({
  canvasRef,
  longitudinalLabelBoundsRef,
  elementBoundsRef,
  view,
  scene,
  longitudinalScene,
  settings,
  annotations,
  selectedAnnotationId,
}: Options) {
  useEffect(() => {
    elementBoundsRef.current = null
    if (!canvasRef.current) return
    const saveElements = (bounds: ChartElementBounds) => { elementBoundsRef.current = bounds }
    if (view === 'longitudinal' && longitudinalScene) {
      longitudinalLabelBoundsRef.current = renderHydraulicLongitudinalDocument(canvasRef.current, {
        scene: longitudinalScene,
        settings,
        annotations,
        selectedAnnotationId,
      }, saveElements)
    } else if (view === 'cross-sections' && scene) {
      longitudinalLabelBoundsRef.current = []
      renderHydraulicProfileDocument(canvasRef.current, { scene, settings, annotations, selectedAnnotationId }, saveElements)
    }
  }, [annotations, canvasRef, elementBoundsRef, longitudinalLabelBoundsRef, longitudinalScene, scene, selectedAnnotationId, settings, view])
}
