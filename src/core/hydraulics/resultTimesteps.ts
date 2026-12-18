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
  if (!isTimestep(baseline) || !isTimestep(comparison) || baseline.startsWith('i:') || comparison.startsWith('i:')) return undefined
  return { baseline, comparison }
}

export function readResultTimes(file: H5File, path: string, count: number) {
  const group = file.get(path)
  if (!group.keys?.().includes('Times')) return undefined
  const raw = file.get(`${path}/Times`).value
  const unit = String(group.attrs?.TimeUnits?.value ?? '').trim().toLowerCase()
  const factor = ({ s: 1, sec: 1, second: 1, seconds: 1, min: 60, minute: 60, minutes: 60,
    h: 3600, hr: 3600, hour: 3600, hours: 3600, day: 86400, days: 86400 } as Record<string, number>)[unit]
  if (!raw || typeof raw === 'string' || !factor || raw.length !== count) return undefined
  const seconds = Array.from(raw, (value) => Number((value * factor).toPrecision(12)))
  return seconds.every(Number.isFinite) && new Set(seconds).size === seconds.length ? seconds : undefined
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
  const depthTimes = new Set(run.params[depth].times)
  return (run.params[wse].times ?? []).filter((time) => depthTimes.has(time)).map((time) => `s:${time}`)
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
