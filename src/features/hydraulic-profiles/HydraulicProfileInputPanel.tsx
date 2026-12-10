import {
  CheckSquare,
  ClipboardPaste,
  ListPlus,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RotateCcw,
  Settings2,
  Table2,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react'
import { useState } from 'react'
import type {
  HydraulicProfileDataset,
  HydraulicProfileDatasetConfiguration,
  HydraulicProfileLineKind,
  HydraulicProfileView,
  SmsProfileSeries,
  SmsSummaryRow,
} from '../../core/types'
import { analyzeHydraulicProfileStationReferences } from '../../core/hydraulic-profiles/analyzeStationReferences'
import { applyHydraulicProfileStationGround } from '../../core/hydraulic-profiles/applyHydraulicProfileMapping'
import {
  resizeHydraulicProfileDatasetConfiguration,
} from '../../core/hydraulic-profiles/buildHydraulicProfileDataset'
import {
  createHydraulicProfilePresetConfiguration,
  HYDRAULIC_PROFILE_PRESETS,
  matchesHydraulicProfilePreset,
} from './hydraulicProfilePresets'
import { HydraulicProfileTextField } from './HydraulicProfileTextField'

type InputSection = 'scenario' | 'summary' | 'profile' | 'longitudinal' | 'review'

type Props = {
  mobileOpen: boolean
  collapsed: boolean
  conditionLabel: string
  summaryText: string
  profileText: string
  longitudinalProfileText: string
  longitudinalSeries: SmsProfileSeries[]
  dataset: HydraulicProfileDataset
  summaryRows: SmsSummaryRow[]
  selectedSectionId: string
  onConditionLabelChange(value: string): void
  onSummaryTextChange(value: string): void
  onProfileTextChange(value: string): void
  onLongitudinalProfileTextChange(value: string): void
  onSelectedSectionChange(id: string): void
  onDatasetConfigurationChange(configuration: HydraulicProfileDatasetConfiguration | null): void
  onCollapse(): void
  onExpand(): void
  onMobileClose(): void
  onReset(): void
  guided?: {
    step: 'inputs' | 'review'
    view: HydraulicProfileView
    issue: string | null
    inputIssues: { summary: string | null; values: string | null }
    initialStation: number | null
    onInitialStationChange(station: number | null): void
    onNext(): void
    onInputs(): void
    onCancelEdit?: () => void
  }
}

const SECTIONS = [
  { key: 'scenario', label: 'Scenario', icon: Settings2 },
  { key: 'summary', label: 'Summary', icon: Table2 },
  { key: 'profile', label: 'Profile', icon: ClipboardPaste },
  { key: 'longitudinal', label: 'Longitudinal', icon: TrendingUp },
  { key: 'review', label: 'Review', icon: CheckSquare },
] as const

function seriesMinimum(values: Array<number | null>) {
  const valid = values.filter((value): value is number => value != null)
  return valid.length > 0 ? Math.min(...valid).toFixed(2) : 'n/a'
}

export function HydraulicProfileInputPanel({
  mobileOpen,
  collapsed,
  conditionLabel,
  summaryText,
  profileText,
  longitudinalProfileText,
  longitudinalSeries,
  dataset,
  summaryRows,
  selectedSectionId,
  onConditionLabelChange,
  onSummaryTextChange,
  onProfileTextChange,
  onLongitudinalProfileTextChange,
  onSelectedSectionChange,
  onDatasetConfigurationChange,
  onCollapse,
  onExpand,
  onMobileClose,
  onReset,
  guided,
}: Props) {
  const longitudinal = guided?.view === 'longitudinal'
  const [active, setActive] = useState<InputSection>(guided?.step === 'review' ? 'review'
    : guided ? longitudinal ? 'longitudinal' : 'summary' : 'scenario')
  const sections = guided ? SECTIONS.filter(({ key }) => guided.step === 'review'
    ? key === 'scenario' || key === 'review'
    : longitudinal ? key === 'longitudinal' || key === 'summary' : key === 'summary' || key === 'profile') : SECTIONS
  const crossSectionInputs = guided?.step === 'inputs' && !longitudinal ? guided.inputIssues : null
  const activeInputIssue = active === 'summary' ? crossSectionInputs?.summary : crossSectionInputs?.values
  const nextInput = crossSectionInputs && !activeInputIssue && guided?.issue
    ? active === 'summary' ? 'profile' : 'summary'
    : null
  const issue = activeInputIssue ?? guided?.issue
  const selected = dataset.sections.find((section) => section.id === selectedSectionId) ?? null
  const longitudinalSeriesCount = longitudinalSeries.length
  const groups = longitudinal ? [longitudinalSeries] : dataset.sections.map(({ sourceSeries }) => sourceSeries)
  const namesBySlot = new Map((dataset.configuration?.definitions ?? []).map(({ slot }) => [
    slot, new Set(groups.flatMap((series) => series[slot]?.sourceLabel ? [series[slot].sourceLabel] : [])),
  ]))
  const sourceNames = [...namesBySlot.values()]
  const applySourceNames = () => {
    const configuration = dataset.configuration
    if (!configuration) return
    onDatasetConfigurationChange({
      ...configuration,
      definitions: configuration.definitions.map((definition) => {
        const names = namesBySlot.get(definition.slot)
        return names?.size === 1 ? { ...definition, name: [...names][0] } : definition
      }),
    })
  }
  const referenceScores = analyzeHydraulicProfileStationReferences(
    dataset.sections.flatMap(({ sourceSeries }) => sourceSeries),
    summaryRows,
    dataset.datasetsPerSection,
  )
  const bestReference = referenceScores[0] ?? null

  const updateDefinition = (
    slot: number,
    update: Partial<{ name: string; kind: HydraulicProfileLineKind }>,
  ) => {
    if (!dataset.configuration) return
    const definitions = dataset.configuration.definitions.map((definition) =>
      definition.slot === slot ? { ...definition, ...update } : definition,
    )
    let stationReferenceSlot = dataset.configuration.stationReferenceSlot
    if (update.kind === 'ground' && stationReferenceSlot == null) {
      stationReferenceSlot = slot
    } else if (update.kind && update.kind !== 'ground' && stationReferenceSlot === slot) {
      stationReferenceSlot = definitions.find(({ kind }) => kind === 'ground')?.slot ?? null
    }
    onDatasetConfigurationChange({
      ...dataset.configuration,
      definitions,
      stationReferenceSlot,
    })
  }

  const assignStationGround = (slot: number) => {
    if (!dataset.configuration) return
    onDatasetConfigurationChange(applyHydraulicProfileStationGround(
      dataset.configuration,
      slot,
    ))
  }

  const addDataset = () => {
    const count = (dataset.configuration?.datasetsPerSection ?? dataset.datasetsPerSection) + 1
    onDatasetConfigurationChange(
      resizeHydraulicProfileDatasetConfiguration(dataset.configuration, Math.max(1, count)),
    )
  }

  const removeDataset = (slot: number) => {
    const configuration = dataset.configuration
    if (!configuration || configuration.datasetsPerSection <= 1) return
    const definitions = configuration.definitions
      .filter((definition) => definition.slot !== slot)
      .map((definition, nextSlot) => ({ ...definition, slot: nextSlot }))
    const reference = configuration.stationReferenceSlot
    onDatasetConfigurationChange({
      datasetsPerSection: definitions.length,
      definitions,
      stationReferenceSlot: reference == null || reference === slot
        ? null
        : reference > slot
          ? reference - 1
          : reference,
    })
  }

  const applyPreset = (presetId: 'existing' | 'proposed') => {
    const preset = HYDRAULIC_PROFILE_PRESETS.find(({ id }) => id === presetId)!
    onConditionLabelChange(preset.conditionLabel)
    onDatasetConfigurationChange(createHydraulicProfilePresetConfiguration(presetId))
  }

  if (collapsed && !guided) {
    return (
      <aside className="sidebar left-sidebar is-collapsed">
        <nav className="project-workflow-rail" aria-label="Profile inputs">
          <button className="icon-button project-rail-expand" type="button" title="Expand profile inputs" aria-label="Expand profile inputs" onClick={onExpand}>
            <PanelLeftOpen size={18} />
          </button>
          {SECTIONS.map(({ key, label, icon: Icon }) => (
            <button className={`project-rail-tab${active === key ? ' active' : ''}`} type="button" title={label} aria-label={label} key={key} onClick={() => { setActive(key); onExpand() }}>
              <Icon size={17} />
            </button>
          ))}
        </nav>
      </aside>
    )
  }

  const controls = (
    <>
      <nav className="profile-input-tabs" role="tablist" aria-label="Hydraulic profile inputs">
        {sections.map(({ key, label, icon: Icon }) => (
          <button className={active === key ? 'active' : ''} type="button" role="tab" aria-selected={active === key} title={label} key={key} onClick={() => setActive(key)}>
            <Icon size={17} /><span>{guided && key === 'summary'
              ? longitudinal ? 'Summary (optional)' : 'Summary Table'
              : guided && (key === 'profile' || key === 'longitudinal') ? 'Profile Values' : label}</span>
          </button>
        ))}
      </nav>
      <div className="project-workflow-content profile-input-content">
        {active === 'scenario' ? (
          <div className="profile-input-stack">
            <label className="field"><span>Condition label</span><input aria-label="Condition label" placeholder="Optional" value={conditionLabel} onChange={(event) => onConditionLabelChange(event.currentTarget.value)} /></label>
            <div className="profile-input-header"><strong>Dataset preset</strong><small>Starting point in SMS column order</small></div>
            <div className="profile-preset-buttons" role="group" aria-label="Dataset preset">
              {HYDRAULIC_PROFILE_PRESETS.map((preset) => (
                <button
                  className={`button compact${matchesHydraulicProfilePreset(dataset.configuration, preset.id) ? ' active' : ' secondary'}`}
                  type="button"
                  aria-pressed={matchesHydraulicProfilePreset(dataset.configuration, preset.id)}
                  key={preset.id}
                  onClick={() => applyPreset(preset.id)}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <div className="profile-input-header">
              <strong>{longitudinal ? 'Longitudinal datasets' : 'Datasets per cross section'}</strong>
              <button className="button secondary compact" type="button" onClick={addDataset}><Plus size={14} /> Add dataset</button>
            </div>
            <div className="profile-scenario-dataset-list">
              {dataset.configuration?.definitions.map((definition) => (
                <div className="profile-scenario-dataset-row" key={definition.slot}>
                  <span>{definition.slot + 1}</span>
                  <input aria-label={`Scenario dataset ${definition.slot + 1} legend name`} value={definition.name} onChange={(event) => updateDefinition(definition.slot, { name: event.currentTarget.value })} />
                  <select aria-label={`Scenario dataset ${definition.slot + 1} type`} value={definition.kind} onChange={(event) => updateDefinition(definition.slot, { kind: event.currentTarget.value as HydraulicProfileLineKind })}><option value="ground">Ground</option><option value="wse">WSE</option><option value="other">Other</option></select>
                  <button className="icon-button danger" type="button" title="Remove dataset" aria-label={`Remove dataset ${definition.slot + 1}`} disabled={dataset.configuration!.datasetsPerSection <= 1} onClick={() => removeDataset(definition.slot)}><Trash2 size={14} /></button>
                </div>
              ))}
            </div>
            <div className={`profile-structure-status ${dataset.structureSource}`}>
              {longitudinal
                ? `${longitudinalSeriesCount} series read. Match each dataset to a series in the SMS output.`
                : dataset.inferredDatasetsPerSection != null && dataset.inferredDatasetsPerSection !== dataset.datasetsPerSection
                ? `The pasted data indicates ${dataset.inferredDatasetsPerSection} datasets per section, but ${dataset.datasetsPerSection} are configured. Add or remove datasets to match the paste.`
                : dataset.seriesCount > 0
                  ? `${dataset.seriesCount} profile series produce ${dataset.sections.length} cross sections with ${dataset.datasetsPerSection} datasets each.`
                  : `${dataset.datasetsPerSection} datasets are configured. Paste the Summary Table and Profile Values next.`}
            </div>
          </div>
        ) : null}
        {active === 'summary' ? (
          <HydraulicProfileTextField
            label="SMS Summary Table"
            inputKind="summary"
            value={summaryText}
            dropTitle="Add Summary Table .txt"
            dropTestId="summary-text-file-drop"
            status={(!guided || summaryRows.length > 0) && <div className="profile-parse-status"><Table2 size={16} /><span>{guided
              ? `${summaryRows.length} Summary Table stations read`
              : `${dataset.sections.filter((section) => section.station != null).length} station labels paired`}</span></div>}
            onChange={onSummaryTextChange}
          />
        ) : null}
        {active === 'profile' ? (
          <HydraulicProfileTextField
            label="SMS Profile Values"
            inputKind="cross-section-profiles"
            value={profileText}
            large
            dropTitle="Add Profile Values .txt"
            dropTestId="profile-text-file-drop"
            status={(!guided || !guided.inputIssues.values) && <div className="profile-parse-status"><ListPlus size={16} /><span>{dataset.seriesCount} series parsed · {dataset.sections.length} cross sections detected</span></div>}
            onChange={onProfileTextChange}
          />
        ) : null}
        {active === 'longitudinal' ? (
          <HydraulicProfileTextField
            label="Longitudinal SMS Profile Values"
            inputKind="longitudinal-profile"
            value={longitudinalProfileText}
            large
            dropTitle="Add Longitudinal Profile Values .txt"
            dropTestId="longitudinal-profile-text-file-drop"
            status={(!guided || !guided.inputIssues.values) && <div className="profile-parse-status"><TrendingUp size={16} /><span>{longitudinalSeriesCount} longitudinal series parsed</span></div>}
            onChange={onLongitudinalProfileTextChange}
          />
        ) : null}
        {active === 'review' ? (
          <div className="profile-input-stack">
            {!longitudinal && <label className="field"><span>Station</span><select aria-label="Profile station" value={selectedSectionId} onChange={(event) => onSelectedSectionChange(event.currentTarget.value)}><option value="">Choose a station</option>{dataset.sections.map((section) => <option value={section.id} key={section.id}>{section.stationLabel}</option>)}</select></label>}
            {longitudinal && <label className="field"><span>Initial station (ft)</span><input type="number" step="any" placeholder="Auto" value={guided.initialStation ?? ''} onChange={(event) => guided.onInitialStationChange(
              Number.isFinite(event.currentTarget.valueAsNumber) ? event.currentTarget.valueAsNumber : null,
            )} /></label>}
            {(longitudinal || selected) && dataset.configuration ? <>
              <div className="profile-input-header"><strong>Dataset definitions</strong>{!longitudinal && <small>Apply to every station</small>}</div>
              {guided && <p className="field-help">Verify dataset names and roles in SMS column order. For unnamed columns, copy names from the SMS plot legend. The 500-year and 2080 100-year curves can occur in either elevation order. Scenario presets fill names in column order for you to check.</p>}
              {sourceNames.some((names) => names.size === 1) && <button className="button secondary compact" type="button" onClick={applySourceNames}>Use names from SMS headers</button>}
              {sourceNames.some((names) => names.size > 1) && <p className="field-help" role="status">SMS names differ across stations in at least one column. Check the export uses the same dataset order at every station.</p>}
              {!longitudinal && <label className="field"><span title="Sections are sorted by this ground profile's thalweg and paired with Summary Table stations in station order.">Station-order ground</span><select aria-label="Station-order ground" value={dataset.configuration.stationReferenceSlot ?? ''} onChange={(event) => event.currentTarget.value === '' ? onDatasetConfigurationChange({ ...dataset.configuration!, stationReferenceSlot: null }) : assignStationGround(Number(event.currentTarget.value))}><option value="">{guided ? 'Choose the verified ground dataset' : dataset.mappingStatus.recommendedSlot == null ? 'Detect from profile minima' : `Detected Dataset ${dataset.mappingStatus.recommendedSlot + 1}`}</option>{dataset.configuration.definitions.map((definition) => {
                const score = referenceScores.find(({ slot }) => slot === definition.slot)
                return <option value={definition.slot} key={definition.slot}>{`Dataset ${definition.slot + 1}: ${definition.name}${score ? ` · lowest in ${score.lowestSectionCount}/${score.sectionCount}` : ''}`}</option>
              })}</select></label>}
              {!longitudinal && (!dataset.mappingStatus.ready || (guided && dataset.configuration.stationReferenceSlot == null)) && bestReference && dataset.mappingStatus.referenceSlot === bestReference.slot ? (
                <div className="profile-reference-suggestion">
                  <span>Dataset {bestReference.slot + 1} is lowest in {bestReference.lowestSectionCount} of {bestReference.sectionCount} sections. Verify that it is the station ground in SMS.</span>
                  <button className="button secondary compact" type="button" onClick={() => assignStationGround(bestReference.slot)}>Use Dataset {bestReference.slot + 1} as station ground</button>
                </div>
              ) : null}
              <div className="profile-definition-list">
                {dataset.configuration.definitions.map((definition) => (
                  <div className="profile-definition-row" key={definition.slot}>
                    <span>Dataset {definition.slot + 1}</span>
                    <input aria-label={`Dataset ${definition.slot + 1} legend name`} value={definition.name} onChange={(event) => updateDefinition(definition.slot, { name: event.currentTarget.value })} />
                    <select aria-label={`Dataset ${definition.slot + 1} type`} value={definition.kind} onChange={(event) => updateDefinition(definition.slot, { kind: event.currentTarget.value as HydraulicProfileLineKind })}><option value="ground">Ground</option><option value="wse">WSE</option><option value="other">Other</option></select>
                    {namesBySlot.get(definition.slot)?.size === 1 && <small>SMS header · {namesBySlot.get(definition.slot)?.values().next().value}</small>}
                    {selected && !longitudinal && <small>Min {seriesMinimum(selected.sourceSeries[definition.slot]?.elevations ?? [])} ft{bestReference?.slot === definition.slot ? ' · Suggested ground' : ''}</small>}
                  </div>
                ))}
              </div>
              {guided && !longitudinal && dataset.mappingStatus.ready && <details>
                <summary>Check station pairing</summary>
                <p>Sections are paired by thalweg order. Lower stations are downstream.</p>
                <ul>{dataset.sections.map((section) => <li key={section.id}>Source section {section.sourceIndex + 1} → {section.stationLabel}</li>)}</ul>
              </details>}
            </> : <div className="profile-empty-review">Paste profile values and define the datasets per section to review the lines.</div>}
          </div>
        ) : null}
      </div>
    </>
  )

  const reset = <button className="button ghost compact" type="button" onClick={onReset}><RotateCcw size={14} /> Reset profile</button>
  if (guided) return (
    <section className="profile-guide-card" aria-labelledby="profile-guide-title">
      <h2 id="profile-guide-title">{guided.step === 'review' ? 'Review SMS sources'
        : longitudinal ? 'Build a longitudinal profile' : 'Build station cross sections'}</h2>
      <p>{guided.step === 'review' ? 'Check dataset names and roles against SMS. Confirm English units before opening the figure.'
        : longitudinal ? 'Add Profile Values from an Observation arc along the channel. A Summary Table is optional for station markers.'
          : 'Add the SMS Summary Table and Profile Values from arcs across the channel, in either order.'}</p>
      {controls}
      <footer className="profile-guide-footer">
        {issue && <p role="status">{issue}</p>}
        <div className="profile-guide-actions">
          {guided.step === 'review' && <button type="button" className="button secondary" onClick={guided.onInputs}>Back to inputs</button>}
          <button type="button" className="button primary" disabled={Boolean(issue) && !nextInput} onClick={nextInput ? () => setActive(nextInput) : guided.onNext}>
            {nextInput === 'summary' ? 'Open Summary Table' : nextInput === 'profile' ? 'Open Profile Values'
              : guided.step === 'inputs' ? 'Review SMS sources' : 'Confirm source & open figure'}
          </button>
          {guided.onCancelEdit ? <button type="button" className="button ghost" onClick={guided.onCancelEdit}>Return to Export Collection</button>
            : (summaryText || profileText || longitudinalProfileText) && reset}
        </div>
      </footer>
    </section>
  )

  return (
    <aside className={`sidebar left-sidebar${mobileOpen ? ' is-mobile-open' : ''}`}>
      <div className="sidebar-heading project-sidebar-heading">
        <div><span className="eyebrow">Inputs</span><h2>Profile data</h2></div>
        <div className="sidebar-heading-actions">
          <button className="icon-button desktop-collapse" type="button" title="Collapse profile inputs" aria-label="Collapse profile inputs" onClick={onCollapse}><PanelLeftClose size={18} /></button>
          <button className="icon-button mobile-close" type="button" title="Close profile inputs" aria-label="Close profile inputs" onClick={onMobileClose}><X size={18} /></button>
        </div>
      </div>
      {controls}
      <div className="project-workflow-footer">{reset}</div>
    </aside>
  )
}
