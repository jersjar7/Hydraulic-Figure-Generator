import { ArrowRightLeft, Download, Upload } from 'lucide-react'
import { useRef, type ReactNode } from 'react'
import { SmsInputGuide } from '../../../components/SmsInputGuide'
import { ConditionStatus } from '../../../components/project-data/ModelsWorkspace'
import { ComparisonTimestepControls } from '../../../components/project-data/ComparisonTimestepControls'
import { conditionNodeCountsMatch } from '../../../core/hydraulics/conditionCompatibility'
import { runDisplayName } from '../../../core/hydraulics/runDisplayName'
import type { ComparisonTimesteps, ConditionData, RunSelection } from '../../../core/types'
import { comparisonTimestepKeys, FINAL_TIMESTEP, timestepLabel } from '../../../core/hydraulics/resultTimesteps'
import type { HydraulicProjectWorkspaceValue } from '../hydraulicProjectWorkspaceContext'
import type { createHydraulicProjectInputActions } from '../hydraulicProjectInputActions'
import { type getComparisonSourceReview, wseRunIssue } from '../comparisonSourceReview'

type Session = HydraulicProjectWorkspaceValue['projectSession']
type ProjectInputs = ReturnType<typeof createHydraulicProjectInputActions>
type SourceReview = ReturnType<typeof getComparisonSourceReview>
type Variant = 'wse' | 'cross-section'

export function ComparisonGuideNavigation<Step extends string>({
  step, steps, busy, onStep, onDownload, timestepControl, label = 'Figure setup steps',
}: {
  step: Step
  steps: readonly { key: Step; label: string; locked?: boolean }[]
  busy: boolean
  label?: string
  onStep(step: Step): void
  onDownload?: () => void
  timestepControl?: ReactNode
}) {
  return (
    <div className="plan-view-workflow">
      <nav className="plan-view-guide-nav" aria-label={label}>
        {steps.map(({ key, label, locked }, index) => (
          <button key={key} type="button" aria-current={step === key ? 'step' : undefined}
            disabled={busy || locked}
            onClick={() => onStep(key)}>
            <span aria-hidden="true">{index + 1}</span> {label}
          </button>
        ))}
      </nav>
      {timestepControl}
      {onDownload && <button className="button secondary compact" type="button" onClick={onDownload} disabled={busy}>
        <Download size={15} aria-hidden="true" /> Current figure PNG
      </button>}
    </div>
  )
}

function modelStatus(condition: ConditionData, runs: RunSelection[]) {
  if (!condition.geometryFileName) return 'Add the matching geometry H5.'
  if (!condition.datasetFileName) return 'Add the matching datasets H5.'
  if (!condition.projected) return 'Resolve the coordinate system below.'
  if (!conditionNodeCountsMatch(condition)) return 'Node counts differ. Replace the geometry or datasets with the matching H5.'
  if (runs.every(wseRunIssue)) return 'Add datasets with water-surface elevation and water depth in feet.'
  return 'Ready to compare.'
}

