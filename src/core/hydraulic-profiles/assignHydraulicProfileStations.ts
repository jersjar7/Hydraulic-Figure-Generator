import type { HydraulicProfileSection, SmsSummaryRow } from '../types'
import { formatHydraulicStation } from './smsClipboard'

export type HydraulicProfileStationAssignment = {
  sections: HydraulicProfileSection[]
  warnings: string[]
}

export function assignHydraulicProfileStations(
  sections: HydraulicProfileSection[],
  summaryRows: SmsSummaryRow[],
  options?: { requireCompleteMatch?: boolean; overrides?: Record<string, number | null> },
): HydraulicProfileStationAssignment {
  const warnings: string[] = []
  if (summaryRows.length === 0) {
    return {
      sections,
      warnings: ['No Summary Table stations are available; sections use generated names.'],
    }
  }
  const referenceSections = sections.filter(({ stationReferenceLine }) => stationReferenceLine)
  if (referenceSections.length === 0 && !options?.overrides) {
    return {
      sections,
      warnings: ['Choose the ground profile used to assign Summary Table station labels.'],
    }
  }
  const rankedSections = [...referenceSections].sort((left, right) =>
    left.thalweg - right.thalweg || left.sourceIndex - right.sourceIndex,
  )
  const rankedRows = [...summaryRows].sort((left, right) => left.station - right.station)
  const canPair = !options?.requireCompleteMatch || rankedSections.length === rankedRows.length
  const sectionCount = options?.requireCompleteMatch ? sections.length : rankedSections.length
  if (sectionCount !== rankedRows.length) {
    warnings.push(
      `Summary Table lists ${rankedRows.length} station${rankedRows.length === 1 ? '' : 's'}, but ${sectionCount} cross section${sectionCount === 1 ? '' : 's'} were detected. ${canPair ? 'The overlap was paired by station order.' : 'Cross sections use section numbers until station labels are assigned.'}`,
    )
  } else if (!canPair) {
    warnings.push('Cross sections use section numbers because a station-order curve was unavailable for some sections.')
  }
  const assignments = new Map<string, SmsSummaryRow>()
  const pairCount = canPair ? Math.min(rankedSections.length, rankedRows.length) : 0
  for (let index = 0; index < pairCount; index += 1) {
    assignments.set(rankedSections[index].id, rankedRows[index])
  }
  const assigned = sections.map((section) => {
    const automatic = assignments.get(section.id)
    const explicit = options?.overrides && Object.hasOwn(options.overrides, section.id)
    const row = explicit ? rankedRows.find(({ station }) => station === options?.overrides?.[section.id]) : automatic
    const resolved = explicit ? { ...section, automaticStation: automatic?.station ?? null } : section
    if (!row) return resolved
    if (row.zMinimum != null && Math.abs(row.zMinimum - section.thalweg) > 2) {
      warnings.push(
        `Station ${formatHydraulicStation(row.station)}: Summary Z-min ${row.zMinimum.toFixed(2)} ft differs from the profile thalweg ${section.thalweg.toFixed(2)} ft. ${explicit ? 'Verify the selected station on the plot.' : 'Station assignment is by thalweg order; verify the section visually.'}`,
      )
    }
    return {
      ...resolved,
      station: row.station,
      stationLabel: formatHydraulicStation(row.station),
      summaryZMinimum: row.zMinimum,
    }
  })
  assigned.sort((left, right) => {
    if (left.station != null && right.station != null) return left.station - right.station
    if (left.station != null) return -1
    if (right.station != null) return 1
    return left.sourceIndex - right.sourceIndex
  })
  return { sections: assigned, warnings }
}
