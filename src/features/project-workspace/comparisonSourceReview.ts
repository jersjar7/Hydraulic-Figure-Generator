import type { RunSelection } from '../../core/types'
import { findResultParam } from '../../core/hydraulics/wseDifferenceBuilder'
import type { HydraulicProjectWorkspaceValue } from './hydraulicProjectWorkspaceContext'

export function wseRunIssue({ run }: RunSelection) {
  const elevation = findResultParam(run, /Water_?Elev|WSE/i)
  const depth = findResultParam(run, /Water_?Depth/i)
  if (!elevation || !depth) return 'Missing water-surface elevation or water depth'
  if ([elevation, depth].some((name) => /(?:^|[_\s(])(?:m|meters?|metres?)(?:$|[_\s)])/i.test(name))) {
    return 'Metric results. Export English-unit results in SMS.'
  }
  return null
}

export function getComparisonSourceReview(session: HydraulicProjectWorkspaceValue['projectSession']) {
  const { engine, scenarios, baselineId, comparisonId, runByScenario } = session
  const eligible = scenarios.filter(({ key }) => engine.runOptions(key).some((run) => !wseRunIssue(run)))
  const baseline = engine.runOptions(baselineId)[runByScenario[baselineId] ?? 0]
  const comparison = engine.runOptions(comparisonId)[runByScenario[comparisonId] ?? 0]
  const canReview = eligible.length >= 2
  const canConfirm = canReview && baseline && comparison && baselineId !== comparisonId
    && !wseRunIssue(baseline) && !wseRunIssue(comparison)
  const sourceKey = ({ key, index, run, condition }: RunSelection) => [
    key, index, run.name, condition.geometryFileName, condition.datasetFileName, condition.crsOverride,
  ]
  return {
    eligible,
    baseline,
    comparison,
    canReview,
    key: canConfirm ? JSON.stringify([sourceKey(baseline), sourceKey(comparison)]) : null,
  }
}
