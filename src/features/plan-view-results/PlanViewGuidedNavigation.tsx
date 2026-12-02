import { Download } from 'lucide-react'
import type { FigureProductionMode } from '../figure-sets/FigureProductionModeSwitcher'
import type { usePlanViewWorkspaceUi } from './usePlanViewWorkspaceUi'

type Props = {
  ui: Pick<ReturnType<typeof usePlanViewWorkspaceUi>,
    'openInputs' | 'openReview' | 'openFigure' | 'openExport'>
  active: ReturnType<typeof usePlanViewWorkspaceUi>['guideStep']
  canReview: boolean
  reviewed: boolean
  mode: FigureProductionMode
  editingBatch: boolean
  onModeChange(mode: FigureProductionMode): void
  onDownload?: () => void
  busy: boolean
}

export function PlanViewGuidedNavigation({
  ui, active, canReview, reviewed, mode, editingBatch, onModeChange, onDownload, busy,
}: Props) {
  if (mode !== 'figure') {
    return (
      <div className="plan-view-workflow">
        <button className="button secondary compact" type="button" onClick={() => onModeChange('figure')}>Back to current map</button>
        {mode === 'document' && (
          <button className="button secondary compact" type="button" onClick={() => onModeChange('set')}>Back to batch review</button>
        )}
      </div>
    )
  }
  return (
    <div className="plan-view-workflow">
    <nav className="plan-view-guide-nav" aria-label="Figure setup steps">
      <button type="button" aria-current={active === 'inputs' ? 'step' : undefined} onClick={ui.openInputs}>
        <span aria-hidden="true">1</span> Inputs
      </button>
      <button type="button" aria-current={active === 'review' ? 'step' : undefined} disabled={!canReview} onClick={ui.openReview}>
        <span aria-hidden="true">2</span> Review
      </button>
      <button type="button" aria-current={active === 'figure' ? 'step' : undefined} disabled={!reviewed} onClick={ui.openFigure}>
        <span aria-hidden="true">3</span> Figure
      </button>
      <button type="button" aria-current={active === 'export' ? 'step' : undefined} disabled={!reviewed} onClick={ui.openExport}>
        <span aria-hidden="true">4</span> Export
      </button>
    </nav>
      {onDownload && (
        <button className="button secondary compact" type="button" onClick={onDownload} disabled={busy}>
          <Download size={15} aria-hidden="true" /> Current figure PNG
        </button>
      )}
      {editingBatch && (
        <button className="button secondary compact" type="button" onClick={() => onModeChange('set')}>Back to batch review</button>
      )}
    </div>
  )
}
