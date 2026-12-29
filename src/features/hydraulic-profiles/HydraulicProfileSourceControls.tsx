import type {
  HydraulicProfileDataset, HydraulicProfileDatasetConfiguration, HydraulicProfileLineKind,
  HydraulicProfileSection, SmsSummaryRow,
} from '../../core/types'
import { resizeHydraulicProfileDatasetConfiguration } from '../../core/hydraulic-profiles/buildHydraulicProfileDataset'
import { formatHydraulicStation } from '../../core/hydraulic-profiles/smsClipboard'

export function HydraulicProfileSourceControls({ configuration, dataset, section, summaryRows, stationOverride, onConfigurationChange, onStationChange }: {
  configuration: HydraulicProfileDatasetConfiguration | null
  dataset?: HydraulicProfileDataset
  section: HydraulicProfileSection | null
  summaryRows: SmsSummaryRow[]
  stationOverride?: number | null
  onConfigurationChange(configuration: HydraulicProfileDatasetConfiguration): void
  onStationChange(value?: number | null): void
}) {
  if (!configuration) return null
  const groupingOptions = dataset && Array.from({ length: dataset.seriesCount }, (_, index) => index + 1)
    .filter((count) => dataset.seriesCount % count === 0)
  const reference = dataset?.mappingStatus.referenceSlot
  const automaticStation = section?.automaticStation === undefined ? section?.station : section.automaticStation
  return <>
    {dataset && section && summaryRows.length > 0 && <label className="field">
      <span>Station for this section</span>
      <select value={stationOverride === undefined ? 'auto' : stationOverride ?? ''}
        onChange={(event) => {
          const value = event.currentTarget.value
          onStationChange(value === 'auto' ? undefined : value === '' ? null : Number(value))
        }}>
        <option value="auto">{automaticStation == null ? 'Automatic (section number)' : `Automatic (${formatHydraulicStation(automaticStation)})`}</option>
        <option value="">Unassigned</option>
        {[...new Set(summaryRows.map(({ station }) => station))].sort((a, b) => a - b).map((station) =>
          <option key={station} value={station}>{formatHydraulicStation(station)}</option>)}
      </select>
    </label>}
    {dataset && summaryRows.length > 0 && <label className="field">
      <span>Station-order curve</span>
      <select value={configuration.stationReferenceSlot ?? ''} onChange={(event) => onConfigurationChange({
        ...configuration, stationReferenceSlot: event.currentTarget.value === '' ? null : Number(event.currentTarget.value),
      })}>
        <option value="">{reference == null || configuration.stationReferenceSlot != null ? 'Automatic' : `Automatic (Dataset ${reference + 1})`}</option>
        {configuration.definitions.map(({ slot, name }) => <option key={slot} value={slot}>{`Dataset ${slot + 1} · ${name}`}</option>)}
      </select>
    </label>}
    <details className="profile-optional-input">
      <summary>Dataset roles and grouping</summary>
      {groupingOptions && groupingOptions.length > 1 && <label className="field">
        <span>Curves per section</span>
        <select value={configuration.datasetsPerSection} onChange={(event) => onConfigurationChange(
          resizeHydraulicProfileDatasetConfiguration(configuration, Number(event.currentTarget.value)),
        )}>
          {groupingOptions.map((count) => <option key={count} value={count}>{count}</option>)}
        </select>
      </label>}
      {configuration.definitions.map(({ slot, name, kind }) => <label className="field" key={slot}>
        <span>{name} role</span>
        <select value={kind} onChange={(event) => {
          const role = event.currentTarget.value as HydraulicProfileLineKind
          onConfigurationChange({
            ...configuration,
            definitions: configuration.definitions.map((definition) => definition.slot === slot ? { ...definition, kind: role } : definition),
          })
        }}>
          <option value="other">Unclassified</option>
          <option value="ground">Ground</option>
          <option value="wse">WSE</option>
        </select>
      </label>)}
    </details>
  </>
}
