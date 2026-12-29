import { readProfileTimesteps } from './profileTimesteps'
import { HYDRAULIC_PROFILES_FIGURE_ID } from '../../core/figureIds'
import type { ChartMarkup } from '../../core/chartMarkup'
import { parseChartMarkup } from '../../core/projectFiles/chartMarkupValidation'
import { validTextOverrides } from '../../core/figureTextStyle'
import type {
  HydraulicCrossSectionCulvert,
  HydraulicLongitudinalComparison,
  HydraulicLongitudinalCulvert,
  HydraulicProfileDatasetConfiguration,
  HydraulicProfileDatasetDefinition,
  HydraulicProfileView,
  LongitudinalProfileCondition,
  LongitudinalProfileSelection,
} from '../../core/types'
import { isLongitudinalComparisonSlot } from '../../core/hydraulic-profiles/longitudinalProfileComparison'
import {
  createDefaultHydraulicProfileSettings,
  defaultHydraulicProfileLineStyle,
  PROFILE_TEXT_LABELS,
  type HydraulicProfileFigureSettings,
  type HydraulicProfileLineStyle,
} from './hydraulicProfileSettings'
import { HYDRAULIC_PROFILE_PRESETS } from './hydraulicProfilePresets'
import { assertValidChartStyle, validChartLegendPlacements } from '../../core/chartStyle'
import {
  hydraulicProfileChartAxes,
  hydraulicProfileChartLayout,
  hydraulicProfileChartLegend,
} from './hydraulicProfileChartStyle'
import {
  createDefaultLongitudinalStationingSettings,
  LONGITUDINAL_STATION_LABEL_PLACEMENTS,
} from '../../core/types'

export const HYDRAULIC_PROFILE_PROJECT_VERSION = 9

export type HydraulicProfileProjectState = {
  conditionLabel: string
  longitudinalConditionLabel?: string
  profileConditions?: Partial<Record<HydraulicProfileView, LongitudinalProfileCondition>>
  summaryText: string
  profileText: string
  longitudinalProfileText: string
  longitudinalComparison?: HydraulicLongitudinalComparison
  view: HydraulicProfileView
  selectedSectionId: string
  crossSectionCulverts: HydraulicCrossSectionCulvert[]
  longitudinalCulverts: HydraulicLongitudinalCulvert[]
  datasetConfiguration: HydraulicProfileDatasetConfiguration | null
  longitudinalDatasetConfiguration?: HydraulicProfileDatasetConfiguration | null
  reviewedSources?: Partial<Record<HydraulicProfileView, boolean>>
  settings: HydraulicProfileFigureSettings
  chartMarkup?: ChartMarkup
}

type Envelope = HydraulicProfileProjectState & {
  version: number
  figureId: typeof HYDRAULIC_PROFILES_FIGURE_ID
}

type LegacyMapping = {
  groundSlot: number
  surfaceSlots: number[]
}

function isLineStyle(value: unknown): value is HydraulicProfileLineStyle {
  if (!value || typeof value !== 'object') return false
  const style = value as Partial<HydraulicProfileLineStyle>
  return typeof style.color === 'string'
    && Number.isFinite(style.width)
    && Number(style.width) > 0
    && Array.isArray(style.dash)
    && style.dash.every(Number.isFinite)
}

function isLongitudinalSelection(value: unknown): value is LongitudinalProfileSelection | undefined {
  if (value === undefined) return true
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  return Object.entries(value).every(([role, index]) =>
    (role === 'ground' || role === 'wse') && Number.isSafeInteger(index) && index >= 0)
}

function isLongitudinalComparison(value: unknown): value is HydraulicLongitudinalComparison {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const setup = value as Partial<HydraulicLongitudinalComparison>
  return typeof setup.profileText === 'string'
    && (setup.enabled === undefined || typeof setup.enabled === 'boolean')
    && (setup.curveSet === undefined || setup.curveSet === 'all'
      || setup.curveSet === 'ground' || setup.curveSet === 'ground-and-100-year')
    && (setup.primaryCondition === null || setup.primaryCondition === 'existing' || setup.primaryCondition === 'proposed')
    && isLongitudinalSelection(setup.primarySelection)
    && isLongitudinalSelection(setup.comparisonSelection)
}

