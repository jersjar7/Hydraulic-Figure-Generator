import type { ComparisonTimesteps, RunSelection } from '../../core/types'
import { comparisonTimestepKeys, FINAL_TIMESTEP } from '../../core/hydraulics/resultTimesteps'
import { TimestepSelect } from './TimestepPicker'

export function ComparisonTimestepControls({ baseline, comparison, value, onChange }: {
  baseline?: RunSelection
  comparison?: RunSelection
  value?: ComparisonTimesteps
  onChange(value?: ComparisonTimesteps): void
}) {
  if (!baseline || !comparison) return null
  const first = comparisonTimestepKeys(baseline.run)
  const second = comparisonTimestepKeys(comparison.run)
  if (!value) return first.length > 1 || second.length > 1 ? <button type="button" className="button ghost compact"
    onClick={() => onChange({ baseline: FINAL_TIMESTEP, comparison: FINAL_TIMESTEP })}>Enable other timesteps</button> : null
  return <div className="timestep-controls">
    <TimestepSelect label={`${baseline.condition.label} time step`} steps={first} value={value.baseline}
      onChange={(baseline) => onChange({ ...value, baseline })} />
    <TimestepSelect label={`${comparison.condition.label} time step`} steps={second} value={value.comparison}
      onChange={(comparison) => onChange({ ...value, comparison })} />
    {value.baseline !== value.comparison && second.includes(value.baseline) &&
      <button type="button" className="button ghost compact" onClick={() => onChange({ ...value, comparison: value.baseline })}>
        Match comparison time
      </button>}
    <button type="button" className="button ghost compact" onClick={() => onChange()}>Use final timesteps</button>
  </div>
}
