import { useEffect, useMemo, type Dispatch, type SetStateAction } from 'react'
import type { HydraulicEngine } from '../../core/hydraulicEngine'
import type { PlanViewResultSettings } from '../../core/types'
import { isPlanViewGeometryOutput } from '../../core/hydraulics/planViewGeometryResults'
import {
  settingsForPlanViewOutput,
  type PlanViewParameterStyleRegistry,
} from './planViewParameterStyles'

type Options = {
  engine: HydraulicEngine
  scenarioId: string
  runIndex: number
  scenarioRevision: readonly unknown[]
  hasMissingDatasets: boolean
  settings: PlanViewResultSettings
  parameterStyles: PlanViewParameterStyleRegistry
  setSettings: Dispatch<SetStateAction<PlanViewResultSettings>>
}

export function usePlanViewResultSelection({
  engine,
  scenarioId,
  runIndex,
  scenarioRevision,
  hasMissingDatasets,
  settings,
  parameterStyles,
  setSettings,
}: Options) {
  const resultOptions = useMemo(() => {
    void scenarioRevision
    return engine.planViewResultOptions(scenarioId, runIndex)
  }, [engine, runIndex, scenarioId, scenarioRevision])
  const selectedResult = resultOptions.find(
    (option) => option.paramName === settings.resultParameter,
  )
  const waitingForDatasets = hasMissingDatasets && !selectedResult &&
    !isPlanViewGeometryOutput(settings.resultParameter)

  useEffect(() => {
    if (waitingForDatasets || selectedResult || resultOptions.length === 0) return
    const next =
      resultOptions.find((option) => /Water_?Depth/i.test(option.paramName)) ??
      resultOptions[0]
    setSettings((current) => settingsForPlanViewOutput(
      current,
      next,
      parameterStyles,
    ))
  }, [parameterStyles, resultOptions, selectedResult, setSettings, waitingForDatasets])

  return {
    resultOptions,
    selectedResult,
    waitingForDatasets,
    ready: Boolean(selectedResult),
  }
}
