import type { PlanViewResultScene } from '../../core/types'

export function planViewSourceKey(scene: PlanViewResultScene): string {
  const { condition, selection, result } = scene
  return JSON.stringify([
    condition.key,
    condition.geometryFileName,
    condition.crsOverride,
    selection && [condition.datasetFileName, selection.index, selection.run.name],
    result.paramName,
    result.units,
  ])
}

export function PlanViewSourceReview({
  scene,
  onConfirm,
  onChangeInputs,
  busy,
}: {
  scene: PlanViewResultScene
  onConfirm(): void
  onChangeInputs(): void
  busy: boolean
}) {
  return (
    <section className="plan-view-source-review" aria-label="SMS source details">
      <dl>
        <dt>Scenario</dt><dd>{scene.condition.label}</dd>
        <dt>Geometry</dt><dd>{scene.condition.geometryFileName ?? 'Loaded geometry'}</dd>
        {scene.selection ? <>
          <dt>Datasets</dt><dd>{scene.condition.datasetFileName ?? 'Loaded datasets'}</dd>
          <dt>Event / run</dt><dd>{scene.selection.run.name}</dd>
          <dt>Timestep</dt><dd>Final stored timestep</dd>
        </> : null}
        <dt>Map content</dt><dd>{scene.result.label}</dd>
        <dt>Units</dt><dd>English{scene.result.units ? ` · ${scene.result.units}` : ''}</dd>
      </dl>
      <p>{scene.selection
        ? 'Check that the run matches the intended event in SMS and that the model uses English units.'
        : 'Check the geometry source and confirm that the model uses English units.'}</p>
      <button className="button primary full" type="button" onClick={onConfirm} disabled={busy}>
        Confirm source &amp; open figure
      </button>
      <button className="button secondary full" type="button" onClick={onChangeInputs}>
        Change SMS selection
      </button>
    </section>
  )
}
