import {
  useCallback,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react'
import type {
  HydraulicCrossSectionCulvert,
  HydraulicLongitudinalComparison,
  HydraulicLongitudinalCulvert,
  HydraulicProfileDatasetConfiguration,
  HydraulicProfileView,
} from '../../core/types'
import type { HydraulicProfileFigureSettings } from './hydraulicProfileSettings'
import type { ChartMarkup } from '../../core/chartMarkup'
import type { HydraulicProfileProjectState } from './hydraulicProfileProjectFile'
import { createInitialHydraulicProfileDocument } from './hydraulicProfileDocument'

export function useHydraulicProfileDocument() {
  const [snapshot, setSnapshot] = useState(createInitialHydraulicProfileDocument)
  const [hydrationRevision, setHydrationRevision] = useState(0)

  const setField = useCallback(<Key extends keyof HydraulicProfileProjectState>(
    key: Key,
    value: SetStateAction<HydraulicProfileProjectState[Key]>,
  ) => {
    setSnapshot((current) => {
      const next = typeof value === 'function'
        ? (value as (previous: HydraulicProfileProjectState[Key]) => HydraulicProfileProjectState[Key])(current[key])
        : value
      if (Object.is(current[key], next)) return current
      const edited = { ...current, [key]: next }
      if (key === 'summaryText') edited.reviewedSources = { ...current.reviewedSources, 'cross-sections': false }
      else if (key === 'profileText' || key === 'datasetConfiguration') {
        // Older files shared one configuration. Detach it before changing the section mapping.
        edited.longitudinalDatasetConfiguration ??= current.longitudinalDatasetConfiguration === undefined
          ? current.datasetConfiguration
          : null
        edited.reviewedSources = { ...current.reviewedSources, 'cross-sections': false }
      } else if (key === 'longitudinalProfileText' || key === 'longitudinalDatasetConfiguration' || key === 'longitudinalComparison') {
        if (key === 'longitudinalProfileText' && current.longitudinalComparison?.primarySelection) {
          edited.longitudinalComparison = { ...current.longitudinalComparison, primarySelection: undefined }
        }
        edited.reviewedSources = { ...current.reviewedSources, longitudinal: false }
      }
      return edited
    })
  }, [])

  const hydrate = useCallback((next: HydraulicProfileProjectState) => {
    setSnapshot(next)
    setHydrationRevision((revision) => revision + 1)
  }, [])

  const reset = useCallback(() => {
    setSnapshot(createInitialHydraulicProfileDocument())
    setHydrationRevision((revision) => revision + 1)
  }, [])

  return {
    snapshot,
    hydrationRevision,
    hydrate,
    reset,
    setConditionLabel: ((value) => setField('conditionLabel', value)) as Dispatch<SetStateAction<string>>,
    setSummaryText: ((value) => setField('summaryText', value)) as Dispatch<SetStateAction<string>>,
    setProfileText: ((value) => setField('profileText', value)) as Dispatch<SetStateAction<string>>,
    setLongitudinalProfileText: ((value) => setField('longitudinalProfileText', value)) as Dispatch<SetStateAction<string>>,
    setLongitudinalComparison: (value: SetStateAction<HydraulicLongitudinalComparison | undefined>) =>
      setField('longitudinalComparison', value),
    setView: ((value) => setField('view', value)) as Dispatch<SetStateAction<HydraulicProfileView>>,
    setDatasetConfiguration: ((value) => setField('datasetConfiguration', value)) as Dispatch<SetStateAction<HydraulicProfileDatasetConfiguration | null>>,
    setLongitudinalDatasetConfiguration: (value: HydraulicProfileDatasetConfiguration | null) =>
      setField('longitudinalDatasetConfiguration', value),
    confirmSourceReview: (view: HydraulicProfileView) =>
      setField('reviewedSources', (current) => ({ ...current, [view]: true })),
    setSelectedSectionId: ((value) => setField('selectedSectionId', value)) as Dispatch<SetStateAction<string>>,
    setCrossSectionCulverts: ((value) => setField('crossSectionCulverts', value)) as Dispatch<SetStateAction<HydraulicCrossSectionCulvert[]>>,
    setLongitudinalCulverts: ((value) => setField('longitudinalCulverts', value)) as Dispatch<SetStateAction<HydraulicLongitudinalCulvert[]>>,
    setSettings: ((value) => setField('settings', value)) as Dispatch<SetStateAction<HydraulicProfileFigureSettings>>,
    setChartMarkup: ((value) => setField('chartMarkup', value)) as Dispatch<SetStateAction<ChartMarkup | undefined>>,
  }
}
