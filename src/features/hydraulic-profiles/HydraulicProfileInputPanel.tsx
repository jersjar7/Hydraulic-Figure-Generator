import { ListPlus, Plus, RotateCcw, Table2, TrendingUp, Trash2 } from 'lucide-react'
import type { Dispatch, SetStateAction } from 'react'
import type {
  HydraulicLongitudinalComparison,
  HydraulicProfileDataset, HydraulicProfileDatasetConfiguration, HydraulicProfileLineKind,
  HydraulicProfileView, SmsProfileSeries, SmsSummaryRow,
} from '../../core/types'
import { LONGITUDINAL_CONDITIONS, type reviewLongitudinalComparison } from '../../core/hydraulic-profiles/longitudinalProfileComparison'
import { analyzeHydraulicProfileStationReferences } from '../../core/hydraulic-profiles/analyzeStationReferences'
import { applyHydraulicProfileStationGround } from '../../core/hydraulic-profiles/applyHydraulicProfileMapping'
import { resizeHydraulicProfileDatasetConfiguration } from '../../core/hydraulic-profiles/buildHydraulicProfileDataset'
import {
  createHydraulicProfilePresetConfiguration, HYDRAULIC_PROFILE_PRESETS, matchesHydraulicProfilePreset,
} from './hydraulicProfilePresets'
import { HydraulicProfileTextField } from './HydraulicProfileTextField'
import { LongitudinalComparisonCondition, LongitudinalComparisonInput, LongitudinalComparisonReview } from './LongitudinalComparisonControls'

type Props = {
  view: HydraulicProfileView
  step: 'inputs' | 'review'
  conditionLabel: string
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
  inputIssues: { summary: string | null; values: string | null; comparison: string | null }
  initialStation: number | null
  onConditionLabelChange(value: string): void
  onSummaryTextChange(value: string): void
  onProfileTextChange(value: string): void
  onLongitudinalProfileTextChange(value: string): void
  onLongitudinalComparisonChange: Dispatch<SetStateAction<HydraulicLongitudinalComparison | undefined>>
  onSelectedSectionChange(id: string): void
  onDatasetConfigurationChange(configuration: HydraulicProfileDatasetConfiguration): void
  onInitialStationChange(station: number | null): void
  onNext(): void
  onInputs(): void
  onReset(): void
}

function seriesMinimum(values: Array<number | null>) {
  const valid = values.filter((value): value is number => value != null)
  return valid.length > 0 ? Math.min(...valid).toFixed(2) : 'n/a'
}

