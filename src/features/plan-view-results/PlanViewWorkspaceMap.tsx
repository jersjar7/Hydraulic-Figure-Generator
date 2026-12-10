import type { ReactNode, RefObject } from 'react'
import type { PointerEventHandler } from 'react'
import type {
  AnnotationTool,
  MapElementKey,
  PlanViewResultScene,
} from '../../core/types'
import type { FigureProductionMode } from '../figure-sets/FigureProductionModeSwitcher'
import type { CanvasDisplaySize } from '../figures/useFittedCanvasAspect'
import { PlanViewFigureDocumentPreview } from './PlanViewFigureDocumentPreview'
import { PlanViewResultCanvas } from './PlanViewResultCanvas'
import type { usePlanViewFigureDocument } from './usePlanViewFigureDocument'

type Props = {
  mode: FigureProductionMode
  scene: PlanViewResultScene | null
  placeholder: ReactNode
  missingGeometry: boolean
  waitingForDatasets: boolean
  canvasRef: RefObject<HTMLCanvasElement | null>
  canvasFrameRef: RefObject<HTMLDivElement | null>
  displaySize: CanvasDisplaySize
  figureDocument: ReturnType<typeof usePlanViewFigureDocument>
  thumbnails?: ReactNode
  stationLabelDragging: boolean
  elementDragging: boolean
  hoveredElement: MapElementKey | null
  annotationTool: AnnotationTool
  onPointerDown: PointerEventHandler<HTMLCanvasElement>
  onPointerMove: PointerEventHandler<HTMLCanvasElement>
  onPointerUp: PointerEventHandler<HTMLCanvasElement>
  onPointerCancel: PointerEventHandler<HTMLCanvasElement>
  onPointerLeave: PointerEventHandler<HTMLCanvasElement>
}

export function PlanViewWorkspaceMap({
  mode,
  scene,
  placeholder,
  missingGeometry,
  waitingForDatasets,
  canvasRef,
  canvasFrameRef,
  displaySize,
  figureDocument,
  thumbnails,
  stationLabelDragging,
  elementDragging,
  hoveredElement,
  annotationTool,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onPointerLeave,
}: Props) {
  if (mode === 'document') {
    return (
      <PlanViewFigureDocumentPreview
        title={figureDocument.settings.title}
        orientation={figureDocument.settings.orientation}
        pages={figureDocument.pages}
        selectedPageId={figureDocument.selectedPageId}
        onSelect={figureDocument.setSelectedPageId}
      />
    )
  }
  return (
    <>
    <PlanViewResultCanvas
      scene={scene}
      placeholder={placeholder ?? (
        <p className="plan-view-preview-hint">
          {missingGeometry
            ? 'Add the matching geometry H5 under SMS scenarios to preview the results.'
            : waitingForDatasets
              ? 'Add the matching datasets H5 under SMS scenarios to restore the saved map.'
              : 'The map appears here when the selected SMS inputs are ready.'}
        </p>
      )}
      canvasRef={canvasRef}
      canvasFrameRef={canvasFrameRef}
      displaySize={displaySize}
      stationLabelDragging={stationLabelDragging}
      elementDragging={elementDragging}
      hoveredElement={hoveredElement}
      annotationTool={annotationTool}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onPointerLeave={onPointerLeave}
    />
    {thumbnails}
    </>
  )
}
