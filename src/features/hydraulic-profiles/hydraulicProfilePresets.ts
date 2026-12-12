import type { HydraulicProfileDatasetConfiguration, HydraulicProfileView, LongitudinalProfileCondition } from '../../core/types'

export type HydraulicProfilePresetId = 'existing' | 'proposed'
  | 'existing-100-year' | 'proposed-100-year' | 'proposed-current-events' | 'proposed-two-grounds'

export type HydraulicProfilePreset = {
  id: HydraulicProfilePresetId
  condition: LongitudinalProfileCondition
  view?: HydraulicProfileView
  label: string
  conditionLabel: string
  definitions: Array<{
    name: string
    kind: 'ground' | 'wse'
  }>
}

const standardPresets: HydraulicProfilePreset[] = [
  {
    id: 'existing',
    condition: 'existing',
    label: 'Ground + 2-, 100-, and 500-year',
    conditionLabel: 'Existing Conditions',
    definitions: [
      { name: 'Existing Ground', kind: 'ground' },
      { name: '2-year', kind: 'wse' },
      { name: '100-year', kind: 'wse' },
      { name: '500-year', kind: 'wse' },
    ],
  },
  {
    id: 'proposed',
    condition: 'proposed',
    label: 'Ground + 2-, 100-, 500-, and 2080 100-year',
    conditionLabel: 'Proposed Conditions',
    definitions: [
      { name: 'Proposed Ground', kind: 'ground' },
      { name: '2-year', kind: 'wse' },
      { name: '100-year', kind: 'wse' },
      { name: '500-year', kind: 'wse' },
      { name: '2080 100-year', kind: 'wse' },
    ],
  },
]

export const HYDRAULIC_PROFILE_PRESETS: HydraulicProfilePreset[] = [
  ...standardPresets,
  { ...standardPresets[1], id: 'proposed-current-events', label: standardPresets[0].label,
    definitions: standardPresets[1].definitions.slice(0, 4) },
  { ...standardPresets[1], id: 'proposed-two-grounds', view: 'longitudinal', label: 'Proposed and Existing ground + four WSEs',
    definitions: [standardPresets[1].definitions[0], standardPresets[0].definitions[0], ...standardPresets[1].definitions.slice(1)] },
  ...standardPresets.map((preset): HydraulicProfilePreset => ({
    ...preset, id: `${preset.condition}-100-year`, label: 'Ground + 100-year',
    definitions: [preset.definitions[0], preset.definitions[2]],
  })),
]

export function hydraulicProfileCondition(
  label: string,
  configuration: HydraulicProfileDatasetConfiguration | null | undefined,
): LongitudinalProfileCondition {
  const configuredPreset = HYDRAULIC_PROFILE_PRESETS.find(({ id }) =>
    matchesHydraulicProfilePreset(configuration ?? null, id),
  )
  if (configuredPreset) return configuredPreset.condition
  return /^\s*existing\b/i.test(label) ? 'existing' : 'proposed'
}

export function createHydraulicProfilePresetConfiguration(
  presetId: HydraulicProfilePresetId,
): HydraulicProfileDatasetConfiguration {
  const preset = HYDRAULIC_PROFILE_PRESETS.find(({ id }) => id === presetId)
    ?? HYDRAULIC_PROFILE_PRESETS[1]
  return {
    datasetsPerSection: preset.definitions.length,
    definitions: preset.definitions.map((definition, slot) => ({
      slot,
      ...definition,
    })),
    stationReferenceSlot: null,
  }
}

export function matchesHydraulicProfilePreset(
  configuration: HydraulicProfileDatasetConfiguration | null,
  presetId: HydraulicProfilePresetId,
) {
  if (!configuration) return false
  const preset = HYDRAULIC_PROFILE_PRESETS.find(({ id }) => id === presetId)
  if (!preset || configuration.definitions.length !== preset.definitions.length) return false
  return configuration.definitions.every((definition, slot) => (
      definition.slot === slot
      && definition.name === preset.definitions[slot].name
      && definition.kind === preset.definitions[slot].kind
    ))
}
