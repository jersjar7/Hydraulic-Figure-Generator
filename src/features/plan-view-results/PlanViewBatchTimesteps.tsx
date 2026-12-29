import { FINAL_TIMESTEP, timestepLabel } from '../../core/hydraulics/resultTimesteps'

export function PlanViewBatchTimesteps({ steps, selected, onChange }: {
  steps: string[]
  selected?: string[]
  onChange(value: string[] | undefined): void
}) {
  if (!selected && steps.length < 2) return null
  const choices = [...new Set([FINAL_TIMESTEP, ...steps, ...(selected ?? [])])]
  return (
    <div className="figure-set-control-group figure-set-timesteps">
      <fieldset>
        <legend className="compact-section-heading">Time steps</legend>
        {selected ? <>
          <div className="selection-checklist dense">
            {choices.map((step) => (
              <label key={step} className="selection-choice">
                <input type="checkbox" checked={selected.includes(step)} onChange={(event) =>
                  onChange(event.currentTarget.checked ? [...selected, step] : selected.filter((time) => time !== step))} />
                <span><strong>{timestepLabel(step)}{step !== FINAL_TIMESTEP && !steps.includes(step) ? ' (unavailable)' : ''}</strong></span>
              </label>
            ))}
          </div>
          <p className="field-help">Each saved time generates a map for the selected results that contain it.</p>
          <button type="button" className="button secondary compact" onClick={() => onChange(undefined)}>Use final timestep</button>
        </> : (
          <button type="button" className="button secondary compact" onClick={() => onChange([FINAL_TIMESTEP])}>Enable other timesteps</button>
        )}
      </fieldset>
    </div>
  )
}
