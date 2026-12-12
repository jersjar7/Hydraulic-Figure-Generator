import type {
  HydraulicLongitudinalComparison,
  HydraulicProfileDatasetConfiguration,
  LongitudinalProfileSelection,
  SmsProfileSeries,
} from '../../core/types'
import {
  otherLongitudinalCondition,
  reviewLongitudinalComparison,
  reviewLongitudinalProfileSource,
} from '../../core/hydraulic-profiles/longitudinalProfileComparison'
import { HYDRAULIC_PROFILE_PRESETS, matchesHydraulicProfilePreset } from './hydraulicProfilePresets'

export function applySmsProfileHeaderNames(
  configuration: HydraulicProfileDatasetConfiguration | null,
  series: SmsProfileSeries[],
) {
  if (!configuration || !series.some(({ sourceLabel }) => sourceLabel)) return configuration
  const preset = HYDRAULIC_PROFILE_PRESETS.some(({ id }) => matchesHydraulicProfilePreset(configuration, id))
  return {
    ...configuration,
    definitions: configuration.definitions.map((definition) => {
      const names = new Set(series
        .filter((_, index) => index % configuration.datasetsPerSection === definition.slot)
        .flatMap(({ sourceLabel }) => sourceLabel ? [sourceLabel] : []))
      return names.size === 1 && (preset || definition.name === `Dataset ${definition.slot + 1}`)
        ? { ...definition, name: [...names][0] } : definition
    }),
  }
}

function selectComparisonSeries(
  series: SmsProfileSeries[],
  definitions: Pick<HydraulicProfileDatasetConfiguration['definitions'][number], 'kind' | 'name'>[] | undefined,
  selected: LongitudinalProfileSelection | undefined,
): LongitudinalProfileSelection {
  const detected = reviewLongitudinalProfileSource(series)
  const presetColumn = (index: number) => series[index]?.sourceLabel ? undefined : series[index]?.sourceIndex
  const matchesCount = definitions?.length === series.length
  return {
    ground: selected?.ground ?? detected.ground ?? (matchesCount
      ? presetColumn(definitions.findIndex(({ kind }) => kind === 'ground')) : undefined),
    wse: selected?.wse ?? detected.wse ?? (matchesCount
      ? presetColumn(definitions.findIndex(({ kind, name }) => kind === 'wse' && /^100-year(?: WSE)?$/i.test(name.trim())))
      : undefined),
  }
}

export function prepareLongitudinalComparison(
  primary: SmsProfileSeries[],
  secondary: SmsProfileSeries[],
  setup: HydraulicLongitudinalComparison,
  primaryConfiguration: HydraulicProfileDatasetConfiguration | null,
) {
  const condition = setup.primaryCondition && otherLongitudinalCondition(setup.primaryCondition)
  const presets = HYDRAULIC_PROFILE_PRESETS.filter((preset) =>
    preset.condition === condition && preset.definitions.length === secondary.length)
  return reviewLongitudinalComparison(primary, secondary, {
    ...setup,
    primarySelection: selectComparisonSeries(primary, primaryConfiguration?.definitions.toSorted((a, b) => a.slot - b.slot), setup.primarySelection),
    comparisonSelection: selectComparisonSeries(secondary, presets.length === 1 ? presets[0].definitions : undefined, setup.comparisonSelection),
  })
}
