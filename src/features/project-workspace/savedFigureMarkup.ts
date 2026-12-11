import { chartAnnotations } from '../../core/chartMarkup'
import {
  CROSS_SECTION_FIGURE_ID,
  HYDRAULIC_PROFILES_FIGURE_ID,
  PLAN_VIEW_RESULTS_FIGURE_ID,
  WSE_DIFFERENCE_FIGURE_ID,
} from '../../core/figureIds'
import type { MapAnnotation, ReportFigureArtifact } from '../../core/types'

export type SavedFigureMarkup = {
  workspaceId: string
  title: string
  space: 'map' | 'page'
  items: MapAnnotation[]
}

export async function readSavedFigureMarkup(figure: ReportFigureArtifact): Promise<SavedFigureMarkup> {
  const snapshot = figure.workspaceDraft
  if (!snapshot) throw new Error('This figure has a preview only.')
  const source = snapshot.source
  const base = { workspaceId: figure.workspaceId, title: figure.title }
  switch (figure.workspaceId) {
    case PLAN_VIEW_RESULTS_FIGURE_ID: {
      const { parsePlanViewResultProject } = await import('../plan-view-results/planViewResultProjectFile')
      return { ...base, space: 'map', items: parsePlanViewResultProject(source).annotations ?? [] }
    }
    case WSE_DIFFERENCE_FIGURE_ID: {
      const { parseHydraulicFigureProject } = await import('../../core/projectFile')
      return { ...base, space: 'map', items: parseHydraulicFigureProject(source).annotations ?? [] }
    }
    case CROSS_SECTION_FIGURE_ID: {
      const { parseCrossSectionProject } = await import('../cross-section/crossSectionProjectFile')
      const { chartMarkup, selectedLine } = parseCrossSectionProject(source)
      return { ...base, space: 'page', items: chartAnnotations(chartMarkup, selectedLine?.id) }
    }
    case HYDRAULIC_PROFILES_FIGURE_ID: {
      const { parseHydraulicProfileProject } = await import('../hydraulic-profiles/hydraulicProfileProjectFile')
      const { view, chartMarkup, selectedSectionId } = parseHydraulicProfileProject(source)
      const stationKey = Object.keys(chartMarkup ?? {}).find((key) => key.startsWith(`station:${selectedSectionId}:`))
      return { ...base, space: 'page', items: chartAnnotations(chartMarkup, view === 'longitudinal' ? view : stationKey) }
    }
    default:
      throw new Error('This workspace does not support saved markup.')
  }
}

export function duplicateSavedFigureMarkup(items: MapAnnotation[]): MapAnnotation[] {
  return items.map(({ hydraulicExtremum: _extremum, ...annotation }) => ({
    ...structuredClone(annotation),
    id: crypto.randomUUID(),
  }))
}
