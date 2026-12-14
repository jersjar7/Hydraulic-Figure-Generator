import { useId, useState } from 'react'
import { formatStation } from '../../core/centerlineStationing'
import { strokeRangeFitsCenterline } from '../../core/stationing/centerlineStrokeRange'
import type { CenterlineCandidate, CenterlineStrokeRange, MapOverlay } from '../../core/types'
import type { CenterlineStationingSourceEntry } from '../stationing/useCenterlineStationingSource'

export type PlanViewStrokeRangeControls = {
  candidates: CenterlineCandidate[]
  entries: CenterlineStationingSourceEntry[]
  onChange(id: string, range?: CenterlineStrokeRange): void
  onOpenStationing(): void
}

function stationValue(text: string) {
  const value = text.trim()
  const station = /^(-?)(\d+)\+(\d{1,2}(?:\.\d+)?)$/.exec(value)
  if (station) return (station[1] ? -1 : 1) * (Number(station[2]) * 100 + Number(station[3]))
  return /^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value) ? Number(value) : NaN
}

function stationText(value: number) {
  return formatStation(value, 3).replace(/\.?0+$/, '')
}

function RangeFields({
  candidate, entry, baseWidth, onChange,
}: {
  candidate: CenterlineCandidate
  entry: CenterlineStationingSourceEntry
  baseWidth: number
  onChange: PlanViewStrokeRangeControls['onChange']
}) {
  const saved = entry.strokeRange
  const [from, setFrom] = useState(saved ? stationText(saved.startStation) : '')
  const [to, setTo] = useState(saved ? stationText(saved.endStation) : '')
  const [width, setWidth] = useState(String(saved?.width ?? baseWidth * 2))
  const hint = useId()
  const firstStation = stationValue(from)
  const secondStation = stationValue(to)
  const range = {
    startStation: Math.min(firstStation, secondStation),
    endStation: Math.max(firstStation, secondStation),
    width: Number(width),
  }
  const valid = strokeRangeFitsCenterline(range, entry.startStation, candidate.lengthFeet)
  const changed = !saved || saved.startStation !== range.startStation || saved.endStation !== range.endStation
    || saved.width !== range.width
  const minimum = stationText(entry.startStation)
  const maximum = stationText(entry.startStation + candidate.lengthFeet)
  return (
    <form className="overlay-stroke-form" onSubmit={(event) => {
      event.preventDefault()
      if (valid && changed) onChange(entry.centerlineId, range)
    }}>
      <p className="field-help" id={hint}>Stations {minimum} to {maximum}. The rest uses the layer width.</p>
      <div className="overlay-stroke-stations">
        <label className="field"><span>From station</span>
          <input value={from} placeholder="12+50" aria-describedby={hint}
            onChange={(event) => setFrom(event.currentTarget.value)} />
        </label>
        <label className="field"><span>To station</span>
          <input value={to} placeholder="14+25" aria-describedby={hint}
            onChange={(event) => setTo(event.currentTarget.value)} />
        </label>
      </div>
      <label className="field"><span>Range width (px)</span>
        <input type="number" step="any" value={width} onChange={(event) => setWidth(event.currentTarget.value)} />
      </label>
      {from.trim() && to.trim() && !valid && <p className="field-help" role="status">
        Enter two different stations on the alignment and a positive width.
      </p>}
      <div className="overlay-stroke-actions">
        <button type="submit" className="button secondary compact" disabled={!valid || !changed}>Apply range</button>
        {saved && <button type="button" className="button ghost compact" onClick={() => onChange(entry.centerlineId)}>
          Clear range
        </button>}
      </div>
    </form>
  )
}

export function PlanViewOverlayStrokeRange({
  overlay, controls,
}: { overlay: MapOverlay; controls: PlanViewStrokeRangeControls }) {
  const [selectedId, setSelectedId] = useState('')
  const candidates = controls.candidates.filter(({ overlayId }) => overlayId === overlay.id)
  if (!candidates.length) return null
  const stationed = candidates.flatMap((candidate) => {
    const entry = controls.entries.find(({ centerlineId }) => centerlineId === candidate.id)
    return entry ? [{ candidate, entry }] : []
  })
  const selected = stationed.find(({ candidate }) => candidate.id === selectedId) ?? stationed[0]
  const range = selected?.entry.strokeRange
  return <details className="overlay-stroke-range">
    <summary aria-label={`Station range override for ${overlay.name}`}>
      Station range override{stationed.some(({ entry }) => entry.strokeRange) ? ' · Applied' : ''}
    </summary>
    {!selected ? <>
      <p className="field-help">Select the alignment in Stationing and set its starting station and direction.</p>
      <button type="button" className="button secondary compact" onClick={controls.onOpenStationing}>Open Stationing</button>
    </> : <>
      {stationed.length > 1 && <label className="field"><span>Stationed line</span>
        <select value={selected.candidate.id} onChange={(event) => setSelectedId(event.currentTarget.value)}>
          {stationed.map(({ candidate }) => <option key={candidate.id} value={candidate.id}>
            Feature {candidate.featureIndex + 1}, part {candidate.partIndex + 1}
          </option>)}
        </select>
      </label>}
      <RangeFields key={`${selected.candidate.id}:${range?.startStation}:${range?.endStation}:${range?.width}`}
        candidate={selected.candidate} entry={selected.entry} baseWidth={overlay.width} onChange={controls.onChange} />
    </>}
  </details>
}
