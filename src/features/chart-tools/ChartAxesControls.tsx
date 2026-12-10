import type { ChartAxesSettings } from '../../core/contracts/chartStyle'
import { CompactFieldGrid } from '../../components/settings/CompactFieldGrid'
import { Toggle } from '../../components/settings/Toggle'
import { ChartNumberInput } from '../../components/settings/ChartNumberInput'

type Props = {
  axes: ChartAxesSettings
  showTextControls?: boolean
  onChange(value: ChartAxesSettings): void
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="field"><span>{label}</span>{children}</label>
}

export function ChartAxesControls({ axes, showTextControls = true, onChange }: Props) {
  return (
    <div className="chart-tool-stack">
      <CompactFieldGrid>
        <Field label="X-axis label">
          <input value={axes.xLabel} onChange={(event) => onChange({ ...axes, xLabel: event.currentTarget.value })} />
        </Field>
        <Field label="Y-axis label">
          <input value={axes.yLabel} onChange={(event) => onChange({ ...axes, yLabel: event.currentTarget.value })} />
        </Field>
      </CompactFieldGrid>
      {axes.xMinimum !== undefined && <CompactFieldGrid>
        <Field label="X minimum">
          <ChartNumberInput aria-label="X minimum" allowBlank placeholder="Auto" value={axes.xMinimum} onValueChange={(xMinimum) => onChange({ ...axes, xMinimum })} />
        </Field>
        <Field label="X maximum">
          <ChartNumberInput aria-label="X maximum" allowBlank placeholder="Auto" value={axes.xMaximum ?? null} onValueChange={(xMaximum) => onChange({ ...axes, xMaximum })} />
        </Field>
      </CompactFieldGrid>}
      {axes.xMinimum != null && axes.xMaximum != null && axes.xMinimum >= axes.xMaximum && (
        <p className="field-help" role="status">X maximum must exceed X minimum. Showing the automatic range.</p>
      )}
      <CompactFieldGrid>
        <Field label="Y minimum">
          <ChartNumberInput aria-label="Y minimum" allowBlank placeholder="Auto" value={axes.yMinimum} onValueChange={(yMinimum) => onChange({ ...axes, yMinimum })} />
        </Field>
        <Field label="Y maximum">
          <ChartNumberInput aria-label="Y maximum" allowBlank placeholder="Auto" value={axes.yMaximum} onValueChange={(yMaximum) => onChange({ ...axes, yMaximum })} />
        </Field>
      </CompactFieldGrid>
      <Toggle label="Grid" checked={axes.showGrid} onChange={(showGrid) => onChange({ ...axes, showGrid })} />
      <CompactFieldGrid>
        <Field label="Horizontal spacing">
          <ChartNumberInput aria-label="Horizontal grid spacing" allowBlank positive placeholder="Auto" value={axes.xGridSpacing} onValueChange={(xGridSpacing) => onChange({ ...axes, xGridSpacing })} />
        </Field>
        <Field label="Vertical spacing">
          <ChartNumberInput aria-label="Vertical grid spacing" allowBlank positive placeholder="Auto" value={axes.yGridSpacing} onValueChange={(yGridSpacing) => onChange({ ...axes, yGridSpacing })} />
        </Field>
      </CompactFieldGrid>
      <CompactFieldGrid>
        {showTextControls && <>
          <Field label="Text size">
            <input type="number" min="8" max="40" value={axes.fontSize} onChange={(event) => onChange({ ...axes, fontSize: Math.min(40, Math.max(8, Number(event.currentTarget.value) || 8)) })} />
          </Field>
          <Field label="Text color">
            <input type="color" value={axes.textColor} onChange={(event) => onChange({ ...axes, textColor: event.currentTarget.value })} />
          </Field>
        </>}
        <Field label="Grid color">
          <input type="color" value={axes.gridColor} onChange={(event) => onChange({ ...axes, gridColor: event.currentTarget.value })} />
        </Field>
        <Field label="Plot fill">
          <input type="color" value={axes.plotBackgroundColor} onChange={(event) => onChange({ ...axes, plotBackgroundColor: event.currentTarget.value })} />
        </Field>
        <Field label="Frame color">
          <input type="color" value={axes.frameColor} onChange={(event) => onChange({ ...axes, frameColor: event.currentTarget.value })} />
        </Field>
        <Field label="Frame width">
          <ChartNumberInput min={0.5} max={8} value={axes.frameWidth} onValueChange={(frameWidth) => onChange({ ...axes, frameWidth })} />
        </Field>
      </CompactFieldGrid>
    </div>
  )
}
