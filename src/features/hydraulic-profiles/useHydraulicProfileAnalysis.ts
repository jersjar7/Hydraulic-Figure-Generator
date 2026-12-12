import { useMemo } from 'react'
import { buildHydraulicProfileDataset, createHydraulicProfileDatasetConfiguration } from '../../core/hydraulic-profiles/buildHydraulicProfileDataset'
import { buildHydraulicLongitudinalScene, buildHydraulicLongitudinalSceneFromLines } from '../../core/hydraulic-profiles/buildHydraulicLongitudinalScene'
import { applySmsProfileHeaderNames, prepareLongitudinalComparison } from './hydraulicProfileSetupAnalysis'
import {
  parseSmsProfileValues,
  parseSmsSummaryTable,
} from '../../core/hydraulic-profiles/smsClipboard'
import type {
  HydraulicLongitudinalCulvert,
  HydraulicLongitudinalComparison,
  HydraulicProfileDatasetConfiguration,
  IngestNotice,
} from '../../core/types'

type Options = {
  longitudinalConditionLabel: string
  summaryText: string
  profileText: string
  longitudinalProfileText: string
  longitudinalComparison?: HydraulicLongitudinalComparison
  datasetConfiguration: HydraulicProfileDatasetConfiguration | null
  longitudinalDatasetConfiguration?: HydraulicProfileDatasetConfiguration | null
  selectedSectionId: string
  longitudinalCulverts: HydraulicLongitudinalCulvert[]
  longitudinalInitialStation: number | null
}

export function useHydraulicProfileAnalysis({
  longitudinalConditionLabel,
  summaryText,
  profileText,
  longitudinalProfileText,
  longitudinalComparison,
  datasetConfiguration,
  longitudinalDatasetConfiguration,
  selectedSectionId,
  longitudinalCulverts,
  longitudinalInitialStation,
}: Options) {
  const parsedSummary = useMemo(
    () => parseSmsSummaryTable(summaryText),
    [summaryText],
  )
  const parsedProfile = useMemo(
    () => parseSmsProfileValues(profileText),
    [profileText],
  )
  const parsedLongitudinal = useMemo(
    () => parseSmsProfileValues(longitudinalProfileText),
    [longitudinalProfileText],
  )
  const comparisonText = longitudinalComparison?.profileText
  const parsedComparison = useMemo(() => parseSmsProfileValues(comparisonText ?? ''), [comparisonText])
  const dataset = useMemo(() => {
    const configuration = applySmsProfileHeaderNames(datasetConfiguration, parsedProfile.value)
    const build = (configuration: HydraulicProfileDatasetConfiguration | null) =>
      buildHydraulicProfileDataset(parsedProfile.value, parsedSummary.value, { datasetConfiguration: configuration })
    const initial = build(configuration)
    const grounds = configuration?.definitions.filter(({ kind }) => kind === 'ground')
    if (configuration && initial.mappingStatus.referenceSlot == null && grounds?.length === 1) {
      return build({ ...configuration, stationReferenceSlot: grounds[0].slot })
    }
    return initial
  }, [datasetConfiguration, parsedProfile.value, parsedSummary.value])
  const selectedSection = useMemo(
    () => dataset.sections.find(({ id }) => id === selectedSectionId) ?? null,
    [dataset.sections, selectedSectionId],
  )
  const rawLongitudinalConfiguration = useMemo(() => {
    const saved = longitudinalDatasetConfiguration === undefined ? datasetConfiguration : longitudinalDatasetConfiguration
    return saved ?? (parsedLongitudinal.value.length
      ? createHydraulicProfileDatasetConfiguration(parsedLongitudinal.value.length)
      : null)
  }, [datasetConfiguration, longitudinalDatasetConfiguration, parsedLongitudinal.value.length])
  const longitudinalConfiguration = useMemo(() =>
    applySmsProfileHeaderNames(rawLongitudinalConfiguration, parsedLongitudinal.value),
  [rawLongitudinalConfiguration, parsedLongitudinal.value])
  const comparisonReview = useMemo(() => longitudinalComparison
    ? prepareLongitudinalComparison(parsedLongitudinal.value, parsedComparison.value, longitudinalComparison, rawLongitudinalConfiguration)
    : null, [longitudinalComparison, parsedLongitudinal.value, parsedComparison.value, rawLongitudinalConfiguration])
  const longitudinalCandidate = useMemo(() => {
    const options = {
      conditionLabel: longitudinalConditionLabel,
      summaryRows: parsedSummary.value,
      culverts: longitudinalCulverts,
      initialStation: longitudinalInitialStation,
    }
    if (comparisonReview) {
      return comparisonReview.issue ? null : buildHydraulicLongitudinalSceneFromLines(comparisonReview.lines, {
        ...options, conditionLabel: 'Existing vs Proposed',
      })
    }
    return buildHydraulicLongitudinalScene(parsedLongitudinal.value, {
      ...options, configuration: longitudinalConfiguration,
    })
  },
    [
      comparisonReview,
      longitudinalConditionLabel,
      longitudinalConfiguration,
      longitudinalCulverts,
      longitudinalInitialStation,
      parsedLongitudinal.value,
      parsedSummary.value,
    ],
  )
  const notices = useMemo(() => {
    const current: IngestNotice[] = []
    const warnings = (texts: string[]) => texts.map((text): IngestNotice => ({
      level: 'warning',
      text,
    }))
    if (summaryText.trim()) current.push(...warnings(parsedSummary.warnings))
    if (profileText.trim()) {
      current.push(...warnings(parsedProfile.warnings))
      current.push(...warnings(dataset.warnings))
    }
    if (longitudinalProfileText.trim()) {
      current.push(...warnings(parsedLongitudinal.warnings))
      current.push(...warnings(longitudinalCandidate?.warnings ?? []))
    }
    if (comparisonText?.trim()) current.push(...warnings(parsedComparison.warnings))
    if (comparisonReview?.warning) current.push(...warnings([comparisonReview.warning]))
    return current
  }, [
    comparisonText,
    comparisonReview?.warning,
    dataset.warnings,
    longitudinalCandidate?.warnings,
    longitudinalProfileText,
    parsedComparison.warnings,
    parsedLongitudinal.warnings,
    parsedProfile.warnings,
    parsedSummary.warnings,
    profileText,
    summaryText,
  ])

  return {
    parsedSummary,
    parsedProfile,
    parsedLongitudinal,
    parsedComparison,
    comparisonReview,
    dataset,
    selectedSection,
    longitudinalCandidate,
    longitudinalConfiguration,
    notices,
  }
}