function isProfileLineSlot(slot: number) {
  return Number.isSafeInteger(slot) && (slot >= 0 || isLongitudinalComparisonSlot(slot))
}

function isComparisonLineOverrides(value: unknown) {
  if (value === undefined) return true
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  return Object.entries(value).every(([slot, entry]) =>
    isLongitudinalComparisonSlot(Number(slot))
    && String(Number(slot)) === slot
    && entry && typeof entry === 'object' && !Array.isArray(entry)
    && (entry.style === undefined || isLineStyle(entry.style))
    && (entry.visible === undefined || typeof entry.visible === 'boolean'))
}

function isConfiguration(value: unknown): value is HydraulicProfileDatasetConfiguration {
  if (!value || typeof value !== 'object') return false
  const configuration = value as Partial<HydraulicProfileDatasetConfiguration>
  if (!Number.isInteger(configuration.datasetsPerSection) || Number(configuration.datasetsPerSection) < 1) return false
  if (!Array.isArray(configuration.definitions) || configuration.definitions.length !== configuration.datasetsPerSection) return false
  const slots = new Set<number>()
  for (const candidate of configuration.definitions) {
    const definition = candidate as Partial<HydraulicProfileDatasetDefinition>
    if (
      !Number.isInteger(definition.slot)
      || Number(definition.slot) < 0
      || Number(definition.slot) >= Number(configuration.datasetsPerSection)
      || typeof definition.name !== 'string'
      || !['ground', 'wse', 'other'].includes(String(definition.kind))
    ) return false
    slots.add(Number(definition.slot))
  }
  return slots.size === configuration.datasetsPerSection
    && (configuration.stationReferenceSlot == null
      || slots.has(configuration.stationReferenceSlot))
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function isLongitudinalLabelPositions(
  value: unknown,
): value is HydraulicProfileFigureSettings['longitudinalStationing']['labelPositions'] {
  return Boolean(value)
    && typeof value === 'object'
    && !Array.isArray(value)
    && Object.values(value as Record<string, unknown>).every((position) => (
      Boolean(position)
      && typeof position === 'object'
      && isFiniteNumber((position as { offsetX?: unknown }).offsetX)
      && isFiniteNumber((position as { offsetY?: unknown }).offsetY)
    ))
}

function isDash(value: unknown): value is number[] {
  return Array.isArray(value) && value.every((item) => isFiniteNumber(item) && item >= 0)
}

function isLineLabelGroup(value: unknown, longitudinal: boolean): value is Record<number, string> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    && Object.entries(value).every(([slot, label]) => typeof label === 'string'
      && String(Number(slot)) === slot && isProfileLineSlot(Number(slot))
      && (longitudinal || Number(slot) >= 0))
}

function isCrossSectionCulvert(value: unknown): value is HydraulicCrossSectionCulvert {
  if (!value || typeof value !== 'object') return false
  const culvert = value as Partial<HydraulicCrossSectionCulvert>
  return typeof culvert.sectionId === 'string'
    && typeof culvert.name === 'string'
    && ['box', 'arch', 'circle', 'ellipse'].includes(String(culvert.kind))
    && isFiniteNumber(culvert.scour)
    && culvert.scour >= 0
    && isFiniteNumber(culvert.bed)
    && culvert.bed >= 0
    && (culvert.center == null || isFiniteNumber(culvert.center))
    && [culvert.width, culvert.height, culvert.span, culvert.rise, culvert.diameter]
      .every((item) => isFiniteNumber(item) && item > 0)
    && isFiniteNumber(culvert.legHeight)
    && culvert.legHeight >= 0
    && typeof culvert.color === 'string'
    && isFiniteNumber(culvert.lineWidth)
    && culvert.lineWidth > 0
    && isDash(culvert.dash)
}

