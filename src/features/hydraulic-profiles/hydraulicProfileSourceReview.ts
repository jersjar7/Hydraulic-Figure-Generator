import type { HydraulicProfileView } from '../../core/types'
import type { useHydraulicProfileAnalysis } from './useHydraulicProfileAnalysis'

export function checkHydraulicProfileSources(
  view: HydraulicProfileView,
  analysis: ReturnType<typeof useHydraulicProfileAnalysis>,
) {
  const { parsedSummary, parsedProfile, parsedLongitudinal, parsedComparison, comparisonReview, dataset, longitudinalConfiguration } = analysis
  const longitudinal = view === 'longitudinal'
  const values = longitudinal ? parsedLongitudinal : parsedProfile
  const configuration = longitudinal ? longitudinalConfiguration : dataset.configuration
  const numberOfStations = parsedSummary.value.length
  const valuesIssue = values.warnings[0] ?? (!values.value.length
    ? 'Add SMS Profile Values with Distance and Value columns.' : null)
  const summaryIssue = !numberOfStations
    ? parsedSummary.warnings[0] ?? 'Add a Summary Table with station numbers.'
    : null
  if (longitudinal && comparisonReview) {
    const comparisonIssue = parsedComparison.value.length === 0
      ? 'Add the second SMS Profile Values export with Distance and Value columns.'
      : parsedComparison.warnings[0] ?? null
    const inputIssue = valuesIssue ?? comparisonIssue
    return {
      inputIssues: { summary: summaryIssue, values: valuesIssue, comparison: parsedComparison.warnings[0] ?? null },
      inputIssue,
      reviewIssue: inputIssue ?? comparisonReview.issue,
      configuration,
    }
  }
  const inputIssue = valuesIssue ?? (longitudinal ? null : summaryIssue)

  let reviewIssue = inputIssue
  if (!reviewIssue && (!configuration || (longitudinal
    ? configuration.definitions.length !== values.value.length
    : configuration.definitions.length * numberOfStations !== values.value.length))) {
    reviewIssue = longitudinal
      ? 'Match the dataset list to the number of imported SMS series.'
      : 'Check the datasets per cross section so each Summary Table station has one complete section.'
  }
  if (!reviewIssue && !longitudinal && (configuration?.stationReferenceSlot == null || !dataset.mappingStatus.ready)) {
    reviewIssue = 'Choose the verified Station-order ground to pair sections with stations.'
  }
  if (!reviewIssue && longitudinal && !configuration?.definitions.some(({ kind }) => kind === 'ground')) {
    reviewIssue = 'Identify at least one series as Ground.'
  }
  if (!reviewIssue && configuration?.definitions.some(({ name, slot }) =>
    !name.trim() || name.trim() === `Dataset ${slot + 1}`,
  )) {
    reviewIssue = 'Give every dataset its verified SMS name and role before continuing.'
  }
  if (!reviewIssue && !longitudinal && !dataset.sections.every((section) => section.station != null)) {
    reviewIssue = 'Check the Summary Table so every cross section has a station.'
  }
  return { inputIssues: { summary: summaryIssue, values: valuesIssue, comparison: null }, inputIssue, reviewIssue, configuration }
}
