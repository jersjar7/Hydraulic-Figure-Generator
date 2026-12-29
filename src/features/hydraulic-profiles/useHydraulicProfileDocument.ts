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
  LongitudinalComparisonCurveSet,
} from '../../core/types'
import type { HydraulicProfileFigureSettings } from './hydraulicProfileSettings'
import type { ChartMarkup } from '../../core/chartMarkup'
import type { HydraulicProfileProjectState } from './hydraulicProfileProjectFile'
import { createInitialHydraulicProfileDocument } from './hydraulicProfileDocument'
import {
  createHydraulicProfilePresetConfiguration, hydraulicProfileCondition, HYDRAULIC_PROFILE_PRESETS,
  type HydraulicProfilePresetId,
} from './hydraulicProfilePresets'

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
        if (key === 'profileText') edited.reviewedSources = { ...current.reviewedSources, 'cross-sections': false }
      } else if (key === 'longitudinalProfileText' || key === 'longitudinalDatasetConfiguration' || key === 'longitudinalComparison') {
        if (key === 'longitudinalProfileText' && current.longitudinalComparison?.primarySelection) {
          edited.longitudinalComparison = { ...current.longitudinalComparison, primarySelection: undefined }
        }
        if (key === 'longitudinalProfileText') edited.reviewedSources = { ...current.reviewedSources, longitudinal: false }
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

  const selectPreset = (view: HydraulicProfileView, id: HydraulicProfilePresetId) => {
    const preset = HYDRAULIC_PROFILE_PRESETS.find((option) => option.id === id)
    if (!preset) return
    const configuration = createHydraulicProfilePresetConfiguration(id)
    setSnapshot((current) => {
      const longitudinal = view === 'longitudinal'
      const label = longitudinal ? current.longitudinalConditionLabel ?? current.conditionLabel : current.conditionLabel
      const previous = longitudinal ? current.longitudinalDatasetConfiguration : current.datasetConfiguration
      const previousCondition = current.profileConditions?.[view] ?? hydraulicProfileCondition(label, previous)
      const conditionLabel = label && previousCondition === preset.condition ? label : preset.conditionLabel
      const profileConditions = { ...current.profileConditions, [view]: preset.condition }
      const reviewedSources = { ...current.reviewedSources, [view]: false }
      const steps = current.settings.profileTimesteps?.[view]
      const settings = steps && previousCondition !== preset.condition ? {
        ...current.settings,
        profileTimesteps: { ...current.settings.profileTimesteps, [view]: { ...steps, selected: '' } },
      } : current.settings
      if (!longitudinal) {
        return {
          ...current, conditionLabel, profileConditions, datasetConfiguration: configuration, reviewedSources, settings,
          longitudinalDatasetConfiguration: current.longitudinalDatasetConfiguration === undefined
            ? current.datasetConfiguration : current.longitudinalDatasetConfiguration,
          ...(current.longitudinalProfileText && current.longitudinalConditionLabel === undefined
            ? { longitudinalConditionLabel: current.conditionLabel } : {}),
        }
      }
      const comparison = current.longitudinalComparison
      const swap = comparison?.primaryCondition && comparison.primaryCondition !== preset.condition
      return {
        ...current, longitudinalConditionLabel: conditionLabel, profileConditions, longitudinalDatasetConfiguration: configuration, reviewedSources, settings,
        ...(comparison ? {
          longitudinalProfileText: swap ? comparison.profileText : current.longitudinalProfileText,
          longitudinalComparison: {
            ...comparison, primaryCondition: preset.condition,
            profileText: swap ? current.longitudinalProfileText : comparison.profileText,
            primarySelection: swap ? comparison.comparisonSelection : comparison.primarySelection,
            comparisonSelection: swap ? comparison.primarySelection : comparison.comparisonSelection,
          },
        } : {}),
      }
    })
  }

  return {
    snapshot,
    hydrationRevision,
    hydrate,
    reset,
    selectPreset,
    setConditionLabel: (view: HydraulicProfileView, value: string) =>
      setField(view === 'longitudinal' ? 'longitudinalConditionLabel' : 'conditionLabel', value),
    setSummaryText: ((value) => setField('summaryText', value)) as Dispatch<SetStateAction<string>>,
    setProfileText: ((value) => setField('profileText', value)) as Dispatch<SetStateAction<string>>,
    setLongitudinalProfileText: ((value) => setField('longitudinalProfileText', value)) as Dispatch<SetStateAction<string>>,
    setLongitudinalComparison: (value: SetStateAction<HydraulicLongitudinalComparison | undefined>) =>
      setField('longitudinalComparison', value),
    setComparisonCurveSet: (curveSet: LongitudinalComparisonCurveSet) => setSnapshot((current) => {
      const source = current.longitudinalComparison
      return source && source.curveSet !== curveSet
        ? { ...current, longitudinalComparison: { ...source, curveSet } }
        : current
    }),
    setView: ((value) => setField('view', value)) as Dispatch<SetStateAction<HydraulicProfileView>>,
    setDatasetConfiguration: ((value) => setField('datasetConfiguration', value)) as Dispatch<SetStateAction<HydraulicProfileDatasetConfiguration | null>>,
    setLongitudinalDatasetConfiguration: (value: HydraulicProfileDatasetConfiguration | null) =>
      setField('longitudinalDatasetConfiguration', value),
    markFigureReady: (view: HydraulicProfileView) =>
      setField('reviewedSources', (current) => ({ ...current, [view]: true })),
    setSelectedSectionId: ((value) => setField('selectedSectionId', value)) as Dispatch<SetStateAction<string>>,
    setCrossSectionCulverts: ((value) => setField('crossSectionCulverts', value)) as Dispatch<SetStateAction<HydraulicCrossSectionCulvert[]>>,
    setLongitudinalCulverts: ((value) => setField('longitudinalCulverts', value)) as Dispatch<SetStateAction<HydraulicLongitudinalCulvert[]>>,
    setSettings: ((value) => setField('settings', value)) as Dispatch<SetStateAction<HydraulicProfileFigureSettings>>,
    setSectionStation: (sectionId: string, station?: number | null) => setField('settings', (current) => {
      const sectionStationOverrides = { ...current.sectionStationOverrides }
      if (station === undefined) delete sectionStationOverrides[sectionId]
      else sectionStationOverrides[sectionId] = station
      return { ...current, sectionStationOverrides }
    }),
    setChartMarkup: ((value) => setField('chartMarkup', value)) as Dispatch<SetStateAction<ChartMarkup | undefined>>,
  }
}
