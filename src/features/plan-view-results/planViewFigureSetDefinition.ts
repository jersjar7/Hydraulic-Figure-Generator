import { Images, ListChecks } from 'lucide-react'
import type { FigureProductionMode } from '../figure-sets/FigureProductionModeSwitcher'
import { PLAN_VIEW_FIGURE_DOCUMENT_SETTINGS } from './planViewFigureDocumentDefinition'
import { PLAN_VIEW_RESULT_WORKSPACE_SETTINGS } from './planViewResultSettingsSections'
import type { PlanViewWorkspaceUiState } from './planViewWorkspaceUi'

export const PLAN_VIEW_FIGURE_SET_SETTINGS = [
  {
    key: 'figure-set' as const,
    label: 'Batch',
    title: 'Build batch figures',
    icon: ListChecks,
  },
  {
    key: 'batch-review' as const,
    label: 'Previews',
    title: 'Review batch previews',
    icon: Images,
  },
]

export type PlanViewFigureSetSettingsSectionKey =
  (typeof PLAN_VIEW_FIGURE_SET_SETTINGS)[number]['key']

export function planViewInspectorTabs(
  mode: FigureProductionMode,
  batchPanel: PlanViewWorkspaceUiState['batchPanel'],
  activeSection: PlanViewWorkspaceUiState['activeSection'],
  figureTools: boolean,
) {
  const figureSections = figureTools ? PLAN_VIEW_RESULT_WORKSPACE_SETTINGS : []
  if (mode === 'document') return { sections: PLAN_VIEW_FIGURE_DOCUMENT_SETTINGS, active: 'figure-document' as const }
  if (mode === 'figure') return { sections: figureSections, active: activeSection }
  return {
    sections: [...PLAN_VIEW_FIGURE_SET_SETTINGS, ...figureSections],
    active: batchPanel === 'review' ? 'batch-review' as const
      : batchPanel === 'figure' && figureTools ? activeSection : 'figure-set' as const,
  }
}
