import { FINAL_TIMESTEP, timestepLabel } from '../../core/hydraulics/resultTimesteps'

export function TimestepSelect({ label, steps, value, onChange }: {
  label: string
  steps: readonly string[]
  value: string
  onChange(value: string): void
}) {
  return <label className="field"><span>{label}</span>
    <select value={value} onChange={(event) => onChange(event.currentTarget.value)}>
      <option value={FINAL_TIMESTEP}>Final timestep</option>
      {value !== FINAL_TIMESTEP && !steps.includes(value) &&
        <option value={value} disabled>{timestepLabel(value)} (unavailable)</option>}
      {steps.map((step) => <option value={step} key={step}>{timestepLabel(step)}</option>)}
    </select>
  </label>
}

export function TimestepPicker({ steps, value, onChange }: {
  steps: readonly string[]
  value?: string
  onChange(value: string | undefined): void
}) {
  if (!value && steps.length < 2) return null
  return <div className="timestep-controls">
    {value ? <>
      <TimestepSelect label="Time step" steps={steps} value={value} onChange={onChange} />
      <button type="button" className="button secondary compact" onClick={() => onChange(undefined)}>Use final timestep</button>
    </> : (
      <button type="button" className="button secondary compact" onClick={() => onChange(FINAL_TIMESTEP)}>Enable other timesteps</button>
    )}
  </div>
}
