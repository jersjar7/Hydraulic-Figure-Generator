import { ListPlus, RotateCcw, Table2 } from 'lucide-react'
import type { Dispatch, SetStateAction } from 'react'
import { Toggle } from '../../components/settings/Toggle'
import { LONGITUDINAL_CONDITIONS, otherLongitudinalCondition } from '../../core/hydraulic-profiles/longitudinalProfileComparison'
import type { reviewLongitudinalComparison } from '../../core/hydraulic-profiles/longitudinalProfileComparison'
import type {
  HydraulicLongitudinalComparison, HydraulicProfileDataset, HydraulicProfileDatasetConfiguration,
  HydraulicProfileView, LongitudinalComparisonCurveSet, LongitudinalProfileCondition, SmsProfileSeries, SmsSummaryRow,
} from '../../core/types'
import { HydraulicProfileDatasetOptions } from './HydraulicProfileDatasetOptions'
import {
  createHydraulicProfilePresetConfiguration, HYDRAULIC_PROFILE_PRESETS, matchesHydraulicProfilePreset,
  type HydraulicProfilePresetId,
} from './hydraulicProfilePresets'
import { HydraulicProfileTextField } from './HydraulicProfileTextField'
import { HydraulicProfileImportGuide, ProfileValuesColumnCheck, SummaryTableColumnCheck } from './HydraulicProfileImportGuide'
import { LongitudinalComparisonInput, LongitudinalComparisonColumns, LongitudinalComparisonCurveSelect } from './LongitudinalComparisonControls'

type Props = {
  view: HydraulicProfileView
  step: 'setup' | 'inputs'
  condition: LongitudinalProfileCondition
  conditionLabel: string
  configuration: HydraulicProfileDatasetConfiguration | null
  summaryText: string
  profileText: string
  longitudinalProfileText: string
  longitudinalComparison?: HydraulicLongitudinalComparison
  comparisonReview: ReturnType<typeof reviewLongitudinalComparison> | null
  longitudinalSeries: SmsProfileSeries[]
  dataset: HydraulicProfileDataset
  summaryRows: SmsSummaryRow[]
  selectedSectionId: string
  issue: string | null
  timestep?: string
  inputIssues: { summary: string | null; values: string | null; comparison: string | null }
  initialStation: number | null
  onPresetChange(presetId: HydraulicProfilePresetId): void
  onConditionLabelChange(value: string): void
  onSummaryTextChange(value: string): void
  onProfileTextChange(value: string): void
  onLongitudinalProfileTextChange(value: string): void
  onLongitudinalComparisonChange: Dispatch<SetStateAction<HydraulicLongitudinalComparison | undefined>>
  onComparisonCurveSetChange(curves: LongitudinalComparisonCurveSet): void
  onSelectedSectionChange(id: string): void
  onDatasetConfigurationChange(configuration: HydraulicProfileDatasetConfiguration): void
  onInitialStationChange(station: number | null): void
  onNext(): void
  onReset(): void
}

