import type { HydraulicProfileDataset, HydraulicProfileDatasetConfiguration, SmsProfileSeries } from '../../core/types'
import { resizeHydraulicProfileDatasetConfiguration } from '../../core/hydraulic-profiles/buildHydraulicProfileDataset'
import { applySmsProfileHeaderNames } from './hydraulicProfileSetupAnalysis'

function repeatedCurveLabels(series: SmsProfileSeries[]) {
  const labels = series.map(({ sourceLabel }) => sourceLabel?.trim().toLowerCase())
  if (labels.some((label) => !label)) return undefined
  const count = labels.indexOf(labels[0], 1)
  if (count < 2 || labels.length % count !== 0 || new Set(labels.slice(0, count)).size !== count) return undefined
  return labels.every((label, index) => label === labels[index % count]) ? count : undefined
}

export function profilePreviewConfiguration(
  series: SmsProfileSeries[],
  saved: HydraulicProfileDatasetConfiguration | null,
  singleProfile = false,
): Pick<HydraulicProfileDataset, 'configuration' | 'structureSource'> {
  if (!series.length) return { configuration: saved, structureSource: 'unresolved' }
  const configured = saved?.datasetsPerSection
  const useConfigured = configured && series.length % configured === 0 && (!singleProfile || configured === series.length)
  const inferred = singleProfile ? undefined : repeatedCurveLabels(series)
  const count = useConfigured ? configured : inferred ?? series.length
  const structureSource = useConfigured ? 'configured' : inferred || series.length === 1 ? 'detected' : 'preview'
  const configuration = resizeHydraulicProfileDatasetConfiguration(useConfigured || singleProfile ? saved : null, count)
  const named = applySmsProfileHeaderNames(configuration, series) ?? configuration
  if (useConfigured) return { configuration: named, structureSource }
  return {
    structureSource,
    configuration: {
      ...named,
      definitions: named.definitions.map((definition) => singleProfile && saved?.definitions.some(({ slot }) => slot === definition.slot) ? definition : ({
        ...definition,
        kind: /\b(ground|terrain|thalweg|bed elevation)\b/i.test(definition.name) ? 'ground' as const
          : /\b(wse|water surface(?: elevation)?)\b/i.test(definition.name) ? 'wse' as const : 'other' as const,
      })),
    },
  }
}
