import type { DatasetRun } from '../types'
import type { H5File } from './h5Runtime'
import { runDisplayName } from './runDisplayName'
import { readResultTimeMetadata } from './resultTimesteps'

export const GRAIN_SIZE_SHEAR_PARAMETER = '__grain_size_shear__'

const SHEAR_SUFFIX = /[\s_-]+grain[\s_-]*size[\s_-]+shear\s*\(\s*psf\s*\)\s*$/i

function eventName(name: string) {
  return runDisplayName(name).toLowerCase().replace(/[-\s]+/g, ' ')
    .replace(/(\d+)\s*(?:years?|yrs?)\b/g, '$1 yr').trim()
}

const CONDITION_ALIASES: Record<string, string> = {
  ex: 'existing', existing: 'existing',
  pr: 'proposed', proposed: 'proposed',
  na: 'natural', natural: 'natural',
}

function eventAlias(event: string) {
  return event.replace(/^(?:kie )?(ex|existing|pr|proposed|na|natural)(?= )/,
    (_, condition: string) => CONDITION_ALIASES[condition])
}

export function attachGrainSizeShear(file: H5File, names: string[], runs: DatasetRun[]) {
  const warnings: string[] = []
  const namedRuns = runs.map((run) => ({ run, event: eventName(run.name) }))
  const sourcesByRun = new Map<DatasetRun, string[]>()
  const warnUnmatched = (names: string[]) => {
    warnings.push(`Could not uniquely match ${names.join(', ')} to an SMS run. Match the event names in SMS and re-export.`)
  }
  for (const name of names) {
    if (!SHEAR_SUFFIX.test(name)) continue
    const event = eventName(name.replace(SHEAR_SUFFIX, ''))
    const exactRuns = namedRuns.filter((candidate) => candidate.event === event)
    const alias = eventAlias(event)
    const matches = exactRuns.length ? exactRuns : namedRuns.filter((candidate) => eventAlias(candidate.event) === alias)
    if (matches.length !== 1) {
      warnUnmatched([name])
      continue
    }
    const { run } = matches[0]
    const sources = sourcesByRun.get(run) ?? []
    sources.push(name)
    sourcesByRun.set(run, sources)
  }
  for (const [run, sources] of sourcesByRun) {
    if (sources.length !== 1) {
      warnUnmatched(sources)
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
    run.params[GRAIN_SIZE_SHEAR_PARAMETER] = {
      shape,
      vector: false,
      ...readResultTimeMetadata(file, path, shape[0]),
      standalone: { path, elementCount: activeShape?.[1] },
    }
  }
  return warnings
}
