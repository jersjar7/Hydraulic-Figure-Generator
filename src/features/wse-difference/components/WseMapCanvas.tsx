import { MapPin } from 'lucide-react'
import type {
  PointerEventHandler,
  RefObject,
} from 'react'
import type { WseDifferenceScene } from '../../../core/types'
import { fittedCanvasStyle } from '../../figures/useFittedCanvasAspect'

type WseMapCanvasProps = {
  scene: WseDifferenceScene | null
  buildError: string
  onReview(): void
  canvasRef: RefObject<HTMLCanvasElement | null>
  canvasFrameRef: RefObject<HTMLDivElement | null>
  displaySize: { width: number; height: number }
  annotationTool: string
  annotationDragging: boolean
  assessmentCalloutDragging: boolean
  stationLabelDragging: boolean
  hoveredElement: string | null
  elementDragging: boolean
  onPointerDown: PointerEventHandler<HTMLCanvasElement>
  onPointerMove: PointerEventHandler<HTMLCanvasElement>
  onPointerUp: PointerEventHandler<HTMLCanvasElement>
  onPointerCancel: PointerEventHandler<HTMLCanvasElement>
  onPointerLeave: () => void
}

export function WseMapCanvas({
  scene,
  buildError,
  onReview,
  canvasRef,
  canvasFrameRef,
  displaySize,
  annotationTool,
  annotationDragging,
  assessmentCalloutDragging,
  stationLabelDragging,
  hoveredElement,
  elementDragging,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onPointerLeave,
}: WseMapCanvasProps) {
  return (
    <>
      {!scene ? (
        <div className="map-empty">
          <div className="empty-symbol">
            <MapPin size={28} />
          </div>
          <h2>{buildError ? 'Could not build the comparison' : 'Preparing the WSE Difference map'}</h2>
          {buildError && <>
            <p role="alert">{buildError}</p>
            <button className="button primary" type="button" onClick={onReview}>Review comparison</button>
          </>}
        </div>
      ) : null}
      <div className="map-canvas-frame" ref={canvasFrameRef}>
        <canvas
          ref={canvasRef}
          className={scene ? 'map-canvas is-visible' : 'map-canvas'}
          aria-label="Generated WSE difference figure"
          tabIndex={scene ? 0 : undefined}
          data-annotation-tool={annotationTool}
          data-annotation-dragging={
            annotationDragging ? 'true' : undefined
          }
          data-assessment-callout-dragging={
            assessmentCalloutDragging ? 'true' : undefined
          }
          data-station-label-dragging={
            stationLabelDragging ? 'true' : undefined
          }
          data-element-hover={hoveredElement ?? undefined}
          data-element-dragging={elementDragging ? 'true' : undefined}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          onPointerLeave={onPointerLeave}
          style={fittedCanvasStyle(displaySize)}
        />
      </div>
    </>
  )
}
