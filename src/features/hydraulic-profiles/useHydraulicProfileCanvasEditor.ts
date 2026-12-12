import { useRef } from 'react'
import type { HydraulicLongitudinalScene, HydraulicProfileScene } from '../../core/types'
import { withChartLegendPlacement } from '../../core/chartStyle'
import type { LongitudinalStationLabelBounds } from '../chart-tools/longitudinalStationLabels'
import type { ChartElementBounds } from '../chart-tools/chartCanvas'
import { useChartMarkup } from '../chart-tools/useChartMarkup'
import { useLongitudinalStationLabelInteractions } from '../chart-tools/useLongitudinalStationLabelInteractions'
import { hydraulicProfileSectionAnnotationKey } from './hydraulicProfileAnnotationKey'
import { HYDRAULIC_PROFILE_FRAMES } from './hydraulicProfileRenderer'
import type { useHydraulicProfileDocument } from './useHydraulicProfileDocument'
import { useHydraulicProfileRendering } from './useHydraulicProfileRendering'

type Options = {
  document: ReturnType<typeof useHydraulicProfileDocument>
  scene: HydraulicProfileScene | null
  longitudinalScene: HydraulicLongitudinalScene | null
  active: boolean
  onShowCallouts(): void
  onShowLayout(): void
}

export function useHydraulicProfileCanvasEditor({ document, scene, longitudinalScene, active, onShowCallouts, onShowLayout }: Options) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const longitudinalLabelBoundsRef = useRef<LongitudinalStationLabelBounds[]>([])
  const elementBoundsRef = useRef<ChartElementBounds | null>(null)
  const { settings, chartMarkup, view } = document.snapshot
  const figureKey = view === 'longitudinal' ? 'longitudinal'
    : scene ? hydraulicProfileSectionAnnotationKey(scene.section) : undefined
  const stationLabelInteractions = useLongitudinalStationLabelInteractions({
    enabled: view === 'longitudinal' && Boolean(longitudinalScene),
    boundsRef: longitudinalLabelBoundsRef,
    positions: settings.longitudinalStationing.labelPositions,
    onChange: (labelPositions) => document.setSettings((current) => ({
      ...current,
      longitudinalStationing: { ...current.longitudinalStationing, labelPositions },
    })),
  })
  const markup = useChartMarkup({
    enabled: view === 'longitudinal' ? Boolean(longitudinalScene) : Boolean(scene),
    keyboardEnabled: active,
    frame: HYDRAULIC_PROFILE_FRAMES[settings.orientation],
    figureKey,
    markup: chartMarkup,
    setMarkup: document.setChartMarkup,
    onOpenProperties: onShowCallouts,
    legend: {
      bounds: () => elementBoundsRef.current?.legend,
      onSelect: onShowLayout,
      onChange: (placement) => document.setSettings((current) => ({
        ...current, legendPlacements: withChartLegendPlacement(current.legendPlacements, figureKey, placement),
      })),
    },
    fallback: {
      ...stationLabelInteractions,
      onPointerDown: (event) => {
        const canvas = event.currentTarget
        const frame = canvas.getBoundingClientRect()
        const x = (event.clientX - frame.left) * canvas.width / frame.width
        const y = (event.clientY - frame.top) * canvas.height / frame.height
        const bounds = elementBoundsRef.current
        const title = bounds?.title
        if (title && title.width > 0 && x >= title.left && x <= title.left + title.width
          && y >= title.top && y <= title.top + title.height) {
          onShowLayout()
        } else stationLabelInteractions.onPointerDown(event)
      },
    },
  })
  useHydraulicProfileRendering({
    canvasRef, elementBoundsRef, longitudinalLabelBoundsRef, view, scene, longitudinalScene,
    settings: markup.legendPreview
      ? { ...settings, legendPlacements: withChartLegendPlacement(settings.legendPlacements, figureKey, markup.legendPreview) }
      : settings,
    ...markup.renderDocument,
  })
  return { canvasRef, markup }
}
