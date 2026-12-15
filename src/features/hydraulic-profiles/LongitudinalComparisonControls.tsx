import type { Dispatch, SetStateAction } from 'react'
import { TrendingUp } from 'lucide-react'
import {
  LONGITUDINAL_CONDITIONS,
  otherLongitudinalCondition,
  type reviewLongitudinalComparison,
  type reviewLongitudinalProfileSource,
} from '../../core/hydraulic-profiles/longitudinalProfileComparison'
import type {
  HydraulicLongitudinalComparison,
  LongitudinalComparisonCurveSet,
  LongitudinalProfileCondition,
  LongitudinalProfileSelection,
} from '../../core/types'
import { HydraulicProfileTextField } from './HydraulicProfileTextField'

type ChangeComparison = Dispatch<SetStateAction<HydraulicLongitudinalComparison | undefined>>
type ComparisonReview = ReturnType<typeof reviewLongitudinalComparison>

function conditionLabel(condition: LongitudinalProfileCondition | null, fallback: string) {
  return condition ? LONGITUDINAL_CONDITIONS[condition] : fallback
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

export function LongitudinalComparisonCurveSelect({ setup, review, onChange }: {
  setup: HydraulicLongitudinalComparison
  review: ComparisonReview
  onChange(curves: LongitudinalComparisonCurveSet): void
}) {
  const label = conditionLabel(setup.primaryCondition && otherLongitudinalCondition(setup.primaryCondition), 'Comparison')
  const { available, ground, wse } = review.comparison
  if (!available.length) return null
  const hasGround = available.some(({ sourceIndex }) => sourceIndex === ground)
  const hasWse = ground !== wse && available.some(({ sourceIndex }) => sourceIndex === wse)
  return <>
    <label className="field">
      <span>{label} curves to add</span>
      <select value={setup.curveSet ?? 'all'} onChange={(event) =>
        onChange(event.currentTarget.value as LongitudinalComparisonCurveSet)}>
        <option value="all">All curves ({available.length})</option>
        <option value="ground" disabled={!hasGround}>Ground only</option>
        <option value="ground-and-100-year" disabled={!hasGround || !hasWse}>Ground and 100-year WSE</option>
      </select>
    </label>
    {available.every(({ sourceLabel }) => !sourceLabel) &&
      <p className="field-help">The {label} TXT has unnamed columns. Check the SMS plot legend to confirm each curve.</p>}
    {(!hasGround || !hasWse) &&
      <p className="field-help">Use Inputs → Change comparison columns to identify Ground and 100-year WSE.</p>}
  </>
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

export function LongitudinalComparisonColumns({
  setup, review, onChange,
}: {
  setup: HydraulicLongitudinalComparison
  review: ComparisonReview
  onChange: ChangeComparison
}) {
  const updateSelection = (key: 'primarySelection' | 'comparisonSelection') =>
    (role: keyof LongitudinalProfileSelection, value: number | undefined) =>
      onChange((current) => current && { ...current, [key]: { ...current[key], [role]: value } })
  return <details className="profile-optional-input">
    <summary>Change comparison columns</summary>
    <div className="profile-input-stack profile-review">
      <p className="field-help">Match the ground and 100-year WSE columns to each SMS plot legend.</p>
      <ProfileSeriesSelection label={conditionLabel(setup.primaryCondition, 'First export')}
        source={review.primary} onChange={updateSelection('primarySelection')} />
      <ProfileSeriesSelection label={conditionLabel(
        setup.primaryCondition && otherLongitudinalCondition(setup.primaryCondition), 'Second export',
      )} source={review.comparison} onChange={updateSelection('comparisonSelection')} />
    </div>
    {review.warning && <p className="field-help" role="status">{review.warning}</p>}
  </details>
}
