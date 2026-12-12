import { Toggle } from '../../components/settings/Toggle'
import type { LongitudinalStationingSettings } from '../../core/types'
import { ChartNumberInput } from '../../components/settings/ChartNumberInput'

type Props = {
  settings: LongitudinalStationingSettings
  onChange(settings: LongitudinalStationingSettings): void
}

export function LongitudinalStationingControls({ settings, onChange }: Props) {
  const update = <Key extends keyof LongitudinalStationingSettings>(
    key: Key,
    value: LongitudinalStationingSettings[Key],
  ) => onChange({ ...settings, [key]: value })

  return (
    <>
      <label className="field">
        <span>Initial station (ft)</span>
        <ChartNumberInput
          allowBlank
          value={settings.initialStation}
          placeholder="Auto from Summary Table"
          onValueChange={(value) => update('initialStation', value)}
        />
      </label>
      <Toggle
        label="Cross-section lines and labels"
        checked={settings.showCrossSectionMarkers}
        onChange={(value) => update('showCrossSectionMarkers', value)}
      />
      <label className="field">
        <span>Station-label placement</span>
        <select
          disabled={!settings.showCrossSectionMarkers}
          value={settings.labelPlacement}
          onChange={(event) => update(
            'labelPlacement',
            event.currentTarget.value as LongitudinalStationingSettings['labelPlacement'],
          )}
        >
          <option value="auto">Automatic</option>
          <option value="top">Top</option>
          <option value="bottom">Bottom</option>
        </select>
      </label>
      <Toggle
        label="Prevent station-label overlap"
        checked={settings.avoidLabelOverlap}
        disabled={!settings.showCrossSectionMarkers}
        onChange={(value) => update('avoidLabelOverlap', value)}
      />
      <Toggle
        label="Stagger labels left/right"
        checked={settings.staggerLabels}
        disabled={!settings.showCrossSectionMarkers}
        onChange={(value) => update('staggerLabels', value)}
      />
      {Object.keys(settings.labelPositions).length > 0 ? (
        <button
          className="button secondary full"
          type="button"
          disabled={!settings.showCrossSectionMarkers}
          onClick={() => update('labelPositions', {})}
        >
          Reset moved labels
        </button>
      ) : null}
    </>
  )
}