export function HydraulicProfileInputPanel(props: Props) {
  const { view, step, issue, summaryRows, summaryText, profileText, longitudinalProfileText, inputIssues, dataset } = props
  const longitudinal = view === 'longitudinal'
  const reviewing = step === 'review'
  const { longitudinalComparison, comparisonReview, onLongitudinalComparisonChange } = props
  const primaryExportLabel = longitudinalComparison?.primaryCondition
    ? `${LONGITUDINAL_CONDITIONS[longitudinalComparison.primaryCondition]} SMS Profile Values`
    : longitudinalComparison ? 'First SMS Profile Values' : 'Longitudinal SMS Profile Values'
  const longitudinalField = <HydraulicProfileTextField
    label={primaryExportLabel} inputKind="longitudinal-profile" value={longitudinalProfileText}
    dropTitle="Add Longitudinal Profile Values .txt" dropTestId="longitudinal-profile-text-file-drop"
    status={!inputIssues.values && <div className="profile-parse-status">
      <TrendingUp size={16} />{props.longitudinalSeries.length} longitudinal series parsed
    </div>}
    issue={inputIssues.values} onChange={props.onLongitudinalProfileTextChange}
  />
  const summaryField = <HydraulicProfileTextField
    label="SMS Summary Table" inputKind="summary" value={summaryText}
    dropTitle="Add Summary Table .txt" dropTestId="summary-text-file-drop"
    status={summaryRows.length > 0 && <div className="profile-parse-status">
      <Table2 size={16} />{summaryRows.length} Summary Table stations read
    </div>}
    issue={inputIssues.summary} onChange={props.onSummaryTextChange}
  />

  return (
    <section className="profile-guide-card" aria-labelledby="profile-guide-title">
      <h2 id="profile-guide-title">{reviewing
        ? longitudinal ? longitudinalComparison ? 'Review comparison profiles' : 'Review longitudinal datasets' : 'Review cross-section datasets'
        : longitudinal ? 'Build a longitudinal profile' : 'Build station cross sections'}</h2>
      <p>{reviewing ? 'Check names and roles against the SMS plot legend. Use feet for distances and elevations.'
        : longitudinal ? longitudinalComparison
          ? 'Export both conditions in feet from the same SMS observation arc and direction. Include ground and 100-year WSE in each export.'
          : 'Add the SMS plot export from one observation arc along the channel.'
          : 'Add the Summary Table and the plot export from observation arcs across the channel.'}</p>
      {reviewing ? longitudinal && longitudinalComparison && comparisonReview
        ? <LongitudinalComparisonReview setup={longitudinalComparison} review={comparisonReview}
          initialStation={props.initialStation} onInitialStationChange={props.onInitialStationChange}
          onChange={onLongitudinalComparisonChange} />
        : <DatasetReview {...props} /> : longitudinal ? <div className="profile-input-stack">
        {longitudinalComparison ? <>
          <LongitudinalComparisonCondition setup={longitudinalComparison} onChange={onLongitudinalComparisonChange} />
          <div className="profile-required-inputs">
            {longitudinalField}
            <LongitudinalComparisonInput setup={longitudinalComparison} review={comparisonReview}
              issue={inputIssues.comparison} onChange={onLongitudinalComparisonChange} />
          </div>
          <div><button type="button" className="button secondary compact" onClick={() => onLongitudinalComparisonChange(undefined)}>
            Remove comparison source
          </button></div>
        </> : <>
          {longitudinalField}
          <div><button type="button" className="button secondary compact" onClick={() => onLongitudinalComparisonChange({
            profileText: '',
            primaryCondition: /^\s*proposed\b/i.test(props.conditionLabel) ? 'proposed'
              : /^\s*existing\b/i.test(props.conditionLabel) ? 'existing' : null,
          })}><Plus size={14} /> Add comparison source</button></div>
        </>}
        <details className="profile-optional-input">
          <summary>Station markers from Summary Table (optional){summaryRows.length > 0 ? ` · ${summaryRows.length} stations` : ''}</summary>
          {summaryField}
        </details>
      </div> : (
        <div className="profile-required-inputs">
          {summaryField}
          <HydraulicProfileTextField
            label="SMS Profile Values" inputKind="cross-section-profiles" value={profileText}
            dropTitle="Add Profile Values .txt" dropTestId="profile-text-file-drop"
            status={!inputIssues.values && <div className="profile-parse-status">
              <ListPlus size={16} />{dataset.seriesCount} series parsed{dataset.sections.length > 0
                ? ` · ${dataset.sections.length} cross sections detected` : ''}
            </div>}
            issue={inputIssues.values} onChange={props.onProfileTextChange}
          />
        </div>
      )}
      <footer className="profile-guide-footer">
        {(reviewing || longitudinalComparison && longitudinal) && issue && <p role="status">{issue}</p>}
        <div className="profile-guide-actions">
          {reviewing && <button type="button" className="button secondary" onClick={props.onInputs}>Back to inputs</button>}
          <button type="button" className="button primary" disabled={Boolean(issue)} onClick={props.onNext}>
            {reviewing ? 'Confirm source & open figure' : 'Review datasets'}
          </button>
          {(summaryText || profileText || longitudinalProfileText || longitudinalComparison?.profileText) && <button className="button ghost compact"
            type="button" onClick={props.onReset}><RotateCcw size={14} /> Reset profile</button>}
        </div>
      </footer>
    </section>
  )
}

