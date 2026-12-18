import { LineChart, MousePointer2, Spline } from 'lucide-react'
import type { ReactNode } from 'react'
import { ComparisonGuideNavigation } from '../project-workspace/components/HydraulicComparisonSetup'
import type { CrossSectionLine } from '../../core/types'

export type CrossSectionGuideStep = 'inputs' | 'review' | 'section' | 'figure' | 'export'

type Props = {
  step: CrossSectionGuideStep
  canReview: boolean
  sourcesReviewed: boolean
  canOpenChart: boolean
  mapReady: boolean
  busy: boolean
  drawing: boolean
  drawingStartSet: boolean
  selectedLine: CrossSectionLine | null
  issue: string
  onStep(step: CrossSectionGuideStep): void
  onDraw(): void
  onAssessment(): void
  onDownload?: () => void
  timestepControl?: ReactNode
}

export function CrossSectionGuide({
  step, canReview, sourcesReviewed, canOpenChart, mapReady, busy, drawing, drawingStartSet,
  selectedLine, issue, onStep, onDraw, onAssessment, onDownload, timestepControl,
}: Props) {
  return (
    <div>
      <ComparisonGuideNavigation
        step={step}
        steps={[
          { key: 'inputs', label: 'Inputs' },
          { key: 'review', label: 'Review', locked: !canReview },
          { key: 'section', label: 'Select line', locked: !sourcesReviewed },
          { key: 'figure', label: 'Figure', locked: !canOpenChart || drawing },
          { key: 'export', label: 'Export', locked: !canOpenChart || drawing },
        ]}
        busy={busy}
        onStep={onStep}
        onDownload={onDownload}
        timestepControl={timestepControl}
      />
      {step === 'section' && <div className="cross-section-guide-toolbar">
        <p role={issue ? 'alert' : 'status'}>{issue || (drawing
          ? drawingStartSet ? 'Endpoint A set. Choose endpoint B · Esc to cancel.' : 'Choose endpoint A · Esc to cancel.'
          : selectedLine ? 'Drag manual endpoints on the map to adjust the section.' : 'Choose a line that crosses both model meshes.')}</p>
        <button className={`button compact ${canOpenChart && !drawing ? 'secondary' : 'primary'}`}
          type="button" disabled={!mapReady || busy} onClick={onDraw}>
          <MousePointer2 size={15} aria-hidden="true" /> {drawing ? 'Cancel drawing' : 'Draw manual section'}
        </button>
        <button className="button secondary compact" type="button" onClick={onAssessment}>
          <Spline size={15} aria-hidden="true" /> Use assessment lines
        </button>
        {selectedLine && !drawing && <button className="button primary compact" type="button"
          disabled={!canOpenChart || busy} onClick={() => onStep('figure')}>
          <LineChart size={15} aria-hidden="true" /> Open comparison chart
        </button>}
      </div>}
    </div>
  )
}
