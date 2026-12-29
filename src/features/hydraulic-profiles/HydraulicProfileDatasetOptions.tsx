import { Plus } from 'lucide-react'
import { ChartNumberInput } from '../../components/settings/ChartNumberInput'
import { applyHydraulicProfileStationGround } from '../../core/hydraulic-profiles/applyHydraulicProfileMapping'
import { resizeHydraulicProfileDatasetConfiguration } from '../../core/hydraulic-profiles/buildHydraulicProfileDataset'
import type {
  HydraulicProfileDataset, HydraulicProfileDatasetConfiguration, HydraulicProfileLineKind,
  HydraulicProfileView, SmsProfileSeries,
} from '../../core/types'

type Props = {
  view: HydraulicProfileView
  configuration: HydraulicProfileDatasetConfiguration
  dataset: HydraulicProfileDataset
  longitudinalSeries: SmsProfileSeries[]
  conditionLabel: string
  initialStation: number | null
  selectedSectionId: string
  onConditionLabelChange(value: string): void
  onInitialStationChange(value: number | null): void
  onSelectedSectionChange(id: string): void
  onDatasetConfigurationChange(configuration: HydraulicProfileDatasetConfiguration): void
}

export function HydraulicProfileDatasetOptions({
  view, configuration, dataset, longitudinalSeries, conditionLabel, initialStation, selectedSectionId,
  onConditionLabelChange, onInitialStationChange, onSelectedSectionChange, onDatasetConfigurationChange,
}: Props) {
  const longitudinal = view === 'longitudinal'
  const definitions = configuration.definitions.toSorted((left, right) => left.slot - right.slot)
  const groups = longitudinal ? [longitudinalSeries] : dataset.sections.map(({ sourceSeries }) => sourceSeries)
  const namesBySlot = definitions.map(({ slot }) =>
    new Set(groups.flatMap((series) => series[slot]?.sourceLabel ? [series[slot].sourceLabel] : [])),
  )
  const suggestedGround = dataset.mappingStatus.recommendedSlot
  const updateDefinition = (slot: number, change: Partial<{ name: string; kind: HydraulicProfileLineKind }>) => {
    onDatasetConfigurationChange({
      ...configuration,
      definitions: definitions.map((definition) => definition.slot === slot ? { ...definition, ...change } : definition),
      stationReferenceSlot: change.kind && change.kind !== 'ground' && configuration.stationReferenceSlot === slot
        ? null : configuration.stationReferenceSlot,
    })
  }
  const resize = (count: number) => onDatasetConfigurationChange(resizeHydraulicProfileDatasetConfiguration(configuration, count))
  const remove = (slot: number) => {
    const remaining = definitions.filter((definition) => definition.slot !== slot)
      .map((definition, nextSlot) => ({ ...definition, slot: nextSlot }))
    const reference = configuration.stationReferenceSlot
    onDatasetConfigurationChange({
      definitions: remaining, datasetsPerSection: remaining.length,
      stationReferenceSlot: reference === slot || reference == null ? null : reference > slot ? reference - 1 : reference,
    })
  }
  return <details className="profile-optional-input">
    <summary>Dataset options</summary>
    <div className="profile-input-stack profile-review">
      <div className="profile-review-fields">
        <label className="field"><span>Condition label</span>
          <input value={conditionLabel} onChange={(event) => onConditionLabelChange(event.currentTarget.value)} />
        </label>
        {longitudinal && <label className="field"><span>Initial station (ft)</span>
          <ChartNumberInput allowBlank value={initialStation} placeholder="Auto" onValueChange={onInitialStationChange} />
        </label>}
      </div>
      <p className="field-help">List the datasets in the order shown in the SMS plot legend.</p>
      {namesBySlot.some((names) => names.size > 1) && <p className="field-help" role="status">
        SMS names differ across stations. Check that the export uses the same dataset order at every station.
      </p>}
      {namesBySlot.some((names) => names.size === 1) && <div>
        <button type="button" className="button secondary compact" onClick={() => onDatasetConfigurationChange({
          ...configuration, definitions: definitions.map((definition) => {
            const names = namesBySlot[definition.slot]
            return names.size === 1 ? { ...definition, name: [...names][0] } : definition
          }),
        })}>Use names from SMS headers</button>
      </div>}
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
            {namesBySlot[definition.slot].size === 1 && <small>SMS header · {[...namesBySlot[definition.slot]][0]}</small>}
          </div>
        ))}
      </div>
      <div className="profile-review-fields">
        <div><button type="button" className="button secondary compact" onClick={() => resize(definitions.length + 1)}>
          <Plus size={14} /> Add dataset
        </button></div>
        {definitions.length > 1 && <label className="field"><span>Remove dataset</span>
          <select value="" onChange={(event) => { if (event.currentTarget.value !== '') remove(Number(event.currentTarget.value)) }}>
            <option value="">Choose a column</option>
            {definitions.map(({ slot, name }) => <option key={slot} value={slot}>{`Dataset ${slot + 1} · ${name}`}</option>)}
          </select>
        </label>}
      </div>
      {longitudinal && longitudinalSeries.length > 0 && longitudinalSeries.length !== definitions.length && <div>
        <button type="button" className="button secondary compact"
          onClick={() => resize(longitudinalSeries.length)}>Match imported series count</button>
      </div>}
      {!longitudinal && <>
        <label className="field"><span>Station-order ground</span>
          <select value={configuration.stationReferenceSlot ?? ''} onChange={(event) => onDatasetConfigurationChange(
            event.currentTarget.value === '' ? { ...configuration, stationReferenceSlot: null }
              : applyHydraulicProfileStationGround(configuration, Number(event.currentTarget.value)),
          )}>
            <option value="">Use the ground dataset in the preset</option>
            {definitions.map(({ slot, name }) => <option key={slot} value={slot}>{`Dataset ${slot + 1} · ${name}`}</option>)}
          </select>
        </label>
        {configuration.stationReferenceSlot == null && suggestedGround != null && suggestedGround < definitions.length
          && definitions[suggestedGround].kind !== 'ground' && <div>
          <button type="button" className="button secondary compact"
            onClick={() => onDatasetConfigurationChange(applyHydraulicProfileStationGround(configuration, suggestedGround))}>
            Use Dataset {suggestedGround + 1} as station ground
          </button>
        </div>}
        {dataset.sections.length > 0 && <label className="field"><span>Profile station</span>
          <select value={selectedSectionId} onChange={(event) => onSelectedSectionChange(event.currentTarget.value)}>
            <option value="">Choose a station</option>
            {dataset.sections.map((section) => <option key={section.id} value={section.id}>{section.stationLabel}</option>)}
          </select>
        </label>}
        {dataset.mappingStatus.ready && <details>
          <summary>Station pairing</summary>
          <ul>{dataset.sections.map((section) => <li key={section.id}>Source section {section.sourceIndex + 1} → {section.stationLabel}</li>)}</ul>
        </details>}
      </>}
    </div>
  </details>
}
