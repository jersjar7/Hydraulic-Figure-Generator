import { Download } from 'lucide-react'
import type { ReactNode } from 'react'
import { ControlSection } from '../../components/ControlSection'
import { Toggle } from '../../components/settings/Toggle'
import { FigureTextFields } from '../../components/settings/FigureTextFields'
import type {
  HydraulicCrossSectionCulvert,
  HydraulicLongitudinalCulvert,
  HydraulicLongitudinalScene,
  HydraulicProfileSection,
  HydraulicProfileView,
} from '../../core/types'
import { ChartAxesControls } from '../chart-tools/ChartAxesControls'
import { ChartLayoutControls } from '../chart-tools/ChartLayoutControls'
import { ChartNumberInput } from '../../components/settings/ChartNumberInput'
import { LongitudinalStationingControls } from '../chart-tools/LongitudinalStationingControls'
import { ChartSeriesControls } from '../chart-tools/ChartSeriesControls'
import { updateTextOverrides, type ChartTextStyle } from '../../core/figureTextStyle'
import { ChartTextControls } from '../chart-tools/ChartTextControls'
import type { HydraulicProfileSettingsSectionKey } from './hydraulicProfileDefinition'
import {
  hydraulicProfileLineStyle,
  hydraulicProfileTextStyles,
  PROFILE_TEXT_LABELS,
  type HydraulicProfileFigureSettings,
  type HydraulicProfileTextTarget,
} from './hydraulicProfileSettings'
import { HydraulicProfileStructuresPanel } from './HydraulicProfileStructuresPanel'
import { hydraulicProfileSectionAnnotationKey, hydraulicProfileSectionTitle } from './hydraulicProfileAnnotationKey'
import {
  applyHydraulicProfileChartAxes,
  applyHydraulicProfileChartLayout,
  applyHydraulicProfileChartLegend,
  hydraulicProfileChartAxes,
  hydraulicProfileChartLayout,
  hydraulicProfileChartLegend,
  hydraulicProfileChartSeries,
  longitudinalSubtitleKey,
  moveHydraulicProfileSeries,
  updateHydraulicProfileLineStyle,
  updateHydraulicProfileLineVisibility,
  updateHydraulicProfileSubtitle,
} from './hydraulicProfileChartStyle'

type Props = {
  section: HydraulicProfileSettingsSectionKey
  settings: HydraulicProfileFigureSettings
  profileSection: HydraulicProfileSection | null
  canDownload: boolean
  view: HydraulicProfileView
  longitudinalScene: HydraulicLongitudinalScene | null
  crossSectionCulvert: HydraulicCrossSectionCulvert | null
  longitudinalCulverts: HydraulicLongitudinalCulvert[]
  exportActions: ReactNode
  onSettingsChange(update: (settings: HydraulicProfileFigureSettings) => HydraulicProfileFigureSettings): void
  sourceControls?: ReactNode
  comparisonCurves?: ReactNode
  onCrossSectionCulvertChange(culvert: HydraulicCrossSectionCulvert | null): void
  onLongitudinalCulvertsChange(culverts: HydraulicLongitudinalCulvert[]): void
  stationExport: ReactNode
  onDownload(): void
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="field"><span>{label}</span>{children}</label>
}

function FillSourceField({
  label, sources, selected, automatic, onChange,
}: {
  label: string
  sources: { id: number; label: string }[]
  selected: number | null
  automatic: number | null
  onChange(value: number | null): void
}) {
  const fallbackLabel = sources.find(({ id }) => id === automatic)?.label
  const value = sources.find(({ id }) => id === selected)?.id ?? ''
  return <Field label={label}>
    <select value={value} onChange={(event) => onChange(event.currentTarget.value === '' ? null : Number(event.currentTarget.value))}>
      <option value="">{fallbackLabel ? `Automatic (${fallbackLabel})` : 'Automatic'}</option>
      {sources.map(({ id, label }) => <option value={id} key={id}>{label}</option>)}
    </select>
  </Field>
}

