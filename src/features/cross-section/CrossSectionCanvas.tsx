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
  canvasRef: RefObject<HTMLCanvasElement | null>
  mapError: string
  onPointerDown: PointerEventHandler<HTMLCanvasElement>
  onPointerMove: PointerEventHandler<HTMLCanvasElement>
  onPointerUp: PointerEventHandler<HTMLCanvasElement>
  onPointerCancel: PointerEventHandler<HTMLCanvasElement>
}

export function CrossSectionCanvas({
  view,
  mapScene,
  chartScene,
  drawing,
  draggingEndpoint,
  orientation,
  canvasRef,
  mapError,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
}: Props) {
  const canvasFrameRef = useRef<HTMLDivElement>(null)
  const visible = view === 'map' ? Boolean(mapScene) : Boolean(chartScene)
  const aspect =
    view === 'map'
      ? FRAMES.landscape.width / FRAMES.landscape.height
      : CROSS_SECTION_FRAMES[orientation].width /
        CROSS_SECTION_FRAMES[orientation].height
  const displaySize = useFittedCanvasAspect(
    canvasFrameRef,
    aspect,
  )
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
      <div className="map-canvas-frame" ref={canvasFrameRef}>
        <canvas
          ref={canvasRef}
          className={visible ? 'map-canvas is-visible' : 'map-canvas'}
          aria-label={
            view === 'map'
              ? 'Cross-section selection map'
              : 'Generated hydraulic cross-section comparison'
          }
          data-cross-section-drawing={drawing ? 'true' : undefined}
          data-cross-section-endpoint-dragging={draggingEndpoint ? 'true' : undefined}
          onPointerDown={view === 'map' ? onPointerDown : undefined}
          onPointerMove={view === 'map' ? onPointerMove : undefined}
          onPointerUp={view === 'map' ? onPointerUp : undefined}
          onPointerCancel={view === 'map' ? onPointerCancel : undefined}
          style={fittedCanvasStyle(displaySize)}
        />
      </div>
    </>
  )
}
