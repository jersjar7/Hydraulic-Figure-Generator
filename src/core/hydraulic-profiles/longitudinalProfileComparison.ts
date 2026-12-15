import type {
  HydraulicLongitudinalComparison,
  HydraulicProfileDatasetDefinition,
  HydraulicProfileLine,
  LongitudinalProfileCondition,
  LongitudinalProfileSelection,
  SmsProfileSeries,
} from '../contracts/hydraulicProfile'

const COMPARISON_SLOTS = { ground: -1, wse: -2 } as const

export function isLongitudinalComparisonSlot(slot: number) {
  return Number.isSafeInteger(slot) && slot < 0
}

export const LONGITUDINAL_CONDITIONS = { existing: 'Existing', proposed: 'Proposed' } as const

export function otherLongitudinalCondition(condition: LongitudinalProfileCondition): LongitudinalProfileCondition {
  return condition === 'existing' ? 'proposed' : 'existing'
}

function uniqueNamedSeries(series: SmsProfileSeries[], matches: (name: string) => boolean) {
  const matchesByName = series.filter(({ sourceLabel }) => sourceLabel && matches(sourceLabel.replaceAll('_', ' ')))
  return matchesByName.length === 1 ? matchesByName[0].sourceIndex : undefined
}

export function reviewLongitudinalProfileSource(
  series: SmsProfileSeries[],
  selection: LongitudinalProfileSelection = {},
) {
  const available = series.filter(({ elevations }) => elevations.some((value) => value != null))
  const ground = selection.ground ?? uniqueNamedSeries(available, (name) =>
    /\b(?:ground|topography|bathymetry|bed elevation)\b/i.test(name) && !/\b(?:wse|water)\b/i.test(name),
  )
  const wse = selection.wse ?? uniqueNamedSeries(available, (name) =>
    /\b100\s*-?\s*(?:years?|yrs?)\b/i.test(name)
    && !/\b(?:future|20\d{2}|21\d{2}|ground|depth|velocity|discharge|shear)\b/i.test(name),
  )
  return { available, ground, wse }
}

function sourceLines(
  series: SmsProfileSeries[],
  source: ReturnType<typeof reviewLongitudinalProfileSource>,
  condition: LongitudinalProfileCondition,
  comparison: boolean,
  definitions: HydraulicProfileDatasetDefinition[] | undefined,
): HydraulicProfileLine[] {
  const label = LONGITUDINAL_CONDITIONS[condition]
  const columns = new Map(definitions?.map((definition) => [definition.slot, definition]))
  const lines = series.map((item, slot): HydraulicProfileLine => {
    const definition = columns.get(item.sourceIndex)
    const role = item.sourceIndex === source.ground ? 'ground' : item.sourceIndex === source.wse ? 'wse' : null
    const fallback = `Series ${item.sourceIndex + 1}`
    const name = role === 'ground' ? 'Ground' : role === 'wse' ? '100-year WSE'
      : definition?.name || item.sourceLabel || fallback
    const kind = role ?? definition?.kind ?? 'other'
    return {
      ...item,
      id: comparison ? `comparison-${item.id}` : item.id,
      datasetSlot: comparison ? (role ? COMPARISON_SLOTS[role] : -3 - item.sourceIndex) : slot,
      name: /^(?:Existing|Proposed|EX|PR)\b/i.test(name) ? name : `${label} ${name}`,
      kind,
    }
  })
  // Keep the chosen ground first so automatic ground fill uses it.
  return lines.toSorted((left, right) =>
    Number(right.sourceIndex === source.ground) - Number(left.sourceIndex === source.ground))
}

function distanceRange(line: HydraulicProfileLine) {
  return line.distances.reduce(({ minimum, maximum }, distance) => ({
    minimum: Math.min(minimum, distance),
    maximum: Math.max(maximum, distance),
  }), { minimum: Infinity, maximum: -Infinity })
}

export function reviewLongitudinalComparison(
  primarySeries: SmsProfileSeries[],
  comparisonSeries: SmsProfileSeries[],
  setup: HydraulicLongitudinalComparison,
  definitions?: { primary?: HydraulicProfileDatasetDefinition[]; comparison?: HydraulicProfileDatasetDefinition[] },
) {
  const primary = reviewLongitudinalProfileSource(primarySeries, setup.primarySelection)
  const comparison = reviewLongitudinalProfileSource(comparisonSeries, setup.comparisonSelection)
  const result = { primary, comparison, lines: [] as HydraulicProfileLine[], warning: null as string | null }
  const condition = setup.primaryCondition
  if (!condition) return { ...result, issue: 'Identify the condition of the first SMS export.' }
  if (!primary.available.length || !comparison.available.length) {
    return { ...result, issue: 'Add Profile Values with elevations for both conditions.' }
  }
  const other = otherLongitudinalCondition(condition)
  const primaryLines = sourceLines(primarySeries, primary, condition, false, definitions?.primary)
  const comparisonLines = sourceLines(comparisonSeries, comparison, other, true, definitions?.comparison)
  const curveSet = setup.curveSet ?? 'ground-and-100-year'
  const ground = comparisonLines.find(({ datasetSlot }) => datasetSlot === COMPARISON_SLOTS.ground)
  const water = comparisonLines.find(({ datasetSlot }) => datasetSlot === COMPARISON_SLOTS.wse)
  const label = LONGITUDINAL_CONDITIONS[other]
  if (curveSet === 'ground' && !ground) {
    return { ...result, issue: `Choose the Ground series for ${label}.` }
  }
  if (curveSet === 'ground-and-100-year' && (!ground || !water)) {
    return { ...result, issue: `Choose separate Ground and 100-year WSE series for ${label}.` }
  }
  const added = curveSet === 'all' ? comparisonLines
    : [ground, ...(curveSet === 'ground-and-100-year' ? [water] : [])].filter((line) => line !== undefined)
  const firstRange = distanceRange(primaryLines.find(({ kind }) => kind === 'ground') ?? primaryLines[0])
  const secondRange = distanceRange(ground ?? added[0])
  const disjoint = firstRange.maximum < secondRange.minimum || secondRange.maximum < firstRange.minimum
  return {
    ...result,
    lines: [...primaryLines, ...added],
    issue: null,
    warning: disjoint ? 'The profiles have no overlapping distances. Check the observation arc and distance origin in SMS.' : null,
  }
}
