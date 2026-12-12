import {
  ArrowLeftRight,
  Download,
  Eye,
  Map,
  MousePointer2,
  Trash2,
  X,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { ControlSection } from '../../components/ControlSection'
import { Toggle } from '../../components/settings/Toggle'
import { FigureTextFields } from '../../components/settings/FigureTextFields'
import { updateTextOverrides, type ChartTextStyle } from '../../core/figureTextStyle'
import { ChartAxesControls } from '../chart-tools/ChartAxesControls'
import { ChartLayoutControls } from '../chart-tools/ChartLayoutControls'
import { ChartSeriesControls } from '../chart-tools/ChartSeriesControls'
import { ChartTextControls } from '../chart-tools/ChartTextControls'
import type {
  CrossSectionLine,
  WseAssessmentLine,
} from '../../core/types'
import {
  CROSS_SECTION_TEXT_LABELS,
  crossSectionTextStyles,
  type CrossSectionFigureSettings,
  type CrossSectionTextTarget,
} from './crossSectionSettings'
import type { CrossSectionSettingsSectionKey } from './crossSectionDefinition'
import {
  applyCrossSectionChartAxes,
  applyCrossSectionChartLayout,
  applyCrossSectionChartLegend,
  crossSectionChartAxes,
  crossSectionChartLayout,
  crossSectionChartLegend,
  crossSectionChartSeries,
  type CrossSectionSeriesSources,
  moveCrossSectionSeries,
  updateCrossSectionSeries,
} from './crossSectionChartStyle'

type Props = {
  section: CrossSectionSettingsSectionKey
  settings: CrossSectionFigureSettings
  assessmentLines: WseAssessmentLine[]
  selectedAssessmentLineId: string
  selectedLine: CrossSectionLine | null
  drawing: boolean
  showLineActions?: boolean
  assessmentLabel?(line: WseAssessmentLine): string
  sources?: CrossSectionSeriesSources
  canDownload: boolean
  exportActions: ReactNode
  onSettingsChange(
    update: (settings: CrossSectionFigureSettings) => CrossSectionFigureSettings,
  ): void
  onAssessmentLineChange(id: string): void
  onStartDrawing(): void
  onReverseLine(): void
  onFlipViewSide(): void
  onClearLine(): void
  onShowMap(): void
  onDownload(): void
}

function Field({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  )
}

export function CrossSectionSettingsPanel({
  section,
  settings,
  assessmentLines,
  selectedAssessmentLineId,
  selectedLine,
  drawing,
  showLineActions = true,
  assessmentLabel,
  sources,
  canDownload,
  exportActions,
  onSettingsChange,
  onAssessmentLineChange,
  onStartDrawing,
  onReverseLine,
  onFlipViewSide,
  onClearLine,
  onShowMap,
  onDownload,
}: Props) {
  const update = <Key extends keyof CrossSectionFigureSettings>(
    key: Key,
    value: CrossSectionFigureSettings[Key],
  ) => onSettingsChange((current) => ({ ...current, [key]: value }))
  const text = crossSectionTextStyles(settings)
  const changeTextStyle = (target: CrossSectionTextTarget, style: Partial<ChartTextStyle> | null) =>
    onSettingsChange((current) => ({ ...current, textStyles: updateTextOverrides(current.textStyles, target, style) }))

  return (
    <ControlSection>
      {section === 'section' ? (
        <div className="cross-settings-stack">
          {showLineActions && <button className="button secondary full" type="button" onClick={onShowMap}>
            <Map size={16} aria-hidden="true" />
            Show selection map
          </button>}
          <Field label="WSE assessment line">
            <select
              value={selectedAssessmentLineId}
              disabled={assessmentLines.length === 0}
              onChange={(event) =>
                onAssessmentLineChange(event.currentTarget.value)
              }
            >
              <option value="">Choose a generated line</option>
              {selectedAssessmentLineId && selectedLine?.source === 'assessment'
                && !assessmentLines.some(({ id }) => id === selectedAssessmentLineId)
                && <option value={selectedAssessmentLineId}>{selectedLine.label}</option>}
              {assessmentLines.map((line) => (
                <option value={line.id} key={line.id}>
                  {assessmentLabel?.(line) ?? `${line.level.toFixed(2)} ft`} · {line.lengthFeet.toFixed(0)} ft long
                </option>
              ))}
            </select>
          </Field>
          {showLineActions && <button
            className={`button secondary full${drawing ? ' active' : ''}`}
            type="button"
            onClick={onStartDrawing}
          >
            {drawing ? (
              <X size={16} aria-hidden="true" />
            ) : (
              <MousePointer2 size={16} aria-hidden="true" />
            )}
            {drawing ? 'Cancel drawing' : 'Draw manual section'}
          </button>}
          {selectedLine ? (
            <div
              className="selected-section-card"
              data-testid="selected-section-card"
            >
              <div className="selected-section-summary">
                <div>
                  <strong>{selectedLine.label}</strong>
                  <span>
                    {selectedLine.source === 'assessment'
                      ? 'Assessment line'
                      : 'Manual section'}
                    {selectedLine.lengthFeet != null
                      ? ` · ${selectedLine.lengthFeet.toFixed(0)} ft`
                      : ''}
                  </span>
                </div>
                <button
                  className="icon-button danger"
                  type="button"
                  aria-label="Remove selected section"
                  title="Remove selected section"
                  onClick={onClearLine}
                >
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              </div>
              <div className="selected-section-actions">
                <button
                  className="button secondary compact"
                  type="button"
                  onClick={onReverseLine}
                >
                  <ArrowLeftRight size={15} aria-hidden="true" />
                  Reverse A/B
                </button>
                {selectedLine.source !== 'manual' ? (
                  <button
                    className="button secondary compact"
                    type="button"
                    onClick={onFlipViewSide}
                  >
                    <Eye size={15} aria-hidden="true" />
                    Flip look arrow
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}
          <Field label="Section name">
            <input
              value={settings.sectionName}
              onChange={(event) => update('sectionName', event.currentTarget.value)}
            />
          </Field>
          {selectedLine?.source === 'assessment' ? (
            <div className="field-grid two">
              <Field label="Looking">
                <select
                  value={settings.lookingDirection}
                  onChange={(event) =>
                    update(
                      'lookingDirection',
                      event.currentTarget.value as 'downstream' | 'upstream',
                    )
                  }
                >
                  <option value="downstream">Downstream</option>
                  <option value="upstream">Upstream</option>
                </select>
              </Field>
              <Field label="View arrow side">
                <span className="field-readout">
                  {settings.downstreamSide === 'right' ? 'Right of A→B' : 'Left of A→B'}
                </span>
              </Field>
            </div>
          ) : null}
          <div className="field-grid two">
            <Field label="Dry depth (ft)">
              <input
                type="number"
                min="0"
                step="0.01"
                value={settings.dryDepth}
                onChange={(event) =>
                  update('dryDepth', Math.max(0, Number(event.currentTarget.value) || 0))
                }
              />
            </Field>
            <Field label="Sample spacing (ft)">
              <input
                type="number"
                min="0.25"
                max="20"
                step="0.25"
                value={settings.sampleSpacing}
                onChange={(event) =>
                  update(
                    'sampleSpacing',
                    Math.max(0.25, Number(event.currentTarget.value) || 1),
                  )
                }
              />
            </Field>
          </div>
        </div>
      ) : null}

      {section === 'display' ? (
        <div className="cross-settings-stack">
          <ChartLayoutControls
            layout={crossSectionChartLayout(settings)}
            legend={crossSectionChartLegend(settings, selectedLine?.id)}
            legendTextControls={<FigureTextFields prefix="Legend" style={text.legend}
              onChange={(style) => changeTextStyle('legend', style)}
              onReset={settings.textStyles?.legend ? () => changeTextStyle('legend', null) : undefined} />}
            onLayoutChange={(value) => onSettingsChange((current) =>
              applyCrossSectionChartLayout(current, value))}
            onLegendChange={(value) => onSettingsChange((current) =>
              applyCrossSectionChartLegend(current, value, selectedLine?.id))}
          />
          <ChartTextControls labels={CROSS_SECTION_TEXT_LABELS} styles={text} overrides={settings.textStyles} onChange={changeTextStyle}
            targets={['title', 'axisTitles', 'axisTicks', 'section', 'direction', 'averages', 'difference']} />
          <ChartAxesControls
            axes={crossSectionChartAxes(settings)}
            showTextControls={false}
            onChange={(value) => onSettingsChange((current) =>
              applyCrossSectionChartAxes(current, value))}
          />
          <Toggle
            label="Discharge-weighted averages"
            checked={settings.showAverageWse}
            onChange={(value) => update('showAverageWse', value)}
          />
          <Toggle
            label="WSE rise/drop arrow"
            checked={settings.showDifferenceArrow}
            onChange={(value) => update('showDifferenceArrow', value)}
          />
        </div>
      ) : null}

      {section === 'styles' ? (
        <div className="cross-settings-stack">
          <ChartSeriesControls
            series={crossSectionChartSeries(settings, sources)}
            onLabelChange={(id, label) => onSettingsChange((current) =>
              updateCrossSectionSeries(current, id, { label }))}
            onStyleChange={(id, style) => onSettingsChange((current) =>
              updateCrossSectionSeries(current, id, { style }))}
            onVisibilityChange={(id, visible) => onSettingsChange((current) =>
              updateCrossSectionSeries(current, id, { visible }))}
            onMove={(id, direction) => onSettingsChange((current) =>
              moveCrossSectionSeries(current, id, direction))}
          />
          <div className="field-grid two">
            <Field label="Arrow color">
              <input
                type="color"
                value={settings.arrowColor}
                onChange={(event) => update('arrowColor', event.currentTarget.value)}
              />
            </Field>
          </div>
        </div>
      ) : null}

      {section === 'export' ? (
        <div className="cross-settings-stack">
          {exportActions}
          <button
            className="button secondary full"
            type="button"
            disabled={!canDownload}
            onClick={onDownload}
          >
            <Download size={17} aria-hidden="true" />
            Download cross-section PNG
          </button>
        </div>
      ) : null}
    </ControlSection>
  )
}