function DatasetReview({
  view, dataset, summaryRows, selectedSectionId, longitudinalSeries, conditionLabel, initialStation,
  onConditionLabelChange, onDatasetConfigurationChange, onSelectedSectionChange, onInitialStationChange,
}: Props) {
  const longitudinal = view === 'longitudinal'
  const configuration = dataset.configuration
  const definitions = configuration?.definitions.toSorted((left, right) => left.slot - right.slot) ?? []
  const selected = dataset.sections.find((section) => section.id === selectedSectionId)
  const groups = longitudinal ? [longitudinalSeries] : dataset.sections.map(({ sourceSeries }) => sourceSeries)
  const namesBySlot = definitions.map(({ slot }) =>
    new Set(groups.flatMap((series) => series[slot]?.sourceLabel ? [series[slot].sourceLabel] : [])),
  )
  const scores = longitudinal ? [] : analyzeHydraulicProfileStationReferences(
    dataset.sections.flatMap(({ sourceSeries }) => sourceSeries), summaryRows, dataset.datasetsPerSection,
  )
  const bestReference = scores[0]

  const updateDefinition = (slot: number, update: Partial<{ name: string; kind: HydraulicProfileLineKind }>) => {
    if (!configuration) return
    const updated = definitions.map((definition) => definition.slot === slot ? { ...definition, ...update } : definition)
    const reference = configuration.stationReferenceSlot
    const stationReferenceSlot = update.kind && update.kind !== 'ground' && reference === slot ? null : reference
    onDatasetConfigurationChange({ ...configuration, definitions: updated, stationReferenceSlot })
  }

  const assignStationGround = (slot: number) => {
    if (configuration) onDatasetConfigurationChange(applyHydraulicProfileStationGround(configuration, slot))
  }

  const resize = (count: number) =>
    onDatasetConfigurationChange(resizeHydraulicProfileDatasetConfiguration(configuration, count))

  const removeDataset = (slot: number) => {
    if (!configuration || definitions.length <= 1) return
    const remaining = definitions.filter((definition) => definition.slot !== slot)
      .map((definition, nextSlot) => ({ ...definition, slot: nextSlot }))
    const reference = configuration.stationReferenceSlot
    onDatasetConfigurationChange({
      definitions: remaining,
      datasetsPerSection: remaining.length,
      stationReferenceSlot: reference == null || reference === slot ? null : reference > slot ? reference - 1 : reference,
    })
  }

  const matchingPresetCount = longitudinal ? longitudinalSeries.length : dataset.inferredDatasetsPerSection
  const presets = HYDRAULIC_PROFILE_PRESETS.filter(({ definitions }) =>
    matchingPresetCount === null || definitions.length === matchingPresetCount,
  )
  const useTwoGrounds = longitudinal && configuration && definitions.length === 6 && longitudinalSeries.length === 6

  return (
    <div className="profile-input-stack profile-review">
      <div className="profile-review-fields">
        <label className="field"><span>Condition label</span>
          <input placeholder="Optional" value={conditionLabel} onChange={(event) => onConditionLabelChange(event.currentTarget.value)} />
        </label>
        {longitudinal && <label className="field"><span>Initial station (ft)</span>
          <input type="number" step="any" placeholder="Auto" value={initialStation ?? ''} onChange={(event) =>
            onInitialStationChange(Number.isFinite(event.currentTarget.valueAsNumber) ? event.currentTarget.valueAsNumber : null)
          } />
        </label>}
      </div>
      {(presets.length > 0 || useTwoGrounds) && <div className="profile-review-presets" role="group" aria-label="Dataset preset">
        <strong>Dataset preset</strong>
        {presets.map((preset) => <button type="button" className="button secondary compact" key={preset.id}
          aria-pressed={matchesHydraulicProfilePreset(configuration, preset.id)} onClick={() => {
            onConditionLabelChange(preset.conditionLabel)
            onDatasetConfigurationChange(createHydraulicProfilePresetConfiguration(preset.id))
          }}>{preset.label}</button>)}
        {useTwoGrounds && <button type="button" className="button secondary compact"
          onClick={() => onDatasetConfigurationChange({
            ...configuration,
            definitions: definitions.map((definition) => ({
              ...definition, kind: definition.slot < 2 ? 'ground' : 'wse',
            })),
          })}>First two ground, next four WSE</button>}
      </div>}
      <div className="profile-input-header">
        <strong>{longitudinal ? `${longitudinalSeries.length} imported datasets` : `${dataset.datasetsPerSection} datasets per cross section`}</strong>
        <small>SMS column order</small>
      </div>
      <p className="field-help">{namesBySlot.some((names) => names.size === 1)
        ? 'Use SMS header names where available and check each role.'
        : 'The export has no dataset names. Match each row to the SMS legend in order, including every ground and WSE curve.'}</p>
      {configuration && namesBySlot.some((names) => names.size === 1) && <button className="button secondary compact" type="button"
        onClick={() => onDatasetConfigurationChange({
          ...configuration,
          definitions: definitions.map((definition) => {
            const names = namesBySlot[definition.slot]
            return names?.size === 1 ? { ...definition, name: [...names][0] } : definition
          }),
        })}>Use names from SMS headers</button>}
      {namesBySlot.some((names) => names.size > 1) && <p className="field-help" role="status">
        SMS names differ across stations. Check that every section uses the same dataset order.
      </p>}
      {longitudinal && definitions.length !== longitudinalSeries.length && <button type="button"
        className="button secondary compact" onClick={() => resize(longitudinalSeries.length)}>Match imported series count</button>}
      <div className="profile-definition-list">
        {definitions.map((definition) => (
          <div className="profile-definition-row" key={definition.slot}>
            <span>Dataset {definition.slot + 1}</span>
            <input aria-label={`Dataset ${definition.slot + 1} legend name`} value={definition.name}
              onChange={(event) => updateDefinition(definition.slot, { name: event.currentTarget.value })} />
            <select aria-label={`Dataset ${definition.slot + 1} type`} value={definition.kind}
              onChange={(event) => updateDefinition(definition.slot, { kind: event.currentTarget.value as HydraulicProfileLineKind })}>
              <option value="ground">Ground</option><option value="wse">WSE</option><option value="other">Other</option>
            </select>
            {namesBySlot[definition.slot]?.size === 1 && <small>SMS header · {[...namesBySlot[definition.slot]][0]}</small>}
            {selected && <small>Min {seriesMinimum(selected.sourceSeries[definition.slot]?.elevations ?? [])} ft</small>}
          </div>
        ))}
      </div>
      {!longitudinal && configuration && <label className="field">
        <span title="Sections are paired with Summary Table stations by thalweg order.">Station-order ground</span>
        <select aria-label="Station-order ground" value={configuration.stationReferenceSlot ?? ''} onChange={(event) => event.currentTarget.value === ''
          ? onDatasetConfigurationChange({ ...configuration, stationReferenceSlot: null })
          : assignStationGround(Number(event.currentTarget.value))}>
          <option value="">Choose the verified ground dataset</option>
          {definitions.map((definition) => {
            const score = scores.find(({ slot }) => slot === definition.slot)
            return <option value={definition.slot} key={definition.slot}>
              {`Dataset ${definition.slot + 1}: ${definition.name}${score ? ` · lowest in ${score.lowestSectionCount}/${score.sectionCount}` : ''}`}
            </option>
          })}
        </select>
      </label>}
      {!longitudinal && bestReference && (!dataset.mappingStatus.ready || configuration?.stationReferenceSlot == null) &&
        dataset.mappingStatus.referenceSlot === bestReference.slot && <div className="profile-reference-suggestion">
          <span>Dataset {bestReference.slot + 1} is lowest in {bestReference.lowestSectionCount} of {bestReference.sectionCount} sections. Verify the ground in SMS.</span>
          <button className="button secondary compact" type="button" onClick={() => assignStationGround(bestReference.slot)}>
            Use Dataset {bestReference.slot + 1} as station ground
          </button>
        </div>}
      {!longitudinal && <>
        {dataset.sections.length > 0 && <label className="field"><span>Profile station</span>
          <select aria-label="Profile station" value={selectedSectionId} onChange={(event) => onSelectedSectionChange(event.currentTarget.value)}>
            <option value="">Choose a station</option>
            {dataset.sections.map((section) => <option value={section.id} key={section.id}>{section.stationLabel}</option>)}
          </select>
        </label>}
        {dataset.mappingStatus.ready && <details>
          <summary>Check station pairing</summary>
          <p>Sections are paired by thalweg order. Lower stations are downstream.</p>
          <ul>{dataset.sections.map((section) => <li key={section.id}>Source section {section.sourceIndex + 1} → {section.stationLabel}</li>)}</ul>
        </details>}
        <details className="profile-optional-input">
          <summary>Adjust datasets per section</summary>
          <div className="profile-review-presets">
            <button className="button secondary compact" type="button" onClick={() => resize(definitions.length + 1)}>
              <Plus size={14} /> Add dataset
            </button>
            {definitions.length > 1 && <label className="field"><span><Trash2 size={13} aria-hidden="true" /> Remove dataset</span>
              <select value="" onChange={(event) => {
                if (event.currentTarget.value !== '') removeDataset(Number(event.currentTarget.value))
              }}>
                <option value="">Choose a column</option>
                {definitions.map(({ slot, name }) => <option key={slot} value={slot}>{slot + 1} · {name}</option>)}
              </select>
            </label>}
          </div>
        </details>
      </>}
    </div>
  )
}
