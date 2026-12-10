import { ControlSection } from '../../components/ControlSection'
import { PageOrientationControl } from '../../components/settings/PageOrientationControl'
import type { ChartLayoutSettings } from '../../core/types'

type Orientation = ChartLayoutSettings['orientation']

type Props = {
  orientation: Orientation
  zoom: number
  onOrientationChange(value: Orientation): void
  onZoomChange(value: number): void
}

export function ChartViewPanel({ orientation, zoom, onOrientationChange, onZoomChange }: Props) {
  return (
    <ControlSection>
      <PageOrientationControl orientation={orientation} onChange={onOrientationChange} />
      <label className="range-field">
        <span>Preview zoom <output>{zoom.toFixed(2)}×</output></span>
        <input type="range" aria-label="Preview zoom" min="0.5" max="3" step="0.05" value={zoom}
          onChange={(event) => onZoomChange(event.currentTarget.valueAsNumber)} />
      </label>
      <button type="button" className="button secondary compact" onClick={() => onZoomChange(1)}>
        Fit preview
      </button>
      <p className="field-help">Preview zoom is for on-screen inspection.</p>
    </ControlSection>
  )
}
