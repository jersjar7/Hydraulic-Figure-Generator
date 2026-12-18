import {
  useCallback,
  useEffect,
  type Dispatch,
  type SetStateAction,
} from 'react'
import type { HydraulicEngine } from '../../core/hydraulicEngine'
import type {
  CartographySettings,
  IngestNotice,
  PlanViewOutputOption,
  PlanViewResultScene,
  PlanViewResultSettings,
} from '../../core/types'
import { withPlanViewCartographySettings } from './planViewCartography'
import { planViewResultFigure } from './planViewResultFigure'
import { createDefaultPlanViewResultSettings } from './planViewResultSettings'
import { FINAL_TIMESTEP, resultTimestepKeys } from '../../core/hydraulics/resultTimesteps'
import type { usePlanViewFigureSet } from './usePlanViewFigureSet'
import {
  capturePlanViewParameterStyle,
  isPlanViewParameterStyleKey,
  settingsForPlanViewOutput,
  updatePlanViewParameterStyle,
  type PlanViewParameterStyleRegistry,
} from './planViewParameterStyles'

type Options = {
  engine: HydraulicEngine
  scenarioId: string
  runIndex: number
  scenarioRevision: readonly unknown[]
  ready: boolean
  resultOptions: PlanViewOutputOption[]
  settings: PlanViewResultSettings
  setSettings: Dispatch<SetStateAction<PlanViewResultSettings>>
  editorSettings: PlanViewResultSettings
  setEditorSettings: Dispatch<SetStateAction<PlanViewResultSettings>>
  parameterStyles: PlanViewParameterStyleRegistry
  setParameterStyles: Dispatch<SetStateAction<PlanViewParameterStyleRegistry>>
  setScene: Dispatch<SetStateAction<PlanViewResultScene | null>>
  figureSet: ReturnType<typeof usePlanViewFigureSet>
  appendNotices(notices: IngestNotice[]): void
}

export function usePlanViewSingleFigure({
  engine,
  scenarioId,
  runIndex,
  scenarioRevision,
  ready,
  resultOptions,
  settings,
  setSettings,
  editorSettings,
  setEditorSettings,
  parameterStyles,
  setParameterStyles,
  setScene,
  figureSet,
  appendNotices,
}: Options) {

  const invalidate = useCallback(() => {
    setScene(null)
    figureSet.markStale()
  }, [figureSet, setScene])

  const generate = useCallback(() => {
    if (!ready) return
    try {
      const next = planViewResultFigure.buildScene({
        engine,
        scenarioId,
        runIndex,
        resultParameter: settings.resultParameter,
        timestep: settings.timestep,
      })
      setScene(next)
    } catch (error) {
      appendNotices([{
        level: 'error',
        text: `Map generation failed: ${error instanceof Error ? error.message : String(error)}`,
      }])
    }
  }, [
    appendNotices,
    engine,
    ready,
    runIndex,
    scenarioId,
    setScene,
    settings.resultParameter,
    settings.timestep,
  ])

  useEffect(() => {
    if (!ready) return
    void scenarioRevision
    const timeout = window.setTimeout(generate, 75)
    return () => window.clearTimeout(timeout)
  }, [generate, ready, scenarioRevision])

  const replaceSettings = useCallback((
    next: PlanViewResultSettings,
    parameterSpecific = false,
  ) => {
    setEditorSettings(next)
    if (parameterSpecific) {
      const style = capturePlanViewParameterStyle(next)
      setParameterStyles((current) =>
        updatePlanViewParameterStyle(current, next),
      )
      figureSet.updateParameterStyle(next.resultParameter, style)
    }
  }, [
    figureSet,
    setParameterStyles,
    setEditorSettings,
  ])

  const updateSetting = useCallback(
    <Key extends keyof PlanViewResultSettings>(
      key: Key,
      value: PlanViewResultSettings[Key],
    ) => replaceSettings(
      { ...editorSettings, [key]: value },
      isPlanViewParameterStyleKey(key),
    ),
    [replaceSettings, editorSettings],
  )

  const updateCartography = useCallback(
    (cartography: CartographySettings) => replaceSettings(
      withPlanViewCartographySettings(editorSettings, cartography),
      true,
    ),
    [replaceSettings, editorSettings],
  )

  const changeResult = useCallback((paramName: string) => {
    if (settings.resultParameter === paramName) return
    const option = resultOptions.find((item) => item.paramName === paramName)
    if (!option) return
    const steps = resultTimestepKeys(engine.runOptions(scenarioId)[runIndex]?.run.params[paramName])
    setSettings((current) => ({
      ...settingsForPlanViewOutput(current, option, parameterStyles),
      timestep: current.timestep && !steps.includes(current.timestep) ? FINAL_TIMESTEP : current.timestep,
    }))
    setScene(null)
  }, [
    parameterStyles,
    engine,
    scenarioId,
    runIndex,
    resultOptions,
    setScene,
    setSettings,
    settings.resultParameter,
  ])

  const reset = useCallback(() => {
    setSettings(createDefaultPlanViewResultSettings())
    setScene(null)
  }, [setScene, setSettings])

  return {
    invalidate,
    updateSetting,
    updateCartography,
    changeResult,
    reset,
  }
}
