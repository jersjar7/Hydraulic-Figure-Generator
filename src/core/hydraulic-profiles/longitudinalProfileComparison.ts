import type {
  HydraulicLongitudinalComparison,
  HydraulicProfileLine,
  LongitudinalProfileCondition,
  LongitudinalProfileSelection,
  SmsProfileSeries,
} from '../contracts/hydraulicProfile'

const COMPARISON_SLOTS = { ground: -1, wse: -2 } as const
export type LongitudinalComparisonSlot = (typeof COMPARISON_SLOTS)[keyof typeof COMPARISON_SLOTS]

export function isLongitudinalComparisonSlot(slot: number): slot is LongitudinalComparisonSlot {
  return slot === COMPARISON_SLOTS.ground || slot === COMPARISON_SLOTS.wse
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

function selectedLines(
  series: SmsProfileSeries[],
  source: ReturnType<typeof reviewLongitudinalProfileSource>,
  condition: LongitudinalProfileCondition,
  comparison: boolean,
): HydraulicProfileLine[] | undefined {
  const ground = source.available.find(({ sourceIndex }) => sourceIndex === source.ground)
  const water = source.available.find(({ sourceIndex }) => sourceIndex === source.wse)
  if (!ground || !water || ground === water) return undefined
  const label = LONGITUDINAL_CONDITIONS[condition]
  return [
    { ...ground, id: comparison ? `comparison-${ground.id}` : ground.id,
      datasetSlot: comparison ? COMPARISON_SLOTS.ground : series.indexOf(ground),
      kind: 'ground', name: `${label} Ground` },
    { ...water, id: comparison ? `comparison-${water.id}` : water.id,
      datasetSlot: comparison ? COMPARISON_SLOTS.wse : series.indexOf(water),
      kind: 'wse', name: `${label} 100-year WSE` },
  ]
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
) {
  const primary = reviewLongitudinalProfileSource(primarySeries, setup.primarySelection)
  const comparison = reviewLongitudinalProfileSource(comparisonSeries, setup.comparisonSelection)
  const result = { primary, comparison, lines: [] as HydraulicProfileLine[], warning: null as string | null }
  const condition = setup.primaryCondition
  if (!condition) return { ...result, issue: 'Identify the condition of the first SMS export.' }
  const other = otherLongitudinalCondition(condition)
  const primaryLines = selectedLines(primarySeries, primary, condition, false)
  const comparisonLines = selectedLines(comparisonSeries, comparison, other, true)
  if (!primaryLines || !comparisonLines) {
    const label = LONGITUDINAL_CONDITIONS[primaryLines ? other : condition]
    return { ...result, issue: `Choose separate Ground and 100-year WSE series for ${label}.` }
  }
  const firstRange = distanceRange(primaryLines[0])
  const secondRange = distanceRange(comparisonLines[0])
  const disjoint = firstRange.maximum < secondRange.minimum || secondRange.maximum < firstRange.minimum
  return {
    ...result,
    lines: [...primaryLines, ...comparisonLines],
    issue: null,
    warning: disjoint ? 'The ground profiles have no overlapping distances. Check the observation arc and distance origin in SMS.' : null,
  }
}