function isLongitudinalCulvert(value: unknown): value is HydraulicLongitudinalCulvert {
  if (!value || typeof value !== 'object') return false
  const culvert = value as Partial<HydraulicLongitudinalCulvert>
  return typeof culvert.id === 'string'
    && typeof culvert.name === 'string'
    && [
      culvert.leftStation,
      culvert.rightStation,
      culvert.invertLeft,
      culvert.invertRight,
    ].every(isFiniteNumber)
    && Number(culvert.rightStation) > Number(culvert.leftStation)
    && isFiniteNumber(culvert.height)
    && culvert.height > 0
    && typeof culvert.color === 'string'
    && isFiniteNumber(culvert.lineWidth)
    && culvert.lineWidth > 0
    && isDash(culvert.dash)
}

function conditionGroundLabel(conditionLabel: string) {
  const condition = conditionLabel.replace(/\s*conditions?\s*/i, ' ').trim()
  return `${condition ? `${condition} ` : ''}Ground`
}

function migratePresetStationReference(
  configuration: HydraulicProfileDatasetConfiguration,
) {
  if (configuration.stationReferenceSlot !== 0) return configuration
  const matchesLegacyPreset = HYDRAULIC_PROFILE_PRESETS.some((preset) =>
    preset.definitions.length === configuration.definitions.length
    && configuration.definitions.every((definition, slot) => (
      definition.slot === slot
      && definition.name === preset.definitions[slot].name
      && definition.kind === preset.definitions[slot].kind
    )),
  )
  return matchesLegacyPreset
    ? { ...configuration, stationReferenceSlot: null }
    : configuration
}

function legacyConfiguration(parsed: Record<string, unknown>) {
  const eventNames = parsed.eventNames
  const mapping = parsed.datasetMapping as Partial<LegacyMapping> | null | undefined
  if (
    !Array.isArray(eventNames)
    || eventNames.length === 0
    || !eventNames.every((name) => typeof name === 'string')
  ) throw new Error('The saved SMS profile inputs are malformed.')
  const count = eventNames.length + 1
  const validMapping = mapping
    && Number.isInteger(mapping.groundSlot)
    && Array.isArray(mapping.surfaceSlots)
    && mapping.surfaceSlots.length === eventNames.length
    && mapping.surfaceSlots.every((slot) => Number.isInteger(slot))
  const groundSlot = validMapping ? Number(mapping.groundSlot) : 0
  const surfaceSlots = validMapping
    ? mapping.surfaceSlots!.map(Number)
    : eventNames.map((_, index) => index + 1)
  const definitions: HydraulicProfileDatasetDefinition[] = Array.from(
    { length: count },
    (_, slot) => ({ slot, name: `Dataset ${slot + 1}`, kind: 'other' }),
  )
  definitions[groundSlot] = {
    slot: groundSlot,
    name: conditionGroundLabel(String(parsed.conditionLabel ?? '')),
    kind: 'ground',
  }
  surfaceSlots.forEach((slot, index) => {
    definitions[slot] = { slot, name: String(eventNames[index]), kind: 'wse' }
  })
  return {
    configuration: {
      datasetsPerSection: count,
      definitions,
      stationReferenceSlot: groundSlot,
    } satisfies HydraulicProfileDatasetConfiguration,
    mapping: { groundSlot, surfaceSlots },
  }
}

