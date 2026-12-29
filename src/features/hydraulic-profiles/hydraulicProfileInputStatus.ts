import type { HydraulicProfileView } from '../../core/types'
import type { useHydraulicProfileAnalysis } from './useHydraulicProfileAnalysis'

export function checkHydraulicProfileInputs(
  view: HydraulicProfileView,
  analysis: ReturnType<typeof useHydraulicProfileAnalysis>,
) {
  const { parsedSummary, parsedProfile, parsedLongitudinal, parsedComparison } = analysis
  const values = view === 'longitudinal' ? parsedLongitudinal : parsedProfile
  const hasElevation = values.value.some(({ elevations }) => elevations.some((value) => Number.isFinite(value)))
  const figureIssue = hasElevation ? null : values.warnings[0] ?? 'Add SMS Profile Values with numeric elevations.'
  return {
    inputIssues: {
      summary: parsedSummary.warnings[0] ?? null,
      values: figureIssue ?? values.warnings[0] ?? null,
      comparison: parsedComparison.warnings[0] ?? null,
    },
    figureIssue,
  }
}