function DatasetSetup(props: Props) {
  const { condition, configuration, onPresetChange } = props
  const presets = HYDRAULIC_PROFILE_PRESETS.filter((preset) =>
    preset.condition === condition && (!preset.view || preset.view === props.view))
  const selected = configuration
    ? presets.find(({ id }) => matchesHydraulicProfilePreset(configuration, id))
    : presets[0]
  const definitions = configuration ?? createHydraulicProfilePresetConfiguration(condition)
  return <div className="profile-input-stack">
    <div className="segmented" role="group" aria-label="Model condition">
      {(['existing', 'proposed'] as const).map((item) =>
        <button type="button" key={item} className={condition === item ? 'active' : undefined} aria-pressed={condition === item}
          onClick={() => { if (condition !== item) onPresetChange(item) }}>
          {LONGITUDINAL_CONDITIONS[item]} Conditions
        </button>,
      )}
    </div>
    <label className="field">
      <span>Dataset preset</span>
      <select value={selected?.id ?? 'custom'} onChange={(event) => onPresetChange(event.currentTarget.value as HydraulicProfilePresetId)}>
        {presets.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        {!selected && <option value="custom" disabled>Custom dataset order</option>}
      </select>
    </label>
    <p className="field-help profile-preset-order">SMS column order · {definitions.definitions.toSorted((a, b) => a.slot - b.slot)
      .map(({ name }) => name).join(' → ')}</p>
    <HydraulicProfileDatasetOptions {...props} configuration={definitions} />
  </div>
}

function SmsInputs(props: Props) {
  const { view, summaryText, profileText, longitudinalProfileText, dataset, summaryRows, inputIssues,
    condition, longitudinalComparison, comparisonReview, onLongitudinalComparisonChange } = props
  const longitudinal = view === 'longitudinal'
  const pairCount = longitudinal ? props.longitudinalSeries.length : dataset.seriesCount
  const sectionCount = !longitudinal && dataset.sections.length > 0 &&
    (dataset.structureSource === 'configured' || dataset.structureSource === 'detected') ? dataset.sections.length : undefined
  const comparisonEnabled = longitudinal && Boolean(longitudinalComparison && longitudinalComparison.enabled !== false)
  const primaryLabel = comparisonEnabled && longitudinalComparison?.primaryCondition
    ? `${LONGITUDINAL_CONDITIONS[longitudinalComparison.primaryCondition]} SMS Profile Values`
    : longitudinal ? 'Longitudinal SMS Profile Values' : 'SMS Profile Values'
  return <div className="profile-input-stack">
    <div className="profile-required-inputs">
      <HydraulicProfileTextField
        label={primaryLabel} inputKind={longitudinal ? 'longitudinal-profile' : 'cross-section-profiles'}
        value={longitudinal ? longitudinalProfileText : profileText}
        guidance={<ProfileValuesColumnCheck view={view} stationCount={summaryRows.length} />}
        dropTitle={longitudinal ? 'Add Longitudinal Profile Values .txt' : 'Add Profile Values .txt'}
        dropTestId={longitudinal ? 'longitudinal-profile-text-file-drop' : 'profile-text-file-drop'}
        status={pairCount > 0 && <div className="profile-parse-status"><ListPlus size={16} />
          <div className="profile-parse-result">
            <span>{`${pairCount} Distance / Value ${pairCount === 1 ? 'pair' : 'pairs'} read`}</span>
            {!longitudinal && <span>{sectionCount === undefined ? 'Ready to preview the curves together.'
              : `${sectionCount} cross ${sectionCount === 1 ? 'section' : 'sections'} recognized`}</span>}
          </div>
        </div>}
        issue={inputIssues.values}
        onChange={longitudinal ? props.onLongitudinalProfileTextChange : props.onProfileTextChange}
      />
      <HydraulicProfileTextField
        label="SMS Summary Table" inputKind="summary" value={summaryText}
        guidance={<SummaryTableColumnCheck view={view} pairCount={pairCount} sectionCount={sectionCount} stationCount={summaryRows.length} />}
        dropTitle="Add Summary Table .txt" dropTestId="summary-text-file-drop"
        status={summaryRows.length > 0 ? <div className="profile-parse-status">
          <Table2 size={16} />{summaryRows.length} Summary Table stations read
        </div> : <p className="field-help profile-preset-order">{longitudinal
          ? 'Optional. Adds station markers along the profile.'
          : 'Optional. Supplies station labels for the cross sections.'}</p>}
        issue={inputIssues.summary} onChange={props.onSummaryTextChange}
      />
    </div>
    {longitudinal && <Toggle label={`Compare with ${LONGITUDINAL_CONDITIONS[otherLongitudinalCondition(condition)]} Conditions`}
      checked={comparisonEnabled}
      onChange={(enabled) => onLongitudinalComparisonChange((current) => ({
        profileText: '', ...current,
        primaryCondition: current?.primaryCondition ?? condition, enabled,
      }))} />}
    {comparisonEnabled && longitudinalComparison && <>
      <p className="field-help">Use the same observation arc, direction, and distance origin for both files. The figure keeps all curves from your main profile.</p>
      <LongitudinalComparisonInput setup={longitudinalComparison} review={comparisonReview}
        issue={inputIssues.comparison} onChange={onLongitudinalComparisonChange} />
      {comparisonReview && <LongitudinalComparisonCurveSelect setup={longitudinalComparison}
        review={comparisonReview} onChange={props.onComparisonCurveSetChange} />}
      {comparisonReview && props.longitudinalSeries.length > 0 && comparisonReview.comparison.available.length > 0 &&
        <LongitudinalComparisonColumns setup={longitudinalComparison} review={comparisonReview}
          onChange={onLongitudinalComparisonChange} />}
    </>}
  </div>
}

export function HydraulicProfileInputPanel(props: Props) {
  const { step, view, onNext, onReset, issue, inputIssues } = props
  const setup = step === 'setup'
  const profileName = view === 'longitudinal' ? 'longitudinal profile' : 'cross sections'
  const hasInputs = props.summaryText || props.profileText || props.longitudinalProfileText || props.longitudinalComparison?.profileText
  return (
    <section className="profile-guide-card" aria-labelledby="profile-guide-title">
      <h2 id="profile-guide-title">{setup ? `Set up ${profileName}` : 'Add SMS inputs'}</h2>
      <p>{setup ? 'Use a preset or adjust the dataset order to match your SMS plot.'
        : 'Drop or paste SMS Profile Values to open a plot. Use feet for distances and elevations.'}</p>
      <HydraulicProfileImportGuide view={view} />
      {!setup && props.timestep && <p className="field-help">These inputs supply the final timestep. Use Add timestep files to replace the values at {props.timestep}.</p>}
      {setup ? <DatasetSetup {...props} /> : <SmsInputs {...props} />}
      <footer className="profile-guide-footer">
        {!setup && issue && issue !== inputIssues.values && issue !== inputIssues.comparison &&
          <p role="status">{issue}</p>}
        <div className="profile-guide-actions">
          <button type="button" className="button primary" disabled={!setup && Boolean(issue)} onClick={onNext}>
            {setup ? 'Next' : 'Next · Open figure'}
          </button>
          {setup && hasInputs && <button className="button ghost compact" type="button" onClick={onReset}>
            <RotateCcw size={14} /> Reset profile
          </button>}
        </div>
      </footer>
    </section>
  )
}
