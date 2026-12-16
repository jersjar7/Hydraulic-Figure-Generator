import type { DatasetRun } from '../types'
import type { H5File } from './h5Runtime'
import { runDisplayName } from './runDisplayName'

export const GRAIN_SIZE_SHEAR_PARAMETER = '__grain_size_shear__'

const SHEAR_SUFFIX = /[\s_-]+grain[\s_-]*size[\s_-]+shear\s*\(\s*psf\s*\)\s*$/i

function eventName(name: string) {
  return runDisplayName(name).toLowerCase().replace(/[-\s]+/g, ' ')
    .replace(/(\d+)\s*(?:years?|yrs?)\b/g, '$1 yr').trim()
}

export function attachGrainSizeShear(file: H5File, names: string[], runs: DatasetRun[]) {
  const warnings: string[] = []
  const candidatesByEvent = new Map<string, string[]>()
  for (const name of names) {
    if (!SHEAR_SUFFIX.test(name)) continue
    const event = eventName(name.replace(SHEAR_SUFFIX, ''))
    const sources = candidatesByEvent.get(event) ?? []
    sources.push(name)
    candidatesByEvent.set(event, sources)
  }
  for (const [event, sources] of candidatesByEvent) {
    const matchingRuns = runs.filter(({ name }) => eventName(name) === event)
    if (matchingRuns.length !== 1 || sources.length !== 1) {
      warnings.push(`Could not uniquely match ${sources.join(', ')} to an SMS run. Match the event names in SMS and re-export.`)
      continue
    }
    const [name] = sources
    const path = `Datasets/${name}`
    const group = file.get(path)
    const keys = group.keys?.() ?? []
    const shape = keys.includes('Values') ? file.get(`${path}/Values`).shape : undefined
    const hasMask = keys.includes('Active')
    const activeShape = hasMask ? file.get(`${path}/Active`).shape : undefined
    if (shape?.length !== 2 || !shape.every((size) => Number.isInteger(size) && size > 0)
      || (hasMask && (activeShape?.length !== 2 || activeShape[0] !== shape[0] || activeShape[1] < 1))) {
      warnings.push(`${name} needs node-based values and a matching active-element mask when one is present.`)
      continue
    }
    matchingRuns[0].params[GRAIN_SIZE_SHEAR_PARAMETER] = {
      shape,
      vector: false,
      standalone: { path, elementCount: activeShape?.[1] },
    }
  }
  return warnings
}
