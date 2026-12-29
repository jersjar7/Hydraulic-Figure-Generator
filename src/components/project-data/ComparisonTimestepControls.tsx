import type { ComparisonTimesteps, RunSelection } from '../../core/types'
import { comparisonTimestepKeys, FINAL_TIMESTEP } from '../../core/hydraulics/resultTimesteps'
import { TimestepSelect } from './TimestepPicker'

function TimeSource({ selection, label, steps, value, onChange, showDetails }: {
  selection: RunSelection
  label: 'Baseline' | 'Comparison'
  steps: string[]
  value: string
  onChange(value: string): void
  showDetails?: boolean
}) {
  const hint = steps.length === 0
    ? 'No shared time labels for WSE and depth. Export both results with their saved timesteps in SMS.'
    : steps.some((step) => step.startsWith('i:'))
      ? 'Matched by the stored time values. This export has no recognized time units.'
      : steps.length === 1 ? 'This run has one time shared by WSE and depth.' : ''
  return <div className="comparison-time-source">
    <TimestepSelect label={`${selection.condition.label} time step`}
      steps={steps} value={value} onChange={onChange} />
    {showDetails && hint && <p className="field-help">{label} · {hint}</p>}
  </div>
}

export function ComparisonTimestepControls({ baseline, comparison, value, onChange, showDetails }: {
  baseline?: RunSelection
  comparison?: RunSelection
  value?: ComparisonTimesteps
  onChange(value?: ComparisonTimesteps): void
  showDetails?: boolean
}) {
  if (!baseline || !comparison) return null
  const first = comparisonTimestepKeys(baseline.run)
  const second = comparisonTimestepKeys(comparison.run)
  if (!value) {
    return <div className="timestep-controls">
      <button type="button" className="button secondary compact"
        onClick={() => onChange({ baseline: FINAL_TIMESTEP, comparison: FINAL_TIMESTEP })}>Enable other timesteps</button>
    </div>
  }
  return <div className="timestep-controls comparison-timestep-controls">
    <TimeSource label="Baseline" selection={baseline} steps={first} value={value.baseline} showDetails={showDetails}
      onChange={(baseline) => onChange({ ...value, baseline })} />
    <TimeSource label="Comparison" selection={comparison} steps={second} value={value.comparison} showDetails={showDetails}
      onChange={(comparison) => onChange({ ...value, comparison })} />
    <div className="comparison-timestep-actions">
      {value.baseline.startsWith('s:') && value.baseline !== value.comparison && second.includes(value.baseline) &&
        <button type="button" className="button secondary compact" onClick={() => onChange({ ...value, comparison: value.baseline })}>
          Match comparison time
        </button>}
      <button type="button" className="button secondary compact" onClick={() => onChange()}>Use final timesteps</button>
    </div>
  </div>
}
