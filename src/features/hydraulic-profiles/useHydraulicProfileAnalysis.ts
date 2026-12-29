import { useMemo } from 'react'
import { buildHydraulicProfileDataset } from '../../core/hydraulic-profiles/buildHydraulicProfileDataset'
import { buildHydraulicLongitudinalScene, buildHydraulicLongitudinalSceneFromLines } from '../../core/hydraulic-profiles/buildHydraulicLongitudinalScene'
import { prepareLongitudinalComparison } from './hydraulicProfileSetupAnalysis'
import { profilePreviewConfiguration } from './hydraulicProfilePreview'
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
  sectionStationOverrides?: Record<string, number | null>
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
  sectionStationOverrides,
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
    const { configuration, structureSource } = profilePreviewConfiguration(parsedProfile.value, datasetConfiguration)
    const preview = buildHydraulicProfileDataset(parsedProfile.value, parsedSummary.value, {
      datasetConfiguration: configuration,
      stationAssignment: { requireCompleteMatch: true, overrides: sectionStationOverrides },
    })
    return { ...preview, structureSource }
  }, [datasetConfiguration, parsedProfile.value, parsedSummary.value, sectionStationOverrides])
  const selectedSection = useMemo(
    () => dataset.sections.find(({ id }) => id === selectedSectionId) ?? null,
    [dataset.sections, selectedSectionId],
  )
  const longitudinalConfiguration = useMemo(() =>
    profilePreviewConfiguration(parsedLongitudinal.value,
      longitudinalDatasetConfiguration === undefined ? datasetConfiguration : longitudinalDatasetConfiguration, true).configuration,
  [datasetConfiguration, longitudinalDatasetConfiguration, parsedLongitudinal.value])
  const comparisonReview = useMemo(() => longitudinalComparison
    ? prepareLongitudinalComparison(parsedLongitudinal.value, parsedComparison.value, longitudinalComparison, longitudinalConfiguration)
    : null, [longitudinalComparison, parsedLongitudinal.value, parsedComparison.value, longitudinalConfiguration])
  const longitudinalCandidate = useMemo(() => {
    const options = {
      conditionLabel: longitudinalConditionLabel,
      summaryRows: parsedSummary.value,
      culverts: longitudinalCulverts,
      initialStation: longitudinalInitialStation,
    }
    const comparisonLines = comparisonReview?.issue && longitudinalComparison
      && comparisonReview.primary.available.length && comparisonReview.comparison.available.length
      ? prepareLongitudinalComparison(parsedLongitudinal.value, parsedComparison.value,
        { ...longitudinalComparison, curveSet: 'all' }, longitudinalConfiguration).lines
      : comparisonReview?.lines
    if (comparisonLines?.length) {
      return buildHydraulicLongitudinalSceneFromLines(comparisonLines, {
        ...options, conditionLabel: 'Existing vs Proposed',
      })
    }
    return buildHydraulicLongitudinalScene(parsedLongitudinal.value, {
      ...options, configuration: longitudinalConfiguration,
    })
  },
    [
      comparisonReview,
      longitudinalComparison,
      longitudinalConditionLabel,
      longitudinalConfiguration,
      longitudinalCulverts,
      longitudinalInitialStation,
      parsedComparison.value,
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
    if (comparisonText?.trim() && comparisonReview?.issue) current.push(...warnings([comparisonReview.issue]))
    return current
  }, [
    comparisonText,
    comparisonReview?.warning,
    comparisonReview?.issue,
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
