export const CHART_TEXT_FAMILIES = ['Arial', 'Segoe UI', 'Verdana', 'Georgia', 'Times New Roman'] as const
export const CHART_TEXT_WEIGHTS = [400, 600, 700] as const
export const CHART_TEXT_MIN_SIZE = 8
export const CHART_TEXT_MAX_SIZE = 72

export type ChartTextStyle = {
  family: (typeof CHART_TEXT_FAMILIES)[number]
  weight: (typeof CHART_TEXT_WEIGHTS)[number]
  size: number
  color: string
}

export function chartTextFont({ family, weight, size }: ChartTextStyle) {
  const fallback = family === 'Georgia' || family === 'Times New Roman' ? 'serif' : 'Arial, sans-serif'
  return `${weight} ${size}px "${family}", ${fallback}`
}

export function validTextOverrides(value: unknown, targets: object) {
  return value === undefined || (value != null && typeof value === 'object' && !Array.isArray(value)
    && Object.entries(value).every(([target, style]) => Object.hasOwn(targets, target) && isChartTextOverride(style)))
}

export function updateTextOverrides<Key extends string>(
  overrides: Partial<Record<Key, Partial<ChartTextStyle>>> | undefined,
  target: Key,
  style: Partial<ChartTextStyle> | null,
) {
  const next: Partial<Record<Key, Partial<ChartTextStyle>>> = { ...overrides }
  if (style) next[target] = { ...next[target], ...style }
  else delete next[target]
  return next
}

export function resolveTextOverrides<Key extends string>(
  defaults: Record<Key, ChartTextStyle>,
  overrides?: Partial<Record<NoInfer<Key>, Partial<ChartTextStyle>>>,
) {
  for (const key of Object.keys(defaults) as Key[]) {
    if (overrides?.[key]) defaults[key] = { ...defaults[key], ...overrides[key] }
  }
  return defaults
}

export function defaultChartTextStyles(size: number, color: string) {
  const base: ChartTextStyle = { family: 'Arial', weight: 400, size, color }
  return {
    legend: { ...base, size: Math.max(12, size - 2) },
    title: { ...base, size: size + 8, weight: 700 as const },
    subtitle: { ...base, size: size + 1, weight: 600 as const },
    axisTitles: { ...base, size: size + 2 },
    axisTicks: base,
  }
}

export function isChartTextOverride(value: unknown): value is Partial<ChartTextStyle> {
  if (value == null || typeof value !== 'object' || Array.isArray(value)) return false
  return Object.entries(value).every(([key, entry]) => {
    switch (key) {
      case 'family': return CHART_TEXT_FAMILIES.includes(entry)
      case 'weight': return CHART_TEXT_WEIGHTS.includes(entry)
      case 'size': return Number.isFinite(entry) && entry >= CHART_TEXT_MIN_SIZE && entry <= CHART_TEXT_MAX_SIZE
      case 'color': return typeof entry === 'string' && /^#[0-9a-f]{6}$/i.test(entry)
      default: return false
    }
  })
}