export function HydraulicComparisonInputs({
  variant = 'wse', session, projectInputs, source, busy, uploadIssue, onFiles, onReview, onReset, onCancelEdit, optionalTools,
}: {
  variant?: Variant
  session: Session
  projectInputs: ProjectInputs
  source: SourceReview
  busy: boolean
  uploadIssue: string
  optionalTools: ReactNode
  onFiles(files: File[]): void
  onReview(): void
  onReset(): void
  onCancelEdit?: () => void
}) {
  const picker = useRef<HTMLInputElement>(null)
  const { scenarios, missingInputReferences } = session
  return (
    <section className="plan-view-setup wse-guide-card" aria-labelledby="comparison-input-heading">
      <h2 id="comparison-input-heading">{variant === 'wse' ? 'Build a WSE Difference figure' : 'Build a cross-section comparison'}</h2>
      <p>Add a geometry H5 and its matching datasets H5 for each of two scenarios. Files can be added in any order.</p>
      <div className="plan-view-upload-actions wse-file-drop" data-testid="h5-file-drop"
        onDragOver={(event) => { if (event.dataTransfer.types.includes('Files')) event.preventDefault() }}
        onDrop={(event) => {
          event.preventDefault()
          const files = Array.from(event.dataTransfer.files)
          if (!busy && files.length) onFiles(files)
        }}>
        <button className={`button ${source.canReview ? 'secondary' : 'primary'}`} type="button" disabled={busy}
          onClick={() => picker.current?.click()}>
          <Upload size={16} aria-hidden="true" /> {busy ? 'Reading SMS files…' : 'Add SMS files'}
        </button>
        <input ref={picker} hidden type="file" accept=".h5" multiple disabled={busy}
          onChange={(event) => {
            const files = Array.from(event.currentTarget.files ?? [])
            event.currentTarget.value = ''
            if (files.length) onFiles(files)
          }} />
        <span>or drop H5 files here</span>
        {onCancelEdit && <button className="button secondary" type="button" onClick={onCancelEdit}>
          Return to working figure
        </button>}
      </div>
      {uploadIssue && !busy && <p className="plan-view-upload-message" role="alert">{uploadIssue}</p>}
      <SmsInputGuide kind={variant === 'wse' ? 'wse-difference' : 'cross-section-comparison'} detailsOnly />
      {missingInputReferences.length > 0 && <details className="plan-view-missing-sources">
        <summary>Files needed to resume this project</summary>
        <ul>{missingInputReferences.map((item) => <li key={item.scenarioKey}>
          {item.scenarioLabel} · {[item.geometryFileName, item.datasetFileName].filter(Boolean).join(' + ')}
        </li>)}</ul>
      </details>}
      {scenarios.length > 0 && <fieldset className="wse-input-inventory" aria-label="Loaded SMS scenarios" disabled={busy}>
        {scenarios.map((scenario) => <div key={scenario.key} className="wse-input-source">
          <ConditionStatus condition={scenario} scenarios={scenarios}
            onRemove={() => projectInputs.removeHydraulicCondition(scenario.key)}
            onRename={(label) => { if (label.trim() && label.trim() !== scenario.label) projectInputs.renameHydraulicCondition(scenario.key, label.trim()) }}
            onProjectionOverride={(crs) => projectInputs.overrideHydraulicProjection(scenario.key, crs)} />
          <small>{modelStatus(scenario, session.engine.runOptions(scenario.key))}</small>
        </div>)}
      </fieldset>}
      {scenarios.length > 0 && <footer className="wse-guide-actions">
        <p role="status">{source.canReview ? `${source.eligible.length} scenarios ready. Choose runs and timesteps in Review.` : `${source.eligible.length} of 2 required scenarios ready.`}</p>
        <button className="button primary" type="button" disabled={!source.canReview || busy} onClick={onReview}>Review comparison</button>
      </footer>}
      <details className="wse-optional-tools">
        <summary>Optional settings</summary>
        {optionalTools}
        <button className="button ghost compact" type="button" disabled={busy} onClick={onReset}>Reset workspace</button>
      </details>
    </section>
  )
}

function WseSourceField({
  label, value, otherScenario, selection, eligible, session, projectInputs,
}: {
  label: 'Baseline' | 'Comparison'
  value: string
  otherScenario: string
  selection?: RunSelection
  eligible: ConditionData[]
  session: Session
  projectInputs: ProjectInputs
}) {
  const scenario = eligible.find(({ key }) => key === value)
  const runs = scenario ? session.engine.runOptions(scenario.key) : []
  return (
    <fieldset className="wse-review-source">
      <legend>{label}</legend>
      <label className="field">
        <span>Scenario</span>
        <select aria-label={`${label} scenario`} value={scenario?.key ?? ''}
          onChange={(event) => projectInputs.changeScenarioRole(label === 'Baseline' ? 'baseline' : 'comparison', event.currentTarget.value)}>
          {!scenario && <option value="" disabled>Choose a scenario</option>}
          {eligible.map(({ key, label }) => <option key={key} value={key} disabled={key === otherScenario && key !== value}>{label}</option>)}
        </select>
      </label>
      <label className="field">
        <span>SMS run</span>
        <select aria-label={`${label} run`} value={scenario ? selection?.index ?? '' : ''} disabled={!scenario}
          onChange={(event) => projectInputs.changeScenarioRun(value, Number(event.currentTarget.value))}>
          {(!scenario || !selection) && <option value="" disabled>Choose a run</option>}
          {runs.map((run) => {
            const issue = wseRunIssue(run)
            return <option key={run.index} value={run.index} disabled={Boolean(issue)}>
              {runDisplayName(run.run.name)}{issue ? ` · ${issue}` : ''}
            </option>
          })}
        </select>
      </label>
      {scenario && <details>
        <summary>Source files</summary>
        <ul><li>{scenario.geometryFileName}</li><li>{scenario.datasetFileName}</li></ul>
      </details>}
    </fieldset>
  )
}

