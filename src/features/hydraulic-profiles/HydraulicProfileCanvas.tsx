import {
  useRef, useState,
  type PointerEventHandler,
  type RefObject,
} from 'react'
import type {
  HydraulicLongitudinalScene,
  HydraulicProfileScene,
  HydraulicProfileView,
} from '../../core/types'
import {
  fittedCanvasStyle,
  useFittedCanvasAspect,
} from '../figures/useFittedCanvasAspect'
import { HYDRAULIC_PROFILE_FRAMES } from './hydraulicProfileRenderer'
import { HydraulicProfileStationNavigator } from './HydraulicProfileStationNavigator'
import type { HydraulicProfileFigureSettings } from './hydraulicProfileSettings'
import type { ChartMarkup } from '../../core/chartMarkup'

type Props = {
  scene: HydraulicProfileScene | null
  longitudinalScene: HydraulicLongitudinalScene | null
  view: HydraulicProfileView
  scenes: HydraulicProfileScene[]
  selectedSectionId: string
  orientation: 'landscape' | 'portrait'
  settings: HydraulicProfileFigureSettings
  chartMarkup?: ChartMarkup
  previewZoom: number
  canvasRef: RefObject<HTMLCanvasElement | null>
  onStationSelect(sectionId: string): void
  onPointerDown?: PointerEventHandler<HTMLCanvasElement>
  onPointerMove?: PointerEventHandler<HTMLCanvasElement>
  onPointerUp?: PointerEventHandler<HTMLCanvasElement>
  onPointerCancel?: PointerEventHandler<HTMLCanvasElement>
  onPointerLeave?: PointerEventHandler<HTMLCanvasElement>
  'data-annotation-tool'?: string
  'data-annotation-dragging'?: boolean
}

export function HydraulicProfileCanvas({
  scene,
  longitudinalScene,
  view,
  scenes,
  selectedSectionId,
  orientation,
  settings,
  chartMarkup,
  previewZoom,
  canvasRef,
  onStationSelect,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onPointerLeave,
  ...annotationState
}: Props) {
  const frameRef = useRef<HTMLDivElement>(null)
  const [thumbnailsCollapsed, setThumbnailsCollapsed] = useState(false)
  const hasThumbnails = view === 'cross-sections' && scenes.length > 1
  const frame = HYDRAULIC_PROFILE_FRAMES[orientation]
  const displaySize = useFittedCanvasAspect(
    frameRef,
    frame.width / frame.height,
  )
  const zoomed = previewZoom > 1 && Boolean(scene || longitudinalScene)
  return (
    <>
      {hasThumbnails && <HydraulicProfileStationNavigator scenes={scenes} settings={settings} chartMarkup={chartMarkup}
        selectedSectionId={selectedSectionId} onSelect={onStationSelect}
        collapsed={thumbnailsCollapsed} onCollapseChange={setThumbnailsCollapsed} />}
      <div className={`map-canvas-frame${hasThumbnails ? thumbnailsCollapsed ? ' profile-canvas-with-stations is-collapsed' : ' profile-canvas-with-stations' : ''}${zoomed ? ' is-preview-zoomed' : ''}`} ref={frameRef}
        tabIndex={zoomed ? 0 : undefined} role={zoomed ? 'region' : undefined} aria-label={zoomed ? 'Chart preview' : undefined}>
        <canvas
          ref={canvasRef}
          className={view === 'cross-sections' ? (scene ? 'map-canvas is-visible' : 'map-canvas') : (longitudinalScene ? 'map-canvas is-visible' : 'map-canvas')}
          aria-label="Generated SMS hydraulic profile"
          tabIndex={scene || longitudinalScene ? 0 : undefined}
          style={fittedCanvasStyle(displaySize, previewZoom)}
          data-station-label-editable={view === 'longitudinal' ? true : undefined}
          {...annotationState}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          onPointerLeave={onPointerLeave}
        />
      </div>
    </>
  )
}
