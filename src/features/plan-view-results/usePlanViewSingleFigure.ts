import {
  useCallback,
  useEffect,
  useState,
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
  ScenarioRole,
} from '../../core/types'
import { withPlanViewCartographySettings } from './planViewCartography'
import type { PlanViewFigureSetItem } from './planViewFigureSet'
import { planViewResultFigure } from './planViewResultFigure'
import { createDefaultPlanViewResultSettings } from './planViewResultSettings'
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
  parameterStyles: PlanViewParameterStyleRegistry
  setParameterStyles: Dispatch<SetStateAction<PlanViewParameterStyleRegistry>>
  setScene: Dispatch<SetStateAction<PlanViewResultScene | null>>
  figureSet: ReturnType<typeof usePlanViewFigureSet>
  changeRole(role: ScenarioRole, scenarioId: string): void
  changeRun(scenarioId: string, runIndex: number): void
  clearElementHistory(): void
  showFigure(): void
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
  parameterStyles,
  setParameterStyles,
  setScene,
  figureSet,
  changeRole,
  changeRun,
  clearElementHistory,
  showFigure,
  appendNotices,
}: Options) {
  const [editingFigureSetItemId, setEditingFigureSetItemId] =
    useState<string | null>(null)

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
    setSettings(next)
    if (parameterSpecific) {
      const style = capturePlanViewParameterStyle(next)
      setParameterStyles((current) =>
        updatePlanViewParameterStyle(current, next),
      )
      figureSet.updateParameterStyle(next.resultParameter, style)
    } else if (editingFigureSetItemId) {
      figureSet.updateItemSettings(editingFigureSetItemId, next)
    }
  }, [
    editingFigureSetItemId,
    figureSet,
    setParameterStyles,
    setSettings,
  ])

  const updateSetting = useCallback(
    <Key extends keyof PlanViewResultSettings>(
      key: Key,
      value: PlanViewResultSettings[Key],
    ) => replaceSettings(
      { ...settings, [key]: value },
      isPlanViewParameterStyleKey(key),
    ),
    [replaceSettings, settings],
  )

  const updateCartography = useCallback(
    (cartography: CartographySettings) => replaceSettings(
      withPlanViewCartographySettings(settings, cartography),
      true,
    ),
    [replaceSettings, settings],
  )

  const changeResult = useCallback((paramName: string) => {
    if (settings.resultParameter === paramName) return
    const option = resultOptions.find((item) => item.paramName === paramName)
    if (!option) return
    setSettings((current) => settingsForPlanViewOutput(
      current,
      option,
      parameterStyles,
    ))
    setScene(null)
    setEditingFigureSetItemId(null)
  }, [
    parameterStyles,
    resultOptions,
    setScene,
    setSettings,
    settings.resultParameter,
  ])

  const openFigureSetItem = useCallback((item: PlanViewFigureSetItem) => {
    changeRole('baseline', item.selection.scenarioId)
    if (item.selection.kind === 'scalar') {
      changeRun(item.selection.scenarioId, item.selection.runIndex)
    }
    setSettings(item.settings)
    setScene(
      figureSet.sceneFor(item.id) ?? planViewResultFigure.buildScene({
        engine,
        ...item.selection,
      }),
    )
    setEditingFigureSetItemId(item.id)
    clearElementHistory()
    showFigure()
  }, [
    changeRole,
    changeRun,
    clearElementHistory,
    engine,
    figureSet,
    setScene,
    setSettings,
    showFigure,
  ])

  const reset = useCallback(() => {
    setSettings(createDefaultPlanViewResultSettings())
    setScene(null)
    setEditingFigureSetItemId(null)
  }, [setScene, setSettings])

  return {
    stopEditingFigureSetItem: () => setEditingFigureSetItemId(null),
    invalidate,
    updateSetting,
    updateCartography,
    changeResult,
    openFigureSetItem,
    reset,
  }
}
