import type { HydraulicLongitudinalComparison, HydraulicProfileView, LongitudinalProfileCondition } from '../../core/types'

export type ProfileTimeFrame = { label: string; values: string; comparisonValues?: string; condition: LongitudinalProfileCondition }
export type ProfileTimesteps = { selected: string; frames: ProfileTimeFrame[]; enabled?: boolean }
export type ProfileTimestepsByView = Partial<Record<HydraulicProfileView, ProfileTimesteps>>

export function profileTimeKey(frame: Pick<ProfileTimeFrame, 'condition' | 'label'>) {
  return `${frame.condition}:${frame.label}`
}

export function activeProfileTime(steps?: ProfileTimesteps) {
  return steps?.enabled === false ? undefined : steps?.frames.find((frame) => profileTimeKey(frame) === steps.selected)
}

export function readProfileTimesteps(value: unknown): ProfileTimestepsByView | undefined {
  if (value === undefined) return undefined
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Saved profile timesteps are malformed.')
  const result: ProfileTimestepsByView = {}
  for (const view of ['cross-sections', 'longitudinal'] as const) {
    const steps = (value as ProfileTimestepsByView)[view]
    if (steps === undefined) continue
    if (!steps || typeof steps.selected !== 'string' || !Array.isArray(steps.frames)
      || (steps.enabled !== undefined && typeof steps.enabled !== 'boolean')
      || steps.frames.some((frame) => !frame || typeof frame.label !== 'string' || !frame.label.trim()
        || (frame.condition !== 'existing' && frame.condition !== 'proposed')
        || typeof frame.values !== 'string' || (frame.comparisonValues !== undefined && typeof frame.comparisonValues !== 'string'))
      || new Set(steps.frames.map(profileTimeKey)).size !== steps.frames.length
      || (steps.selected && !activeProfileTime(steps))) throw new Error('Saved profile timesteps are malformed.')
    result[view] = steps
  }
  return result
}

export function appendProfileTime(text: string, times: ProfileTimestepsByView | undefined, view: HydraulicProfileView) {
  const time = activeProfileTime(times?.[view])
  return time ? [text, time.label].filter(Boolean).join(' · ') : text
}

export function profileInputsForTime(steps: ProfileTimestepsByView | undefined, inputs: {
  profileText: string
  longitudinalProfileText: string
  longitudinalComparison?: HydraulicLongitudinalComparison
}) {
  const cross = activeProfileTime(steps?.['cross-sections'])
  const longitudinal = activeProfileTime(steps?.longitudinal)
  const comparison = inputs.longitudinalComparison
  return {
    profileText: cross?.values ?? inputs.profileText,
    longitudinalProfileText: longitudinal?.values ?? inputs.longitudinalProfileText,
    longitudinalComparison: comparison && longitudinal
      ? { ...comparison, profileText: longitudinal.comparisonValues ?? '' } : comparison,
  }
}
