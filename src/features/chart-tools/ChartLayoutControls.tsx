import type {
  ChartLayoutSettings,
  ChartLegendSettings,
} from '../../core/contracts/chartStyle'
import { CompactFieldGrid } from '../../components/settings/CompactFieldGrid'
import type { ReactNode } from 'react'
import { Toggle } from '../../components/settings/Toggle'
import { ChartNumberInput } from '../../components/settings/ChartNumberInput'

type Props = {
  layout: ChartLayoutSettings
  legend: ChartLegendSettings
  legendTextControls?: ReactNode
  onLayoutChange(value: ChartLayoutSettings): void
  onLegendChange(value: ChartLegendSettings): void
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="field"><span>{label}</span>{children}</label>
}

export function ChartLayoutControls({
  layout,
  legend,
  legendTextControls,
  onLayoutChange,
  onLegendChange,
}: Props) {
  return (
    <div className="chart-tool-stack">
      <Field label="Figure title">
        <textarea
          rows={2}
          value={layout.title}
          onChange={(event) => onLayoutChange({ ...layout, title: event.currentTarget.value })}
        />
      </Field>
      <Toggle
        label="Legend"
        checked={legend.visible}
        onChange={(visible) => onLegendChange({ ...legend, visible })}
      />
      {legend.visible ? (
        <>
          {legendTextControls}
          <Field label="Legend position">
            <select
              value={legend.placement ? 'custom' : legend.position}
              onChange={(event) => onLegendChange({
                ...legend,
                position: event.currentTarget.value as ChartLegendSettings['position'],
                placement: undefined,
              })}
            >
              <option value="top-left">Top left</option>
              <option value="top-right">Top right</option>
              <option value="bottom-left">Bottom left</option>
              <option value="bottom-right">Bottom right</option>
              {legend.placement && <option value="custom" disabled>Custom</option>}
            </select>
          </Field>
          <p className="field-help">With Select active, drag the legend on the figure or choose a corner here.</p>
          <CompactFieldGrid>
            <Field label="Legend fill">
              <input
                type="color"
                value={legend.backgroundColor}
                onChange={(event) => onLegendChange({ ...legend, backgroundColor: event.currentTarget.value })}
              />
            </Field>
            <Field label="Legend border">
              <input
                type="color"
                value={legend.borderColor}
                onChange={(event) => onLegendChange({ ...legend, borderColor: event.currentTarget.value })}
              />
            </Field>
            <Field label="Fill opacity">
              <ChartNumberInput
                min={0}
                max={1}
                value={legend.backgroundOpacity}
                onValueChange={(backgroundOpacity) => onLegendChange({ ...legend, backgroundOpacity })}
              />
            </Field>
          </CompactFieldGrid>
        </>
      ) : null}
    </div>
  )
}
