import type { Dispatch, SetStateAction } from 'react'
import { TrendingUp } from 'lucide-react'
import { ChartNumberInput } from '../../components/settings/ChartNumberInput'
import {
  LONGITUDINAL_CONDITIONS,
  otherLongitudinalCondition,
  type reviewLongitudinalComparison,
  type reviewLongitudinalProfileSource,
} from '../../core/hydraulic-profiles/longitudinalProfileComparison'
import type {
  HydraulicLongitudinalComparison,
  LongitudinalProfileCondition,
  LongitudinalProfileSelection,
} from '../../core/types'
import { HydraulicProfileTextField } from './HydraulicProfileTextField'

type ChangeComparison = Dispatch<SetStateAction<HydraulicLongitudinalComparison | undefined>>
type ComparisonReview = ReturnType<typeof reviewLongitudinalComparison>

function conditionLabel(condition: LongitudinalProfileCondition | null, fallback: string) {
  return condition ? LONGITUDINAL_CONDITIONS[condition] : fallback
}

export function LongitudinalComparisonCondition({
  setup, onChange,
}: {
  setup: HydraulicLongitudinalComparison
  onChange: ChangeComparison
}) {
  return <label className="field">
    <span>First export condition</span>
    <select value={setup.primaryCondition ?? ''} onChange={(event) => {
      const primaryCondition = event.currentTarget.value as LongitudinalProfileCondition | ''
      onChange((current) => current && { ...current, primaryCondition: primaryCondition || null })
    }}>
      <option value="">Choose Existing or Proposed</option>
      <option value="existing">Existing</option>
      <option value="proposed">Proposed</option>
    </select>
  </label>
}

export function LongitudinalComparisonInput({
  setup, review, issue, onChange,
}: {
  setup: HydraulicLongitudinalComparison
  review: ComparisonReview | null
  issue: string | null
  onChange: ChangeComparison
}) {
  const label = conditionLabel(
    setup.primaryCondition && otherLongitudinalCondition(setup.primaryCondition),
    'Second',
  )
  return <HydraulicProfileTextField
      label={`${label} SMS Profile Values`} inputKind="longitudinal-profile" value={setup.profileText}
      dropTitle={`Add ${label.toLowerCase()} Profile Values .txt`} dropTestId="comparison-profile-text-file-drop"
      status={setup.profileText.trim() && !issue && <div className="profile-parse-status">
        <TrendingUp size={16} />{review?.comparison.available.length ?? 0} comparison series parsed
      </div>}
      issue={issue}
      onChange={(profileText) => onChange((current) => current && current.profileText !== profileText
        ? { ...current, profileText, comparisonSelection: undefined } : current)}
  />
}

function ProfileSeriesSelection({
  label, source, onChange,
}: {
  label: string
  source: ReturnType<typeof reviewLongitudinalProfileSource>
  onChange(role: keyof LongitudinalProfileSelection, value: number | undefined): void
}) {
  const select = (role: keyof LongitudinalProfileSelection, name: string) => (
    <label className="field">
      <span>{label} {name}</span>
      <select value={source[role] ?? ''} onChange={(event) => onChange(
        role, event.currentTarget.value === '' ? undefined : Number(event.currentTarget.value),
      )}>
        <option value="">Choose an SMS series</option>
        {source.available.map(({ sourceIndex, sourceLabel }) =>
          <option key={sourceIndex} value={sourceIndex}>
            {sourceLabel ? `Series ${sourceIndex + 1} · ${sourceLabel}` : `Series ${sourceIndex + 1}`}
          </option>,
        )}
      </select>
    </label>
  )
  return <div className="profile-review-fields">
    {select('ground', 'ground')}
    {select('wse', '100-year WSE')}
  </div>
}

export function LongitudinalComparisonReview({
  setup, review, initialStation, onInitialStationChange, onChange,
}: {
  setup: HydraulicLongitudinalComparison
  review: ComparisonReview
  initialStation: number | null
  onInitialStationChange(value: number | null): void
  onChange: ChangeComparison
}) {
  const updateSelection = (key: 'primarySelection' | 'comparisonSelection') =>
    (role: keyof LongitudinalProfileSelection, value: number | undefined) =>
      onChange((current) => current && { ...current, [key]: { ...current[key], [role]: value } })
  return <div className="profile-input-stack profile-review">
    <p className="field-help">Match each selection to the SMS plot legend, including the event and timestep. Only the four selected curves will appear.</p>
    <div className="profile-review-fields">
      <LongitudinalComparisonCondition setup={setup} onChange={onChange} />
      <label className="field">
        <span>Initial station (ft)</span>
        <ChartNumberInput allowBlank value={initialStation} placeholder="Auto"
          onValueChange={onInitialStationChange} />
      </label>
    </div>
    <p className="field-help">Use the same SMS observation arc, direction, and distance zero for both exports. Initial station applies to both.</p>
    <ProfileSeriesSelection label={conditionLabel(setup.primaryCondition, 'First export')}
      source={review.primary} onChange={updateSelection('primarySelection')} />
    <ProfileSeriesSelection label={conditionLabel(
      setup.primaryCondition && otherLongitudinalCondition(setup.primaryCondition), 'Second export',
    )} source={review.comparison} onChange={updateSelection('comparisonSelection')} />
    {review.warning && <p className="field-help" role="status">{review.warning}</p>}
  </div>
}
