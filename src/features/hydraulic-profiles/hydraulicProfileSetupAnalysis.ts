import type {
  HydraulicLongitudinalComparison,
  HydraulicProfileDatasetConfiguration,
  HydraulicProfileDatasetDefinition,
  LongitudinalProfileCondition,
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
  definitions: HydraulicProfileDatasetDefinition[] | undefined,
  selected: LongitudinalProfileSelection | undefined,
): LongitudinalProfileSelection {
  const detected = reviewLongitudinalProfileSource(series)
  const presetColumn = (slot: number | undefined) => {
    const column = detected.available.find(({ sourceIndex }) => sourceIndex === slot)
    return column?.sourceLabel ? undefined : column?.sourceIndex
  }
  return {
    ground: selected?.ground ?? detected.ground ?? presetColumn(definitions?.find(({ kind }) => kind === 'ground')?.slot),
    wse: selected?.wse ?? detected.wse ?? presetColumn(definitions?.find(
      ({ kind, name }) => kind === 'wse' && /^(?:(?:Existing|Proposed) )?100-year(?: WSE)?$/i.test(name.trim()),
    )?.slot),
  }
}

function comparisonDefinitions(
  series: SmsProfileSeries[],
  condition: LongitudinalProfileCondition | null,
  configuration?: HydraulicProfileDatasetConfiguration | null,
) {
  const definitions = configuration?.definitions
  if (definitions?.length === series.length) return definitions
  // Setup can contain extra empty dataset rows beyond the columns supplied by SMS.
  if (definitions && definitions.length > series.length && definitions.slice(series.length).every(
    ({ name, slot, kind }) => kind === 'other' && name === `Dataset ${slot + 1}`,
  )) return definitions.slice(0, series.length)
  const preset = HYDRAULIC_PROFILE_PRESETS.find(
    (item) => item.condition === condition && item.definitions.length === series.length,
  )
  return preset?.definitions.map((definition, slot) => ({ ...definition, slot }))
}

export function prepareLongitudinalComparison(
  primary: SmsProfileSeries[],
  secondary: SmsProfileSeries[],
  setup: HydraulicLongitudinalComparison,
  primaryConfiguration: HydraulicProfileDatasetConfiguration | null,
) {
  const condition = setup.primaryCondition
  const other = condition && otherLongitudinalCondition(condition)
  const primaryDefinitions = comparisonDefinitions(primary, condition, primaryConfiguration)
  const secondaryDefinitions = comparisonDefinitions(secondary, other)?.map((definition) => {
    const header = secondary.find(({ sourceIndex }) => sourceIndex === definition.slot)?.sourceLabel
    return header ? { ...definition, name: header } : definition
  })
  return reviewLongitudinalComparison(primary, secondary, {
    ...setup,
    primarySelection: selectComparisonSeries(primary, primaryDefinitions, setup.primarySelection),
    comparisonSelection: selectComparisonSeries(secondary, secondaryDefinitions, setup.comparisonSelection),
  }, { primary: primaryDefinitions, comparison: secondaryDefinitions })
}
