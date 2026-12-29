import { useState, type Dispatch, type FormEvent, type SetStateAction } from 'react'
import { ChevronDown } from 'lucide-react'
import type { HydraulicProfileView, LongitudinalProfileCondition } from '../../core/types'
import type { HydraulicProfileFigureSettings } from './hydraulicProfileSettings'
import type { ProfileTimesteps } from './profileTimesteps'
import { profileTimeKey } from './profileTimesteps'
import { parseSmsProfileValues } from '../../core/hydraulic-profiles/smsClipboard'

export function ProfileTimestepControls({ view, comparison, condition, settings, setSettings }: {
  view: HydraulicProfileView
  comparison: boolean
  condition: LongitudinalProfileCondition
  settings: HydraulicProfileFigureSettings
  setSettings: Dispatch<SetStateAction<HydraulicProfileFigureSettings>>
}) {
  const steps = settings.profileTimesteps?.[view]
  const [issue, setIssue] = useState('')
  const update = (change: (current: ProfileTimesteps | undefined) => ProfileTimesteps | undefined) =>
    setSettings((current) => ({
      ...current,
      profileTimesteps: { ...current.profileTimesteps, [view]: change(current.profileTimesteps?.[view]) },
    }))
  const add = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    const label = String(fields.get('time') ?? '').trim()
    const file = fields.get('profile')
    const other = fields.get('comparison')
    if (!label || !(file instanceof File) || !file.size || (comparison && (!(other instanceof File) || !other.size))) {
      setIssue('Enter a time label and add the Profile Values TXT files for that time.')
      return
    }
    try {
      const values = await file.text()
      const comparisonValues = other instanceof File && other.size ? await other.text() : undefined
      if (!parseSmsProfileValues(values).value.length || (comparisonValues && !parseSmsProfileValues(comparisonValues).value.length)) {
        setIssue('Add SMS Profile Values TXT files with Distance and Value columns.')
        return
      }
      const frame = { label, values, comparisonValues, condition }
      const selected = profileTimeKey(frame)
      update((current) => current && ({
        ...current,
        selected,
        frames: [...current.frames.filter((item) => profileTimeKey(item) !== selected), frame],
      }))
      form.reset()
      form.closest('details')?.removeAttribute('open')
      setIssue('')
    } catch {
      setIssue('Could not read the Profile Values TXT file.')
    }
  }
  if (!steps || steps.enabled === false) return <div className="timestep-controls">
    <button type="button" className="button secondary compact"
      onClick={() => update((current) => ({ selected: '', frames: current?.frames ?? [], enabled: true }))}>
      Enable other timesteps
    </button>
  </div>
  return <div className="timestep-controls">
    <label className="field"><span>Time step</span>
      <select value={steps.selected} onChange={(event) => {
        const selected = event.currentTarget.value
        update((current) => current && { ...current, selected })
      }}>
        <option value="">Final timestep</option>
        {steps.frames.filter((frame) => frame.condition === condition).map((frame) =>
          <option key={profileTimeKey(frame)} value={profileTimeKey(frame)}>{frame.label}</option>)}
      </select>
    </label>
    <details className="profile-timestep-files">
      <summary className="button secondary compact">Add timestep files <ChevronDown size={13} aria-hidden="true" /></summary>
      <form className="profile-input-stack" onSubmit={(event) => void add(event)}>
        <p className="field-help">Export separate Profile Values in SMS for each time. Keep the same stationing and dataset order.</p>
        <label className="field"><span>Time label</span><input name="time" placeholder="0:15:00" required /></label>
        <label className="field"><span>Profile Values at this time</span><input name="profile" type="file" accept=".txt,text/plain" required /></label>
        {comparison && <label className="field"><span>Comparison Profile Values at this time</span>
          <input name="comparison" type="file" accept=".txt,text/plain" required /></label>}
        {issue && <p role="alert">{issue}</p>}
        <button type="submit" className="button secondary compact">Add and plot timestep</button>
      </form>
    </details>
    <button type="button" className="button secondary compact"
      onClick={() => update((current) => current && { ...current, selected: '', enabled: false })}>Use final timestep</button>
  </div>
}
