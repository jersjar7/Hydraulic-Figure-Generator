import { Download } from 'lucide-react'
import type { ReactNode } from 'react'
import type { HydraulicProfileView } from '../../core/types'

export type ProfileGuideStep = 'setup' | 'inputs' | 'figure' | 'export'

const steps = [
  ['inputs', 'Inputs'], ['figure', 'Figure'], ['export', 'Export'], ['setup', 'Setup'],
] as const

type Props = {
  view: HydraulicProfileView
  step: ProfileGuideStep
  figureReady: boolean
  onStep(step: ProfileGuideStep): void
  onView(view: HydraulicProfileView): void
  onDownload?: () => void
  timestepControl?: ReactNode
}

export function HydraulicProfileGuideNavigation({
  view, step, figureReady, onStep, onView, onDownload, timestepControl,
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
            disabled={(key === 'figure' || key === 'export') && !figureReady}
            onClick={() => onStep(key)}>
            {key !== 'setup' && <span aria-hidden="true">{index + 1}</span>} {label}
          </button>
        ))}
      </nav>
      {timestepControl}
      {onDownload && (
        <button type="button" className="button secondary compact" onClick={onDownload}>
          <Download size={15} aria-hidden="true" /> Current figure PNG
        </button>
      )}
    </div>
  )
}
