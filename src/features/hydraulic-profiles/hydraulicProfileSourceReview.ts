import type { HydraulicProfileView } from '../../core/types'
import type { useHydraulicProfileAnalysis } from './useHydraulicProfileAnalysis'

export function checkHydraulicProfileSources(
  view: HydraulicProfileView,
  analysis: ReturnType<typeof useHydraulicProfileAnalysis>,
) {
  const { parsedSummary, parsedProfile, parsedLongitudinal, dataset, longitudinalConfiguration } = analysis
  const longitudinal = view === 'longitudinal'
  const values = longitudinal ? parsedLongitudinal : parsedProfile
  const configuration = longitudinal ? longitudinalConfiguration : dataset.configuration
  const numberOfStations = parsedSummary.value.length
  const valuesIssue = !values.value.length
    ? 'Add valid SMS Profile Values with Distance and Value columns.'
    : values.warnings[0] ?? null
  const summaryIssue = !longitudinal && !numberOfStations
    ? 'Add a valid SMS Summary Table to identify the cross-section stations.'
    : null
  const inputIssue = valuesIssue ?? summaryIssue

  let reviewIssue = inputIssue
  if (!reviewIssue && (!configuration || (longitudinal
    ? configuration.definitions.length !== values.value.length
    : configuration.definitions.length * numberOfStations !== values.value.length))) {
    reviewIssue = longitudinal
      ? 'Match the number of dataset definitions to the number of imported series in Scenario.'
      : 'Match the datasets per section in Scenario so each Summary Table station has one complete section.'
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
  return { inputIssues: { summary: summaryIssue, values: valuesIssue }, inputIssue, reviewIssue, configuration }
}
