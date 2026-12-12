import type { HydraulicProfileView } from '../../core/types'
import type { useHydraulicProfileAnalysis } from './useHydraulicProfileAnalysis'

export function checkHydraulicProfileInputs(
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
    return {
      inputIssues: { summary: summaryIssue, values: valuesIssue, comparison: parsedComparison.warnings[0] ?? null },
      figureIssue: valuesIssue ?? comparisonIssue ?? (comparisonReview.issue
        ? `${comparisonReview.issue} Open Change comparison columns to match the SMS legend.` : null),
      configuration,
    }
  }
  const inputIssue = valuesIssue ?? (longitudinal ? null : summaryIssue)

  let figureIssue = inputIssue
  if (!figureIssue && (!configuration || (longitudinal
    ? configuration.definitions.length !== values.value.length
    : configuration.definitions.length * numberOfStations !== values.value.length))) {
    const count = configuration?.definitions.length
    figureIssue = longitudinal
      ? `Profile Values has ${values.value.length} series. Setup expects ${count ?? 'a configured number of'} series. Choose a matching preset in Setup or replace the export.`
      : `Profile Values has ${values.value.length} series for ${numberOfStations} stations. ${count
        ? `Setup expects ${count} per station (${count * numberOfStations} total). ` : ''}Export Profile Values for all the cross-section observation arcs or change the dataset order in Setup.`
  }
  if (!figureIssue && !longitudinal && !dataset.mappingStatus.ready) {
    figureIssue = dataset.mappingStatus.referenceSlot != null
      ? `Dataset ${dataset.mappingStatus.referenceSlot + 1} looks like ground, but the preset assigns it a different role. Check the SMS legend and adjust the dataset order in Setup.`
      : 'Choose the station-order ground under Dataset options in Setup.'
  }
  if (!figureIssue && longitudinal && !configuration?.definitions.some(({ kind }) => kind === 'ground')) {
    figureIssue = 'Identify a Ground series under Dataset options in Setup.'
  }
  if (!figureIssue && configuration?.definitions.some(({ name, slot }) =>
    !name.trim() || name.trim() === `Dataset ${slot + 1}`,
  )) {
    figureIssue = 'Name the unlabeled series under Dataset options in Setup.'
  }
  if (!figureIssue && !longitudinal && !dataset.sections.every((section) => section.station != null)) {
    figureIssue = 'Check the Summary Table so every cross section has a station.'
  }
  return {
    inputIssues: { summary: summaryIssue, values: valuesIssue ?? (!summaryIssue || longitudinal ? figureIssue : null), comparison: null },
    figureIssue,
    configuration,
  }
}