function hydrateSettings(
  value: unknown,
  legacyMapping: LegacyMapping | null = null,
  view: HydraulicProfileView = 'cross-sections',
): HydraulicProfileFigureSettings {
  if (!value || typeof value !== 'object') throw new Error('Profile settings are missing.')
  const incoming = value as Partial<HydraulicProfileFigureSettings> & {
    groundStyle?: HydraulicProfileLineStyle
    surfaceStyles?: HydraulicProfileLineStyle[]
  }
  const defaults = createDefaultHydraulicProfileSettings()
  const incomingStationing = incoming.longitudinalStationing
  const lineLabels = incoming.lineLabels
  const stations = incoming.sectionStationOverrides
  if (stations !== undefined && (!stations || typeof stations !== 'object' || Array.isArray(stations)
    || Object.entries(stations).some(([id, station]) => !/^profile-section-\d+$/.test(id) || (station !== null && !isFiniteNumber(station))))) {
    throw new Error('Cross-section station overrides are malformed.')
  }
  if (!isComparisonLineOverrides(incoming.comparisonLineOverrides)) throw new Error('Comparison line styles are malformed.')
  if (incoming.comparisonLineOrder !== undefined && (
    !Array.isArray(incoming.comparisonLineOrder)
    || !incoming.comparisonLineOrder.every(isProfileLineSlot)
    || new Set(incoming.comparisonLineOrder).size !== incoming.comparisonLineOrder.length
  )) throw new Error('Comparison line order is malformed.')
  if (!validChartLegendPlacements(incoming.legendPlacements)) throw new Error('Profile legend placements are malformed.')
  if (!validTextOverrides(incoming.textStyles, PROFILE_TEXT_LABELS)) throw new Error('Profile text styles are malformed.')
  if (incoming.figureSubtitles !== undefined && (
    !incoming.figureSubtitles || typeof incoming.figureSubtitles !== 'object' || Array.isArray(incoming.figureSubtitles)
    || Object.values(incoming.figureSubtitles).some((subtitle) => typeof subtitle !== 'string')
  )) throw new Error('Profile subtitles are malformed.')
  if (lineLabels !== undefined && (
    !lineLabels || typeof lineLabels !== 'object' || Array.isArray(lineLabels)
    || Object.entries(lineLabels).some(([view, labels]) =>
      (view !== 'cross-sections' && view !== 'longitudinal') || !isLineLabelGroup(labels, view === 'longitudinal'),
    )
  )) throw new Error('Profile legend labels are malformed.')
  let lineStyles = Array.isArray(incoming.lineStyles)
    ? incoming.lineStyles.map((style, slot) => ({
        ...defaultHydraulicProfileLineStyle(slot),
        ...style,
      }))
    : [...defaults.lineStyles]
  if (legacyMapping) {
    const requiredCount = Math.max(
      legacyMapping.groundSlot,
      ...legacyMapping.surfaceSlots,
    ) + 1
    lineStyles = Array.from({ length: Math.max(requiredCount, defaults.lineStyles.length) }, (_, slot) =>
      defaultHydraulicProfileLineStyle(slot),
    )
    if (isLineStyle(incoming.groundStyle)) {
      lineStyles[legacyMapping.groundSlot] = incoming.groundStyle
    }
    legacyMapping.surfaceSlots.forEach((slot, index) => {
      const style = incoming.surfaceStyles?.[index]
      if (isLineStyle(style)) lineStyles[slot] = style
    })
  }
  const settings: HydraulicProfileFigureSettings = {
    ...defaults,
    ...incoming,
    ...(incoming.profileTimesteps !== undefined && { profileTimesteps: readProfileTimesteps(incoming.profileTimesteps) }),
    // Older projects stored one elevation range for both views. Keep it on the
    // saved view and let the other view start with its own automatic range.
    ...(!Object.hasOwn(incoming, 'longitudinalYMinimum') && !Object.hasOwn(incoming, 'longitudinalYMaximum') &&
      view === 'longitudinal' ? {
        longitudinalYMinimum: incoming.yMinimum ?? null,
        longitudinalYMaximum: incoming.yMaximum ?? null,
        yMinimum: null,
        yMaximum: null,
      } : {}),
    earthFillGroundSlot: Number.isInteger(incoming.earthFillGroundSlot)
      ? Number(incoming.earthFillGroundSlot)
      : null,
    clipWseAtGround: typeof incoming.clipWseAtGround === 'boolean'
      ? incoming.clipWseAtGround
      : defaults.clipWseAtGround,
    wseClippingGroundSlot: Number.isInteger(incoming.wseClippingGroundSlot)
      ? Number(incoming.wseClippingGroundSlot)
      : null,
    inundationGroundSlot: Number.isInteger(incoming.inundationGroundSlot)
      ? Number(incoming.inundationGroundSlot)
      : null,
    inundationSurfaceSlot: Number.isInteger(incoming.inundationSurfaceSlot)
      ? Number(incoming.inundationSurfaceSlot)
      : null,
    lineStyles,
    lineVisibility: Array.isArray(incoming.lineVisibility)
      ? incoming.lineVisibility.map((visible) => visible !== false)
      : [...defaults.lineVisibility],
    lineOrder: Array.isArray(incoming.lineOrder)
      && incoming.lineOrder.every((slot) => Number.isInteger(slot) && Number(slot) >= 0)
      && new Set(incoming.lineOrder).size === incoming.lineOrder.length
      ? incoming.lineOrder.map(Number)
      : [...defaults.lineOrder],
    longitudinalStationing: {
      ...createDefaultLongitudinalStationingSettings(),
      ...(incomingStationing ?? {}),
      labelPositions: incomingStationing?.labelPositions == null
        ? {}
        : isLongitudinalLabelPositions(incomingStationing.labelPositions)
          ? incomingStationing.labelPositions
          : (() => { throw new Error('Profile station-label positions are malformed.') })(),
    },
  }
  if (
    typeof settings.reverseCrossSectionAxis !== 'boolean'
    || typeof settings.reverseLongitudinalAxis !== 'boolean'
  ) throw new Error('Profile direction settings must be boolean values.')
  if (typeof settings.longitudinalStationing.showCrossSectionMarkers !== 'boolean') {
    throw new Error('Profile cross-section marker visibility must be a boolean value.')
  }
  if (
    !Number.isFinite(settings.fontSize)
    || [settings.groundFillOpacity, settings.waterFillOpacity]
      .some((value) => !Number.isFinite(value) || value < 0 || value > 100)
    || [settings.xMinimum, settings.xMaximum, settings.longitudinalXMinimum, settings.longitudinalXMaximum,
      settings.longitudinalYMinimum, settings.longitudinalYMaximum]
      .some((value) => value !== null && !Number.isFinite(value))
    || settings.fontSize < 8
    || settings.lineStyles.length === 0
    || settings.lineStyles.some((style) => !isLineStyle(style))
    || (settings.longitudinalStationing.initialStation != null
      && !Number.isFinite(settings.longitudinalStationing.initialStation))
    || !LONGITUDINAL_STATION_LABEL_PLACEMENTS.includes(
      settings.longitudinalStationing.labelPlacement,
    )
    || typeof settings.longitudinalStationing.avoidLabelOverlap !== 'boolean'
    || typeof settings.longitudinalStationing.staggerLabels !== 'boolean'
  ) throw new Error('Profile settings contain invalid numeric values.')
  assertValidChartStyle({
    layout: hydraulicProfileChartLayout(settings),
    legend: hydraulicProfileChartLegend(settings),
    axes: hydraulicProfileChartAxes(settings),
    lines: settings.lineStyles,
  })
  return settings
}

