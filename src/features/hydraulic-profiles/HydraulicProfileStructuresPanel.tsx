import { Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { chartLineDash, chartLinePattern } from '../../core/chartStyle'
import { ChartNumberInput } from '../../components/settings/ChartNumberInput'
import type {
  HydraulicCrossSectionCulvert,
  HydraulicCulvertKind,
  HydraulicLongitudinalCulvert,
  HydraulicLongitudinalScene,
  HydraulicProfileSection,
  HydraulicProfileView,
} from '../../core/types'
import {
  createDefaultCrossSectionCulvert,
  createDefaultLongitudinalCulvert,
} from './hydraulicProfileCulverts'

type Props = {
  view: HydraulicProfileView
  section: HydraulicProfileSection | null
  longitudinalScene: HydraulicLongitudinalScene | null
  crossSectionCulvert: HydraulicCrossSectionCulvert | null
  longitudinalCulverts: HydraulicLongitudinalCulvert[]
  onCrossSectionCulvertChange(culvert: HydraulicCrossSectionCulvert | null): void
  onLongitudinalCulvertsChange(culverts: HydraulicLongitudinalCulvert[]): void
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="field"><span>{label}</span>{children}</label>
}

export function HydraulicProfileStructuresPanel({
  view,
  section,
  longitudinalScene,
  crossSectionCulvert,
  longitudinalCulverts,
  onCrossSectionCulvertChange,
  onLongitudinalCulvertsChange,
}: Props) {
  const [selectedId, setSelectedId] = useState('')
  useEffect(() => {
    if (!longitudinalCulverts.some(({ id }) => id === selectedId)) {
      setSelectedId(longitudinalCulverts[0]?.id ?? '')
    }
  }, [longitudinalCulverts, selectedId])
  const selected = longitudinalCulverts.find(({ id }) => id === selectedId) ?? null
  const updateCross = (update: Partial<HydraulicCrossSectionCulvert>) => {
    if (crossSectionCulvert) onCrossSectionCulvertChange({ ...crossSectionCulvert, ...update })
  }
  const updateLongitudinal = (update: Partial<HydraulicLongitudinalCulvert>) => {
    if (!selected) return
    onLongitudinalCulvertsChange(longitudinalCulverts.map((culvert) =>
      culvert.id === selected.id ? { ...culvert, ...update } : culvert,
    ))
  }

  if (view === 'cross-sections') {
    return (
      <div className="profile-settings-stack">
        <Field label="Culvert at selected station">
          <select
            aria-label="Culvert at selected station"
            value={crossSectionCulvert?.kind ?? ''}
            disabled={!section}
            onChange={(event) => {
              const kind = event.currentTarget.value as HydraulicCulvertKind | ''
              onCrossSectionCulvertChange(section && kind ? createDefaultCrossSectionCulvert(section, kind) : null)
            }}
          >
            <option value="">None</option>
            <option value="box">Box</option>
            <option value="arch">Arch</option>
            <option value="circle">Circular</option>
            <option value="ellipse">Ellipse</option>
          </select>
        </Field>
        {crossSectionCulvert ? <>
          <Field label="Legend name"><input value={crossSectionCulvert.name} onChange={(event) => updateCross({ name: event.currentTarget.value })} /></Field>
          <div className="field-grid two">
            <Field label="Scour (ft)"><ChartNumberInput min={0} value={crossSectionCulvert.scour} onValueChange={(scour) => updateCross({ scour })} /></Field>
            <Field label="Bed (ft)"><ChartNumberInput min={0} value={crossSectionCulvert.bed} onValueChange={(bed) => updateCross({ bed })} /></Field>
            <Field label="Center X"><ChartNumberInput allowBlank placeholder="Thalweg" value={crossSectionCulvert.center} onValueChange={(center) => updateCross({ center })} /></Field>
            {crossSectionCulvert.kind === 'box' || crossSectionCulvert.kind === 'ellipse' ? <>
              <Field label="Width (ft)"><ChartNumberInput positive value={crossSectionCulvert.width} onValueChange={(width) => updateCross({ width })} /></Field>
              <Field label="Height (ft)"><ChartNumberInput positive value={crossSectionCulvert.height} onValueChange={(height) => updateCross({ height })} /></Field>
            </> : null}
            {crossSectionCulvert.kind === 'arch' ? <>
              <Field label="Span (ft)"><ChartNumberInput positive value={crossSectionCulvert.span} onValueChange={(span) => updateCross({ span })} /></Field>
              <Field label="Leg height (ft)"><ChartNumberInput min={0} value={crossSectionCulvert.legHeight} onValueChange={(legHeight) => updateCross({ legHeight })} /></Field>
              <Field label="Rise (ft)"><ChartNumberInput positive value={crossSectionCulvert.rise} onValueChange={(rise) => updateCross({ rise })} /></Field>
            </> : null}
            {crossSectionCulvert.kind === 'circle' ? <Field label="Diameter (ft)"><ChartNumberInput positive value={crossSectionCulvert.diameter} onValueChange={(diameter) => updateCross({ diameter })} /></Field> : null}
            <Field label="Color"><input type="color" value={crossSectionCulvert.color} onChange={(event) => updateCross({ color: event.currentTarget.value })} /></Field>
            <Field label="Culvert stroke width"><ChartNumberInput positive value={crossSectionCulvert.lineWidth} onValueChange={(lineWidth) => updateCross({ lineWidth })} /></Field>
          </div>
        </> : null}
      </div>
    )
  }

  const points = longitudinalScene?.lines.flatMap((line) => line.distances.map((distance, index) => ({ distance, elevation: line.elevations[index] }))).filter((point): point is { distance: number; elevation: number } => point.elevation != null && Number.isFinite(point.distance)) ?? []
  const stationStart = longitudinalScene?.stationStart ?? 0
  const updateStation = (end: 'leftStation' | 'rightStation', station: number) => {
    if (!selected) return
    const distance = station - stationStart
    const valid = end === 'leftStation' ? distance < selected.rightStation : distance > selected.leftStation
    if (valid) updateLongitudinal({ [end]: distance })
  }
  const add = () => {
    if (points.length === 0) return
    const culvert = createDefaultLongitudinalCulvert(
      longitudinalCulverts.length,
      Math.min(...points.map(({ distance }) => distance)),
      Math.max(...points.map(({ distance }) => distance)),
      Math.min(...points.map(({ elevation }) => elevation)),
      Math.max(...points.map(({ elevation }) => elevation)),
    )
    onLongitudinalCulvertsChange([...longitudinalCulverts, culvert])
    setSelectedId(culvert.id)
  }
  return (
    <div className="profile-settings-stack">
      <button className="button secondary full" type="button" disabled={points.length === 0} onClick={add}><Plus size={15} /> Add box culvert</button>
      {selected ? <>
        <Field label="Selected culvert"><select value={selectedId} onChange={(event) => setSelectedId(event.currentTarget.value)}>{longitudinalCulverts.map((culvert) => <option value={culvert.id} key={culvert.id}>{culvert.name}</option>)}</select></Field>
        <Field label="Legend name"><input value={selected.name} onChange={(event) => updateLongitudinal({ name: event.currentTarget.value })} /></Field>
        <div className="field-grid two">
          <Field label="Lower station (ft)"><ChartNumberInput value={stationStart + selected.leftStation} onValueChange={(station) => updateStation('leftStation', station)} /></Field>
          <Field label="Upper station (ft)"><ChartNumberInput value={stationStart + selected.rightStation} onValueChange={(station) => updateStation('rightStation', station)} /></Field>
          <Field label="Lower-station invert (ft)"><ChartNumberInput value={selected.invertLeft} onValueChange={(invertLeft) => updateLongitudinal({ invertLeft })} /></Field>
          <Field label="Upper-station invert (ft)"><ChartNumberInput value={selected.invertRight} onValueChange={(invertRight) => updateLongitudinal({ invertRight })} /></Field>
          <Field label="Height"><ChartNumberInput positive value={selected.height} onValueChange={(height) => updateLongitudinal({ height })} /></Field>
          <Field label="Color"><input type="color" value={selected.color} onChange={(event) => updateLongitudinal({ color: event.currentTarget.value })} /></Field>
          <Field label="Line style"><select value={chartLinePattern({ color: selected.color, width: selected.lineWidth, dash: selected.dash })} onChange={(event) => updateLongitudinal({ dash: chartLineDash(event.currentTarget.value as 'solid' | 'dashed' | 'dotted' | 'dash-dot') })}><option value="solid">Solid</option><option value="dashed">Dashed</option><option value="dotted">Dotted</option><option value="dash-dot">Dash-dot</option></select></Field>
          <Field label="Culvert stroke width"><ChartNumberInput positive value={selected.lineWidth} onValueChange={(lineWidth) => updateLongitudinal({ lineWidth })} /></Field>
        </div>
        <button className="button danger full" type="button" onClick={() => onLongitudinalCulvertsChange(longitudinalCulverts.filter(({ id }) => id !== selected.id))}><Trash2 size={15} /> Remove selected culvert</button>
      </> : null}
    </div>
  )
}
