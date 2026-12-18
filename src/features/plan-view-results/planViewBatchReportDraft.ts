import type { WorkspaceDraftSnapshot } from '../../core/types'
import { createWorkspaceDraftSnapshot } from '../figures/workspaceDraftRepository'
import type { PlanViewFigureSetItem } from './planViewFigureSet'
import type { PlanViewResultProjectState } from './planViewResultProjectFile'
import { planViewResultWorkspaceDraft } from './planViewResultWorkspaceDraft'

export function createPlanViewBatchReportDraft(
  base: PlanViewResultProjectState,
  item: PlanViewFigureSetItem,
): WorkspaceDraftSnapshot {
  const runByScenario = { ...base.scenarioSelection.runByScenario }
  if (item.selection.kind === 'scalar') {
    runByScenario[item.selection.scenarioId] = item.selection.runIndex
  }
  return createWorkspaceDraftSnapshot(planViewResultWorkspaceDraft, {
    ...base,
    mode: 'figure',
    reviewedSource: base.reviewedSource ?? item.id,
    settings: { ...structuredClone(item.settings), timestep: item.selection.kind === 'scalar' ? item.selection.timestep : undefined },
    annotations: item.annotations ?? [],
    scenarioSelection: {
      ...base.scenarioSelection,
      baselineId: item.selection.scenarioId,
      runByScenario,
    },
  })
}