export function HydraulicComparisonReview({
  variant = 'wse', session, projectInputs, source, busy, onInputs, onConfirm, onCancelEdit, timesteps, onTimestepsChange,
}: {
  variant?: Variant
  session: Session
  projectInputs: ProjectInputs
  source: SourceReview
  busy: boolean
  onInputs(): void
  onConfirm(): void
  onCancelEdit?: () => void
  timesteps?: ComparisonTimesteps
  onTimestepsChange(value?: ComparisonTimesteps): void
}) {
  const { baseline, comparison, eligible } = source
  const bothSelected = eligible.some(({ key }) => key === session.baselineId)
    && eligible.some(({ key }) => key === session.comparisonId)
  const matchRunNames = baseline && comparison
    && runDisplayName(baseline.run.name).toLowerCase() === runDisplayName(comparison.run.name).toLowerCase()
  const unavailable = (run?: RunSelection, time?: string) =>
    time != null && time !== FINAL_TIMESTEP && !comparisonTimestepKeys(run?.run).includes(time)
  const timeUnavailable = unavailable(baseline, timesteps?.baseline) || unavailable(comparison, timesteps?.comparison)
  return (
    <section className="plan-view-setup wse-guide-card" aria-labelledby="comparison-review-heading">
      <h2 id="comparison-review-heading">{variant === 'wse' ? 'Review the WSE comparison' : 'Review cross-section sources'}</h2>
      <p>{variant === 'wse'
        ? 'The map subtracts Baseline from Comparison. Verify the run, event, and English units for each scenario.'
        : 'Both scenarios will be sampled along the same section line. Verify the run, event, and English units for each scenario.'}</p>
      <div className="wse-review-sources">
        <WseSourceField label="Baseline" value={session.baselineId} selection={baseline}
          eligible={eligible} session={session} projectInputs={projectInputs} otherScenario={session.comparisonId} />
        <WseSourceField label="Comparison" value={session.comparisonId} selection={comparison}
          eligible={eligible} session={session} projectInputs={projectInputs} otherScenario={session.baselineId} />
      </div>
      {source.key && <section className="wse-review-timesteps" aria-label="Comparison timesteps">
        <strong>Simulation time</strong>
        <p className="field-help">{!timesteps ? 'Uses the final stored timestep for each run.' :
          `Baseline · ${timestepLabel(timesteps.baseline)} / Comparison · ${timestepLabel(timesteps.comparison)}`}</p>
        <ComparisonTimestepControls baseline={baseline} comparison={comparison} value={timesteps}
          onChange={onTimestepsChange} showDetails />
        {timeUnavailable && <p role="status" className="field-help">Choose an available time for each run before opening the figure.</p>}
      </section>}
      <div className="wse-comparison-summary">
        <strong>{comparison?.condition.label ?? 'Comparison'} {variant === 'wse' ? 'minus' : 'vs'} {baseline?.condition.label ?? 'Baseline'}</strong>
        <span>{variant === 'wse' ? 'WSE difference in feet' : 'Stationing and elevation in feet'}</span>
        {variant === 'wse' && <span>A positive difference means higher WSE in Comparison.</span>}
        <button className="button secondary compact" type="button" disabled={busy || !bothSelected}
          onClick={() => {
            if (timesteps) onTimestepsChange({ baseline: timesteps.comparison, comparison: timesteps.baseline })
            projectInputs.changeScenarioRole('comparison', session.baselineId)
          }}>
          <ArrowRightLeft size={14} aria-hidden="true" /> Swap Baseline and Comparison
        </button>
      </div>
      <footer className="wse-guide-actions">
        {!source.key ? <p role="status">Choose two different scenarios and runs containing English-unit water-surface elevation and depth.</p>
          : !matchRunNames && <p role="status">The run names differ. Confirm in SMS that they represent the same event or that the event difference is intentional.</p>}
        <button className="button primary" type="button" disabled={busy || !source.key || timeUnavailable} onClick={onConfirm}>
          {variant === 'wse' ? 'Confirm comparison & open figure' : 'Confirm comparison & select line'}
        </button>
        <button className="button secondary" type="button" onClick={onInputs}>Back to inputs</button>
        {onCancelEdit && <button className="button ghost" type="button" onClick={onCancelEdit}>Return to working figure</button>}
      </footer>
    </section>
  )
}
