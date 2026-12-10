import type { ChartMarkup } from '../chartMarkup'
import { annotation } from './documentValidation'
import { record } from './validationPrimitives'

export function parseChartMarkup(value: unknown): ChartMarkup {
  return Object.fromEntries(Object.entries(record(value, 'Chart markup')).map(([figureId, items]) => {
    if (!figureId || !Array.isArray(items)) throw new Error('Chart markup must contain lists keyed by figure.')
    const ids = new Set<string>()
    const annotations = items.map((item, index) => {
      const parsed = annotation(item, `Chart markup.${figureId}[${index}]`)
      if (!parsed?.id || parsed.kind === 'result' || ids.has(parsed.id)
        || [...parsed.points, ...(parsed.defaultPoints ?? [])].some(({ x, y }) => !Number.isFinite(x) || !Number.isFinite(y))) {
        throw new Error('Chart markup contains an invalid annotation.')
      }
      ids.add(parsed.id)
      return parsed
    })
    return [figureId, annotations]
  }))
}
