import { Download } from 'lucide-react'
import type { HydraulicProfileView } from '../../core/types'

export type ProfileGuideStep = 'inputs' | 'review' | 'figure' | 'export'

const steps = [
  ['inputs', 'Inputs'], ['review', 'Review'], ['figure', 'Figure'], ['export', 'Export'],
] as const

type Props = {
  view: HydraulicProfileView
  step: ProfileGuideStep
  canReview: boolean
  reviewed: boolean
  onStep(step: ProfileGuideStep): void
  onView(view: HydraulicProfileView): void
  onDownload?: () => void
}

export function HydraulicProfileGuideNavigation({
  view, step, canReview, reviewed, onStep, onView, onDownload,
}: Props) {
  return (
    <div className="plan-view-workflow profile-guide-navigation">
      <div className="profile-guide-types" role="tablist" aria-label="Hydraulic profile figure type">
        <button type="button" role="tab" aria-selected={view === 'cross-sections'} onClick={() => onView('cross-sections')}>Cross sections</button>
        <button type="button" role="tab" aria-selected={view === 'longitudinal'} onClick={() => onView('longitudinal')}>Longitudinal profile</button>
      </div>
      <nav className="plan-view-guide-nav" aria-label="Figure setup steps">
        {steps.map(([key, label], index) => (
          <button type="button" key={key} aria-current={key === step ? 'step' : undefined}
            disabled={key === 'review' ? !canReview : key !== 'inputs' && !reviewed}
            onClick={() => onStep(key)}>
            <span aria-hidden="true">{index + 1}</span> {label}
          </button>
        ))}
      </nav>
      {onDownload && (
        <button type="button" className="button secondary compact" onClick={onDownload}>
          <Download size={15} aria-hidden="true" /> Current figure PNG
        </button>
      )}
    </div>
  )
}
