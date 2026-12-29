import type { ComparisonTimesteps, DatasetParam, DatasetRun, RunSelection } from '../types'
import type { H5File } from './h5Runtime'
import { findResultParam } from './wseDifferenceBuilder'

export const FINAL_TIMESTEP = 'final'

export function isTimestep(value: unknown): value is string {
  if (value === FINAL_TIMESTEP) return true
  if (typeof value !== 'string') return false
  const [kind, number, extra] = value.split(':')
  return extra === undefined && Boolean(number) && String(Number(number)) === number &&
    (kind === 's' ? Number.isFinite(Number(number)) : kind === 'i' && Number.isSafeInteger(Number(number)) && Number(number) >= 0)
}

export function parseComparisonTimesteps(value: unknown): ComparisonTimesteps | undefined {
  if (!value || typeof value !== 'object') return undefined
  const { baseline, comparison } = value as Partial<ComparisonTimesteps>
  if (!isTimestep(baseline) || !isTimestep(comparison)) return undefined
  return { baseline, comparison }
}

export function readResultTimeMetadata(file: H5File, path: string, count: number): Pick<DatasetParam, 'times' | 'unscaledTimes'> {
  const group = file.get(path)
  const name = group.keys?.().find((key) => key.toLowerCase() === 'times')
  if (!name) return {}
  const dataset = file.get(`${path}/${name}`)
  const raw = dataset.value
  if (!raw || typeof raw === 'string' || raw.length !== count) return {}
  const values = Array.from(raw)
  if (!values.every(Number.isFinite) || new Set(values).size !== values.length) return {}
  const unit = String(group.attrs?.TimeUnits?.value ?? dataset.attrs?.TimeUnits?.value ?? dataset.attrs?.Units?.value ?? '')
    .trim().toLowerCase().replace(/\.$/, '')
  const factor = ({ s: 1, sec: 1, secs: 1, second: 1, seconds: 1, min: 60, mins: 60, minute: 60, minutes: 60,
    h: 3600, hr: 3600, hrs: 3600, hour: 3600, hours: 3600, d: 86400, day: 86400, days: 86400 } as Record<string, number>)[unit]
  if (!factor) return { unscaledTimes: { unit, values } }
  const times = values.map((value) => Number((value * factor).toPrecision(12)))
  return times.every(Number.isFinite) && new Set(times).size === times.length ? { times } : {}
}

export function timestepLabel(key: string) {
  if (key === FINAL_TIMESTEP) return 'Final timestep'
  if (key.startsWith('i:')) return `Stored step ${Number(key.slice(2)) + 1}`
  const value = Number(key.slice(2))
  const seconds = Math.abs(value)
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor(seconds % 3600 / 60)
  const remainder = seconds % 60
  return `${value < 0 ? '−' : ''}${hours}:${String(minutes).padStart(2, '0')}:${remainder.toFixed(6).replace(/\.?0+$/, '').padStart(2, '0')}`
}

export function resultTimestepKeys(parameter: DatasetParam | undefined) {
  const count = parameter?.shape[0] ?? 0
  return parameter?.times?.map((time) => `s:${time}`)
    ?? Array.from({ length: count }, (_, index) => `i:${index}`)
}

export function comparisonTimestepKeys(run: DatasetRun | undefined) {
  if (!run) return []
  const wse = findResultParam(run, /Water_?Elev|WSE/i)
  const depth = findResultParam(run, /Water_?Depth/i)
  if (!wse || !depth) return []
  const elevation = run.params[wse]
  const waterDepth = run.params[depth]
  const depthTimes = new Set(waterDepth.times)
  if (elevation.times && waterDepth.times) {
    return elevation.times.filter((time) => depthTimes.has(time)).map((time) => `s:${time}`)
  }
  if (sameUnscaledTimeline(elevation, waterDepth)) return resultTimestepKeys(elevation)
  return []
}

export function sameUnscaledTimeline(first: DatasetParam | undefined, second: DatasetParam | undefined) {
  const left = first?.unscaledTimes
  const right = second?.unscaledTimes
  return Boolean(left && right && left.unit === right.unit && left.values.length === right.values.length &&
    left.values.every((value, index) => value === right.values[index]))
}

export function validateComparisonTimestep(run: DatasetRun, key: string | undefined) {
  if (key && key !== FINAL_TIMESTEP && !comparisonTimestepKeys(run).includes(key)) {
    throw new Error(`${timestepLabel(key)} is unavailable for both water-surface elevation and depth in ${run.name}. Choose an available time in Review.`)
  }
}

export function resultFrameIndex(parameter: DatasetParam, key?: string) {
  if (!key || key === FINAL_TIMESTEP) return parameter.shape[0] - 1
  const index = resultTimestepKeys(parameter).indexOf(key)
  if (index < 0) throw new Error(`${timestepLabel(key)} is unavailable for the selected SMS dataset.`)
  return index
}

export function comparisonTimeLabel(baseline: RunSelection, comparison: RunSelection) {
  if (!baseline.timestep && !comparison.timestep) return ''
  return `${baseline.condition.label} ${timestepLabel(baseline.timestep ?? FINAL_TIMESTEP)} · ${comparison.condition.label} ${timestepLabel(comparison.timestep ?? FINAL_TIMESTEP)}`
}
