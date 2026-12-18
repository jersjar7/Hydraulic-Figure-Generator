import { useCallback, useMemo, useState, type SetStateAction } from 'react'
import type { HydraulicEngine } from '../../core/hydraulicEngine'
import type { PlanViewResultSettings } from '../../core/types'
import { planViewResultFigure } from './planViewResultFigure'
import type { usePlanViewFigureSet } from './usePlanViewFigureSet'

export function usePlanViewBatchPreview(
  engine: HydraulicEngine,
  sourceRevision: readonly unknown[],
  figureSet: ReturnType<typeof usePlanViewFigureSet>,
  enabled: boolean,
  updateSite: (settings: PlanViewResultSettings) => void,
) {
  const [selectedId, select] = useState('')
  const item = enabled ? figureSet.draftItems.find(candidate => candidate.id === selectedId)
    ?? figureSet.draftItems[0] : undefined
  const selection = item?.selection
  const scenarioId = selection?.scenarioId
  const parameter = selection?.resultParameter
  const runIndex = selection?.kind === 'scalar' ? selection.runIndex : undefined
  const timestep = selection?.kind === 'scalar' ? selection.timestep : undefined
  const preview = useMemo(() => {
    void sourceRevision
    if (!scenarioId || !parameter) return { scene: null }
    try {
      return { scene: planViewResultFigure.buildScene({ engine, scenarioId, runIndex, resultParameter: parameter, timestep }) }
    } catch (error) {
      return { scene: null, error: error instanceof Error ? error.message : String(error) }
    }
  }, [engine, parameter, runIndex, scenarioId, sourceRevision, timestep])
  const { updateItemSettings } = figureSet
  const updateSettings = useCallback((update: SetStateAction<PlanViewResultSettings>) => {
    if (!item) return
    const next = typeof update === 'function' ? update(item.settings) : update
    updateSite(next)
    updateItemSettings(item, next)
  }, [item, updateItemSettings, updateSite])
  return { item, select, updateSettings, ...preview }
}
