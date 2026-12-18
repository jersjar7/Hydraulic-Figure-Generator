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
    ...(selection?.timestep ? [selection.timestep] : []),
  ])
}
