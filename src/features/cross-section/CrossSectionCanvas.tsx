import { LineChart, Map } from 'lucide-react'
import {
  useRef,
  type PointerEventHandler,
  type RefObject,
} from 'react'
import { FRAMES } from '../../core/mapRenderer'
import type {
  HydraulicCrossSectionScene,
  WseDifferenceScene,
} from '../../core/types'
import {
  fittedCanvasStyle,
  useFittedCanvasAspect,
} from '../figures/useFittedCanvasAspect'
import { CROSS_SECTION_FRAMES } from './crossSectionRenderer'

type Props = {
  view: 'map' | 'chart'
  mapScene: WseDifferenceScene | null
  chartScene: HydraulicCrossSectionScene | null
  drawing: boolean
  draggingEndpoint: boolean
  orientation: 'landscape' | 'portrait'
  previewZoom: number
  canvasRef: RefObject<HTMLCanvasElement | null>
  mapError: string
  onPointerDown?: PointerEventHandler<HTMLCanvasElement>
  onPointerMove?: PointerEventHandler<HTMLCanvasElement>
  onPointerUp: PointerEventHandler<HTMLCanvasElement>
  onPointerCancel: PointerEventHandler<HTMLCanvasElement>
  'data-annotation-tool'?: string
  'data-annotation-dragging'?: boolean
}

export function CrossSectionCanvas({
  view,
  mapScene,
  chartScene,
  drawing,
  draggingEndpoint,
  orientation,
  previewZoom,
  canvasRef,
  mapError,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  ...annotationState
}: Props) {
  const canvasFrameRef = useRef<HTMLDivElement>(null)
  const visible = view === 'map' ? Boolean(mapScene) : Boolean(chartScene)
  const frame = view === 'map' ? FRAMES[orientation] : CROSS_SECTION_FRAMES[orientation]
  const displaySize = useFittedCanvasAspect(canvasFrameRef, frame.width / frame.height)
  const zoom = view === 'map' ? 1 : previewZoom
  const zoomed = zoom > 1 && visible
  return (
    <>
      {!visible ? (
        <div className="map-empty">
          <div className="empty-symbol">
            {view === 'map' ? <Map size={28} /> : <LineChart size={28} />}
          </div>
          <h2>
            {view === 'map' ? mapError ? 'Could not build the selection map' : 'Preparing the selection map' : 'Preparing the comparison chart'}
          </h2>
          {view === 'map' && mapError && <p role="alert">{mapError} Return to Review to check the runs.</p>}
        </div>
      ) : null}
      <div className={`map-canvas-frame${zoomed ? ' is-preview-zoomed' : ''}`} ref={canvasFrameRef}
        tabIndex={zoomed ? 0 : undefined} role={zoomed ? 'region' : undefined} aria-label={zoomed ? 'Chart preview' : undefined}>
        <canvas
          ref={canvasRef}
          className={visible ? 'map-canvas is-visible' : 'map-canvas'}
          aria-label={
            view === 'map'
              ? 'Cross-section selection map'
              : 'Generated hydraulic cross-section comparison'
          }
          tabIndex={visible && view === 'chart' ? 0 : undefined}
          data-cross-section-drawing={drawing ? 'true' : undefined}
          data-cross-section-endpoint-dragging={draggingEndpoint ? 'true' : undefined}
          {...annotationState}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          style={fittedCanvasStyle(displaySize, zoom)}
        />
      </div>
    </>
  )
}
