import type { ReactNode } from 'react'
import type { IngestNotice } from '../../core/types'
import { DiagnosticsWidget } from '../DiagnosticsWidget'

type Props = {
  figureLabel: string
  comparisonDescription: string
  busy: boolean
  notices: IngestNotice[]
  toolbarContent?: ReactNode
  workflowContent?: ReactNode
  canvasTools?: ReactNode
  canvasCorner?: ReactNode
  onCanvasBackgroundClick?(): void
  children: ReactNode
}

export function FigureMapWorkspace({
  figureLabel,
  comparisonDescription,
  busy,
  notices,
  toolbarContent,
  workflowContent,
  canvasTools,
  canvasCorner,
  onCanvasBackgroundClick,
  children,
}: Props) {
  return (
    <section className={`map-workspace${workflowContent ? ' has-workflow' : ''}`}>
      <div className="map-toolbar">
        <div className="map-mode">
          <span className="mode-dot" />
          <strong>{figureLabel}</strong>
          <span>{comparisonDescription}</span>
        </div>
        {toolbarContent}
      </div>

      {workflowContent}
      <div
        className={`map-stage${canvasTools ? ' has-canvas-tools' : ''}`}
        onClick={onCanvasBackgroundClick && ((event) => {
          const target = event.target
          if (target === event.currentTarget ||
            (target instanceof HTMLElement && target.classList.contains('map-canvas-frame'))) {
            onCanvasBackgroundClick()
          }
        })}
      >
        {canvasCorner}
        {canvasTools}
        {children}
        {busy ? (
          <div className="map-busy" role="status">
            <span className="spinner" />
            Processing figure
          </div>
        ) : null}
        <DiagnosticsWidget notices={notices} />
      </div>
    </section>
  )
}