export function serializeHydraulicProfileProject(state: HydraulicProfileProjectState) {
  const envelope: Envelope = {
    version: HYDRAULIC_PROFILE_PROJECT_VERSION,
    figureId: HYDRAULIC_PROFILES_FIGURE_ID,
    ...state,
    ...(state.chartMarkup ? { chartMarkup: parseChartMarkup(state.chartMarkup) } : {}),
  }
  return JSON.stringify(envelope, null, 2)
}

export function parseHydraulicProfileProject(text: string): HydraulicProfileProjectState {
  const parsed = JSON.parse(text) as Partial<Envelope> & Record<string, unknown>
  if (parsed.figureId !== HYDRAULIC_PROFILES_FIGURE_ID) throw new Error('This is not a Hydraulic Profiles & Sections project file.')
  if (![1, 2, 3, 4, 5, 6, 7, 8, HYDRAULIC_PROFILE_PROJECT_VERSION].includes(Number(parsed.version))) {
    throw new Error(`Hydraulic profile project version ${String(parsed.version)} is not supported.`)
  }
  if (
    typeof parsed.conditionLabel !== 'string'
    || (parsed.longitudinalConditionLabel !== undefined && typeof parsed.longitudinalConditionLabel !== 'string')
    || typeof parsed.summaryText !== 'string'
    || typeof parsed.profileText !== 'string'
  ) throw new Error('The saved SMS profile inputs are malformed.')
  if (parsed.longitudinalComparison !== undefined && !isLongitudinalComparison(parsed.longitudinalComparison)) {
    throw new Error('The saved longitudinal comparison source is malformed.')
  }
  if (parsed.profileConditions !== undefined && (
    !parsed.profileConditions || typeof parsed.profileConditions !== 'object' || Array.isArray(parsed.profileConditions)
    || Object.entries(parsed.profileConditions).some(([view, condition]) =>
      (view !== 'cross-sections' && view !== 'longitudinal') || (condition !== 'existing' && condition !== 'proposed'))
  )) throw new Error('The saved profile conditions are malformed.')
  if (parsed.version === 1 || parsed.version === 2) {
    const legacy = legacyConfiguration(parsed)
    return {
      conditionLabel: parsed.conditionLabel,
      summaryText: parsed.summaryText,
      profileText: parsed.profileText,
      longitudinalProfileText: '',
      view: 'cross-sections',
      selectedSectionId: typeof parsed.selectedSectionId === 'string' ? parsed.selectedSectionId : '',
      crossSectionCulverts: [],
      longitudinalCulverts: [],
      datasetConfiguration: legacy.configuration,
      settings: hydrateSettings(parsed.settings, legacy.mapping),
    }
  }
  const datasetConfiguration = parsed.datasetConfiguration == null
    ? null
    : isConfiguration(parsed.datasetConfiguration)
      ? Number(parsed.version) === 3
        ? migratePresetStationReference(parsed.datasetConfiguration)
        : parsed.datasetConfiguration
      : (() => { throw new Error('The saved dataset definitions are malformed.') })()
  const crossSectionCulverts = parsed.crossSectionCulverts == null
    ? []
    : Array.isArray(parsed.crossSectionCulverts)
      && parsed.crossSectionCulverts.every(isCrossSectionCulvert)
      ? parsed.crossSectionCulverts
      : (() => { throw new Error('The saved cross-section culverts are malformed.') })()
  const longitudinalCulverts = parsed.longitudinalCulverts == null
    ? []
    : Array.isArray(parsed.longitudinalCulverts)
      && parsed.longitudinalCulverts.every(isLongitudinalCulvert)
      ? parsed.longitudinalCulverts
      : (() => { throw new Error('The saved longitudinal culverts are malformed.') })()
  return {
    conditionLabel: parsed.conditionLabel,
    ...(parsed.longitudinalConditionLabel !== undefined ? { longitudinalConditionLabel: parsed.longitudinalConditionLabel } : {}),
    ...(parsed.profileConditions !== undefined ? { profileConditions: parsed.profileConditions } : {}),
    summaryText: parsed.summaryText,
    profileText: parsed.profileText,
    longitudinalProfileText: typeof parsed.longitudinalProfileText === 'string' ? parsed.longitudinalProfileText : '',
    ...(parsed.longitudinalComparison !== undefined ? { longitudinalComparison: parsed.longitudinalComparison } : {}),
    view: parsed.view === 'longitudinal' ? 'longitudinal' : 'cross-sections',
    selectedSectionId: typeof parsed.selectedSectionId === 'string' ? parsed.selectedSectionId : '',
    crossSectionCulverts,
    longitudinalCulverts,
    datasetConfiguration,
    ...(parsed.longitudinalDatasetConfiguration !== undefined ? {
      longitudinalDatasetConfiguration: parsed.longitudinalDatasetConfiguration === null
        ? null
        : isConfiguration(parsed.longitudinalDatasetConfiguration)
          ? parsed.longitudinalDatasetConfiguration
          : (() => { throw new Error('The saved longitudinal dataset definitions are malformed.') })(),
    } : {}),
    ...(parsed.reviewedSources ? {
      reviewedSources: {
        ...(parsed.reviewedSources['cross-sections'] === undefined ? {} : {
          'cross-sections': parsed.reviewedSources['cross-sections'] === true,
        }),
        ...(parsed.reviewedSources.longitudinal === undefined ? {} : {
          longitudinal: parsed.reviewedSources.longitudinal === true,
        }),
      },
    } : {}),
    settings: hydrateSettings(parsed.settings, null, parsed.view),
    ...(parsed.chartMarkup !== undefined ? { chartMarkup: parseChartMarkup(parsed.chartMarkup) } : {}),
  }
}
