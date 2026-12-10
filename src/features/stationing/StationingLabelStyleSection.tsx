import { FigureTextFields } from '../../components/settings/FigureTextFields'
import { createDefaultFigureSettings } from '../../core/defaults'
import type { CenterlineStationingSettings } from '../../core/types'
import { StationingSectionHeading, StationingToggle } from './stationingControls'
import { stationingNumberValue } from './stationingValues'

type Props = {
  settings: CenterlineStationingSettings
  onChange(patch: Partial<CenterlineStationingSettings>): void
}

export function StationingLabelStyleSection({ settings, onChange }: Props) {
  return (
    <>
      <StationingSectionHeading>Labels</StationingSectionHeading>
      <FigureTextFields prefix="Label" minimumSize={6}
        style={{
          family: settings.labelFontFamily ?? 'Arial', weight: settings.labelFontWeight ?? 600,
          size: settings.labelFontSize, color: settings.labelColor,
        }}
        onChange={({ family, weight, size, color }) => onChange({
          labelFontFamily: family ?? settings.labelFontFamily,
          labelFontWeight: weight ?? settings.labelFontWeight,
          labelFontSize: size ?? settings.labelFontSize,
          labelColor: color ?? settings.labelColor,
        })}
        onReset={() => {
          const { labelFontSize, labelColor } = createDefaultFigureSettings().centerlineStationing
          onChange({ labelFontFamily: undefined, labelFontWeight: undefined, labelFontSize, labelColor })
        }}
      />
      <div className="field-grid two">
        <label className="field">
          <span>Side</span>
          <select
            value={settings.labelSide}
            onChange={(event) =>
              onChange({
                labelSide: event.target
                  .value as CenterlineStationingSettings['labelSide'],
              })
            }
          >
            <option value="auto">Auto avoid overlap</option>
            <option value="alternate">Alternate</option>
            <option value="left">Left</option>
            <option value="right">Right</option>
          </select>
        </label>
        <label className="field">
          <span>Orientation</span>
          <select
            value={settings.labelOrientation}
            onChange={(event) =>
              onChange({
                labelOrientation: event.target
                  .value as CenterlineStationingSettings['labelOrientation'],
              })
            }
          >
            <option value="horizontal">Horizontal</option>
            <option value="aligned">Along centerline</option>
          </select>
        </label>
      </div>
      <div className="field-grid two">
        <label className="field">
          <span>
            Offset <small>px</small>
          </span>
          <input
            type="number"
            min="0"
            max="160"
            value={settings.labelOffset}
            onChange={(event) =>
              onChange({
                labelOffset: stationingNumberValue(
                  event.target.value,
                  settings.labelOffset,
                ),
              })
            }
          />
        </label>
        <label className="field">
          <span>Decimals</span>
          <select
            value={settings.decimalPlaces}
            onChange={(event) =>
              onChange({
                decimalPlaces: Number(
                  event.target.value,
                ) as CenterlineStationingSettings['decimalPlaces'],
              })
            }
          >
            <option value="0">None</option>
            <option value="1">One</option>
            <option value="2">Two</option>
          </select>
        </label>
      </div>
      <label className="field">
        <span>Prefix</span>
        <input
          type="text"
          value={settings.prefix}
          placeholder="Optional"
          onChange={(event) => onChange({ prefix: event.target.value })}
        />
      </label>
      <StationingToggle
        label="White text halo"
        checked={settings.labelHalo}
        onChange={(labelHalo) => onChange({ labelHalo })}
      />

    </>
  )
}