export function HydraulicProfileSettingsPanel({
  section,
  settings,
  profileSection,
  canDownload,
  view,
  longitudinalScene,
  crossSectionCulvert,
  longitudinalCulverts,
  exportActions,
  onSettingsChange,
  sourceControls,
  comparisonCurves,
  onCrossSectionCulvertChange,
  onLongitudinalCulvertsChange,
  stationExport,
  onDownload,
}: Props) {
  const update = <Key extends keyof HydraulicProfileFigureSettings>(key: Key, value: HydraulicProfileFigureSettings[Key]) =>
    onSettingsChange((current) => ({ ...current, [key]: value }))
  const updateLineName = (slot: number, name: string) => onSettingsChange((current) => ({
    ...current,
    lineLabels: {
      ...current.lineLabels,
      [view]: { ...current.lineLabels?.[view], [slot]: name },
    },
  }))
  const profileLines = view === 'longitudinal'
    ? longitudinalScene?.lines ?? []
    : profileSection?.lines ?? []
  const figureKey = view === 'longitudinal' ? view : profileSection ? hydraulicProfileSectionAnnotationKey(profileSection) : undefined
  const subtitleKey = view === 'longitudinal' ? longitudinalSubtitleKey(profileLines) : figureKey
  const customSubtitle = subtitleKey ? settings.figureSubtitles?.[subtitleKey] : undefined
  const automaticSubtitle = view === 'longitudinal' ? longitudinalScene?.conditionLabel
    : profileSection && hydraulicProfileSectionTitle(profileSection)
  const changeSubtitle = (key: string, value?: string) =>
    onSettingsChange((current) => updateHydraulicProfileSubtitle(current, key, value))
  const grounds = view === 'longitudinal'
    ? longitudinalScene?.grounds ?? []
    : profileSection?.grounds ?? []
  const surfaces = view === 'longitudinal'
    ? longitudinalScene?.surfaces ?? []
    : profileSection?.surfaces ?? []
  const primaryGroundSlot = view === 'longitudinal' ? grounds[0]?.datasetSlot ?? null
    : profileSection?.primaryGround?.datasetSlot ?? grounds[0]?.datasetSlot ?? null
  const chartSeries = hydraulicProfileChartSeries(settings, profileLines, view)
  const earthFillSlot = chartSeries.find(({ id }) => id === settings.earthFillGroundSlot)?.id ?? primaryGroundSlot
  const thalwegSlot = grounds.find(({ datasetSlot }) => datasetSlot === settings.earthFillGroundSlot)?.datasetSlot ?? primaryGroundSlot
  const text = hydraulicProfileTextStyles(settings, thalwegSlot == null ? undefined : hydraulicProfileLineStyle(settings, thalwegSlot).color)
  const changeTextStyle = (target: HydraulicProfileTextTarget, style: Partial<ChartTextStyle> | null) =>
    onSettingsChange((current) => ({ ...current, textStyles: updateTextOverrides(current.textStyles, target, style) }))

  return (
    <ControlSection>
      <div className="profile-settings-stack">
        {section === 'layout' ? <>
          <ChartLayoutControls
            layout={hydraulicProfileChartLayout(settings)}
            subtitle={subtitleKey && automaticSubtitle != null ? {
              value: customSubtitle ?? automaticSubtitle,
              onChange: (value) => changeSubtitle(subtitleKey, value),
              onReset: customSubtitle !== undefined ? () => changeSubtitle(subtitleKey) : undefined,
            } : undefined}
            legend={hydraulicProfileChartLegend(settings, figureKey)}
            legendTextControls={<FigureTextFields prefix="Legend" style={text.legend}
              onChange={(style) => changeTextStyle('legend', style)}
              onReset={settings.textStyles?.legend ? () => changeTextStyle('legend', null) : undefined} />}
            onLayoutChange={(value) => onSettingsChange((current) => applyHydraulicProfileChartLayout(current, value))}
            onLegendChange={(value) => onSettingsChange((current) => applyHydraulicProfileChartLegend(current, value, figureKey))}
          />
          <ChartTextControls labels={PROFILE_TEXT_LABELS} styles={text} overrides={settings.textStyles} onChange={changeTextStyle}
            targets={['title', 'subtitle', 'axisTitles', 'axisTicks', ...(view === 'longitudinal' ? ['station'] as const : ['thalweg', 'direction'] as const)]} />
          <Toggle
            label="Reverse horizontal axis"
            checked={view === 'longitudinal'
              ? settings.reverseLongitudinalAxis
              : settings.reverseCrossSectionAxis}
            onChange={(value) => update(
              view === 'longitudinal' ? 'reverseLongitudinalAxis' : 'reverseCrossSectionAxis',
              value,
            )}
          />
          <p className="field-help">Flip left and right. Values keep their original distances and station labels.</p>
          {view === 'cross-sections' ? <Field label="Looking direction"><select value={settings.lookingDirection} onChange={(event) => update('lookingDirection', event.currentTarget.value as 'downstream' | 'upstream')}><option value="downstream">Downstream</option><option value="upstream">Upstream</option></select></Field> : null}
          {view === 'cross-sections' ? <Field label="WSE extent"><select value={settings.clipWseAtGround ? 'clip' : 'raw'} onChange={(event) => update('clipWseAtGround', event.currentTarget.value === 'clip')}><option value="clip">Clip at ground</option><option value="raw">Raw SMS</option></select></Field> : null}
          {settings.clipWseAtGround && grounds.length > 1 ? <Field label="WSE clipping ground"><select value={settings.wseClippingGroundSlot ?? primaryGroundSlot ?? ''} onChange={(event) => update('wseClippingGroundSlot', Number(event.currentTarget.value))}>{grounds.map((line) => <option value={line.datasetSlot} key={line.id}>{line.name}</option>)}</select></Field> : null}
          <Toggle label="Earth fill" checked={settings.showEarthFill} onChange={(value) => update('showEarthFill', value)} />
          {settings.showEarthFill && <Field label="Ground fill opacity (%)">
            <ChartNumberInput min={0} max={100} value={settings.groundFillOpacity} onValueChange={(value) => update('groundFillOpacity', value)} />
          </Field>}
          {settings.showEarthFill && chartSeries.length > 0 &&
            <FillSourceField label="Earth-fill ground" sources={chartSeries} selected={settings.earthFillGroundSlot}
              automatic={primaryGroundSlot} onChange={(value) => update('earthFillGroundSlot', value)} />}
          <Toggle label="Inundation shading" checked={settings.showInundation} onChange={(value) => update('showInundation', value)} />
          {settings.showInundation && <Field label="Water fill opacity (%)">
            <ChartNumberInput min={0} max={100} value={settings.waterFillOpacity} onValueChange={(value) => update('waterFillOpacity', value)} />
          </Field>}
          {settings.showInundation && chartSeries.length > 0 && <>
            <FillSourceField label="Shading ground" sources={chartSeries} selected={settings.inundationGroundSlot}
              automatic={earthFillSlot} onChange={(value) => update('inundationGroundSlot', value)} />
            <FillSourceField label="Shading WSE" sources={chartSeries} selected={settings.inundationSurfaceSlot}
              automatic={surfaces[0]?.datasetSlot ?? null} onChange={(value) => update('inundationSurfaceSlot', value)} />
            <p className="field-help">Water is shaded between these curves where the WSE is higher.</p>
          </>}
          {view === 'cross-sections' ? <Toggle label="Thalweg label" checked={settings.showThalweg} onChange={(value) => update('showThalweg', value)} /> : null}
        </> : null}
        {section === 'lines' ? <>
          {sourceControls}
          {comparisonCurves}
          <ChartSeriesControls
            series={chartSeries}
            onLabelChange={updateLineName}
            onStyleChange={(slot, style) => onSettingsChange((current) => updateHydraulicProfileLineStyle(current, slot, style))}
            onVisibilityChange={(slot, visible) => onSettingsChange((current) => updateHydraulicProfileLineVisibility(current, slot, visible))}
            onMove={(slot, direction) => onSettingsChange((current) => moveHydraulicProfileSeries(current, profileLines, slot, direction))}
          />
        </> : null}
        {section === 'axes' ? <>
          <p className="field-help">{view === 'longitudinal' ? 'X-axis bounds use station feet (1047 for 10+47).' : 'X-axis bounds use distance in feet.'} Each figure type has its own axis limits. Leave a bound blank for Auto.</p>
          {(hydraulicProfileChartAxes(settings, view).yMinimum != null || hydraulicProfileChartAxes(settings, view).yMaximum != null) &&
            <button type="button" className="button secondary compact" onClick={() => onSettingsChange((current) =>
              applyHydraulicProfileChartAxes(current, {
                ...hydraulicProfileChartAxes(current, view), yMinimum: null, yMaximum: null,
              }, view))}>Auto-fit elevation</button>}
          <ChartAxesControls
            axes={hydraulicProfileChartAxes(settings, view)}
            showTextControls={false}
            onChange={(value) => onSettingsChange((current) => applyHydraulicProfileChartAxes(current, value, view))}
          />
          {view === 'longitudinal' ? (
            <LongitudinalStationingControls
              settings={settings.longitudinalStationing}
              onChange={(value) => update('longitudinalStationing', value)}
            />
          ) : null}
        </> : null}
        {section === 'structures' ? (
          <HydraulicProfileStructuresPanel
            view={view}
            section={profileSection}
            longitudinalScene={longitudinalScene}
            crossSectionCulvert={crossSectionCulvert}
            longitudinalCulverts={longitudinalCulverts}
            onCrossSectionCulvertChange={onCrossSectionCulvertChange}
            onLongitudinalCulvertsChange={onLongitudinalCulvertsChange}
          />
        ) : null}
        {section === 'export' ? <>
          {exportActions}
          <button className="button secondary full" type="button" disabled={!canDownload} onClick={onDownload}><Download size={17} /> Download PNG</button>
          {stationExport}
        </> : null}
      </div>
    </ControlSection>
  )
}
