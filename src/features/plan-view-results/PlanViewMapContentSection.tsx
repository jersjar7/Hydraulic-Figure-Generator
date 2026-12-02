import { Layers3 } from 'lucide-react'
import type { PlanViewOutputOption } from '../../core/types'
import { scalarResultMetadata } from '../../core/hydraulics/scalarResultMetadata'
import { Toggle } from '../../components/settings/Toggle'

type Props = {
  resultParameter: string
  resultOptions: PlanViewOutputOption[]
  waitingForDatasets: boolean
  showOverlays: boolean
  onResultParameterChange(paramName: string): void
  onShowOverlaysChange(visible: boolean): void
}

export function PlanViewMapContentSection({
  resultParameter,
  resultOptions,
  waitingForDatasets,
  showOverlays,
  onResultParameterChange,
  onShowOverlaysChange,
}: Props) {
  const geometry = resultOptions.filter((option) => !option.runDependent)
  const hydraulic = resultOptions.filter((option) => option.runDependent)
  return (
    <section className="workflow-block plan-view-map-content">
      <div className="block-title">
        <Layers3 size={17} aria-hidden="true" />
        <span>Map content</span>
      </div>
      <label className="field">
        <span>Result parameter</span>
        <select
          aria-label="Map content"
          value={resultParameter}
          disabled={resultOptions.length === 0}
          onChange={(event) =>
            onResultParameterChange(event.currentTarget.value)
          }
        >
          {waitingForDatasets && (
            <option value={resultParameter} disabled>
              {scalarResultMetadata(resultParameter).label} (waiting for datasets H5)
            </option>
          )}
          {resultOptions.length === 0 && !waitingForDatasets ? (
            <option value="">Add scenario geometry</option>
          ) : (
            <>
              {geometry.length > 0 ? (
                <optgroup label="Geometry">
                  {geometry.map((option) => (
                    <option value={option.paramName} key={option.paramName}>
                      {option.label}
                    </option>
                  ))}
                </optgroup>
              ) : null}
              {hydraulic.length > 0 ? (
                <optgroup label="Hydraulic results">
                  {hydraulic.map((option) => (
                    <option value={option.paramName} key={option.paramName}>
                      {option.label}{option.units ? ` (${option.units})` : ''}
                    </option>
                  ))}
                </optgroup>
              ) : null}
            </>
          )}
        </select>
      </label>
      <Toggle
        label="Shapefile overlays"
        checked={showOverlays}
        onChange={onShowOverlaysChange}
      />
    </section>
  )
}
