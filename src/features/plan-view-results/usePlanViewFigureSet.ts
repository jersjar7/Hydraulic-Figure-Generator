import { useCallback, useEffect, useMemo, useRef, useState, type SetStateAction } from 'react'
import { runBoundedFigureQueue } from '../../application/figure-sets/boundedFigureQueue'
import type {
  ConditionData,
  FigureSetItemRuntime,
  IngestNotice,
  MapAnnotation,
  MapOverlay,
  PlanViewResultSettings,
} from '../../core/types'
import type { HydraulicEngine } from '../../core/hydraulicEngine'
import type { HydraulicInputReference } from '../project-lifecycle/workspaceSessionProjectFile'
import {
  createPlanViewFigureSetDocument,
  expandPlanViewFigureSet,
  type PlanViewFigureSetDocument,
  type PlanViewFigureSetItem,
  type PlanViewFigureSetScope,
} from './planViewFigureSet'
import { planViewFigureSetRecipe } from './planViewFigureSetRecipe'
import { movePlanViewFigureSetItem } from './planViewFigureDocument'
import { planViewGeometryOutputOptions } from '../../core/hydraulics/planViewGeometryResults'
import { FINAL_TIMESTEP } from '../../core/hydraulics/resultTimesteps'
import type { CenterlineStationingSource } from '../stationing/centerlineStationingSource'
import {
  withPlanViewParameterStyle,
  withPlanViewSiteLayout,
  type PlanViewParameterStyle,
  type PlanViewParameterStyleRegistry,
} from './planViewParameterStyles'

type Options = {
  engine: HydraulicEngine
  scenarios: ConditionData[]
  missingInputs: readonly HydraulicInputReference[]
  baselineId: string
  overlays: MapOverlay[]
  baseSettings: PlanViewResultSettings
  siteAnnotations?: MapAnnotation[]
  parameterStyles: PlanViewParameterStyleRegistry
  appendNotices(notices: IngestNotice[]): void
}

function allRuns(engine: HydraulicEngine, scenarioId: string) {
  return engine.runOptions(scenarioId).map((_, index) => index)
}

function allResults(
  engine: HydraulicEngine,
  scenarioId: string,
  runIndices: number[],
) {
  return [...new Set([
    ...planViewGeometryOutputOptions(engine.condition(scenarioId)).map(
      (result) => result.paramName,
    ),
    ...runIndices.flatMap((runIndex) =>
      engine.scalarResultOptions(scenarioId, runIndex).map(
        (result) => result.paramName,
      ),
    ),
  ])]
}

function scopeFromItems(items: PlanViewFigureSetItem[]): PlanViewFigureSetScope {
  const scope: PlanViewFigureSetScope = {
    scenarioIds: [],
    runIndicesByScenario: {},
    resultParametersByScenario: {},
  }
  for (const item of items) {
    const { scenarioId, resultParameter } = item.selection
    if (!scope.scenarioIds.includes(scenarioId)) scope.scenarioIds.push(scenarioId)
    if (item.selection.kind === 'scalar') {
      const runs = scope.runIndicesByScenario[scenarioId] ?? []
      if (!runs.includes(item.selection.runIndex)) {
        runs.push(item.selection.runIndex)
      }
      scope.runIndicesByScenario[scenarioId] = runs
    }
    const results = scope.resultParametersByScenario[scenarioId] ?? []
    if (!results.includes(resultParameter)) results.push(resultParameter)
    scope.resultParametersByScenario[scenarioId] = results
  }
  const timesByScenario = new Map<string, Set<string>>()
  for (const { selection } of items) {
    if (selection.kind !== 'scalar') continue
    const times = timesByScenario.get(selection.scenarioId) ?? new Set<string>()
    times.add(selection.timestep ?? FINAL_TIMESTEP)
    timesByScenario.set(selection.scenarioId, times)
  }
  for (const [scenarioId, times] of timesByScenario) {
    if ([...times].some((time) => time !== FINAL_TIMESTEP)) (scope.timestepsByScenario ??= {})[scenarioId] = [...times]
  }
  return scope
}

const EMPTY_SCOPE = scopeFromItems([])

export function usePlanViewFigureSet({
  engine,
  scenarios,
  missingInputs,
  baselineId,
  overlays,
  baseSettings,
  siteAnnotations,
  parameterStyles,
  appendNotices,
}: Options) {
  const [configuredScope, setScope] = useState<PlanViewFigureSetScope>()
  const [storedSet, setFigureSet] = useState(createPlanViewFigureSetDocument)
  const [runtime, setRuntime] = useState<Record<string, FigureSetItemRuntime>>({})
  const [requestedScenarioId, setActiveScenarioId] = useState('')
  const [generating, setGenerating] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const renderRevision = useRef(0)

  useEffect(() => () => abortRef.current?.abort(), [])
  const scope = useMemo(() => {
    const validIds = scenarios.map((scenario) => scenario.key)
    const defaultId = validIds.includes(baselineId) ? baselineId : validIds[0]
    const scenarioIds = configuredScope?.scenarioIds ?? (defaultId ? [defaultId] : [])
    const runIndicesByScenario = { ...configuredScope?.runIndicesByScenario }
    const resultParametersByScenario = { ...configuredScope?.resultParametersByScenario }
    for (const scenarioId of scenarioIds) {
      const runs = runIndicesByScenario[scenarioId] ?? allRuns(engine, scenarioId)
      runIndicesByScenario[scenarioId] = runs
      resultParametersByScenario[scenarioId] ??= allResults(engine, scenarioId, runs)
    }
    return { scenarioIds, runIndicesByScenario, resultParametersByScenario, timestepsByScenario: configuredScope?.timestepsByScenario }
  }, [baselineId, configuredScope, engine, scenarios])
  const figureSet = useMemo(() => ({
    ...storedSet,
    scope: configuredScope ?? (storedSet.items.length ? scope : undefined),
  }), [configuredScope, scope, storedSet])
  const availableScenarioIds = scope.scenarioIds.filter(id => engine.condition(id))
  const activeScenarioId = availableScenarioIds.includes(requestedScenarioId)
    ? requestedScenarioId : availableScenarioIds[0] ?? ''

  const expanded = useMemo(
    () => {
      void scenarios
      return expandPlanViewFigureSet(engine, scope, baseSettings, parameterStyles)
    },
    [baseSettings, engine, parameterStyles, scope, scenarios],
  )
  const draftItems = useMemo(() => {
    const previous = new Map(storedSet.items.map(item => [item.id, item]))
    return expanded.map(item => {
      const prior = previous.get(item.id)
      return {
        ...item,
        ...(prior ? { caption: prior.caption, included: prior.included } : {}),
        annotations: siteAnnotations ?? prior?.annotations,
        settings: withPlanViewSiteLayout(prior?.settings ?? item.settings, baseSettings),
      }
    })
  }, [baseSettings, expanded, siteAnnotations, storedSet.items])
  const draftIds = useMemo(() => new Set(draftItems.map(item => item.id)), [draftItems])

  const updateScope = useCallback(
    (update: (current: PlanViewFigureSetScope) => PlanViewFigureSetScope) => {
      renderRevision.current += 1
      setScope(current => update(current ?? { ...EMPTY_SCOPE, scenarioIds: scope.scenarioIds }))
    },
    [scope.scenarioIds],
  )

  const toggleScenario = useCallback((scenarioId: string, selected: boolean) => {
    updateScope((current) => {
      const scenarioIds = selected
        ? [...new Set([...current.scenarioIds, scenarioId])]
        : current.scenarioIds.filter((id) => id !== scenarioId)
      return { ...current, scenarioIds }
    })
    if (selected) setActiveScenarioId(scenarioId)
  }, [updateScope])

  const toggleRun = useCallback((scenarioId: string, runIndex: number) => {
    updateScope((current) => {
      const selected = current.runIndicesByScenario[scenarioId] ?? allRuns(engine, scenarioId)
      return {
        ...current,
        runIndicesByScenario: {
          ...current.runIndicesByScenario,
          [scenarioId]: selected.includes(runIndex)
            ? selected.filter((index) => index !== runIndex)
            : [...selected, runIndex].sort((a, b) => a - b),
        },
      }
    })
  }, [engine, updateScope])

  const toggleResult = useCallback((scenarioId: string, paramName: string) => {
    updateScope((current) => {
      const runs = current.runIndicesByScenario[scenarioId] ?? allRuns(engine, scenarioId)
      const selected = current.resultParametersByScenario[scenarioId] ?? allResults(engine, scenarioId, runs)
      return {
        ...current,
        resultParametersByScenario: {
          ...current.resultParametersByScenario,
          [scenarioId]: selected.includes(paramName)
            ? selected.filter((name) => name !== paramName)
            : [...selected, paramName],
        },
      }
    })
  }, [engine, updateScope])

  const selectAllRuns = useCallback((scenarioId: string, selected: boolean) => {
    updateScope((current) => ({
      ...current,
      runIndicesByScenario: {
        ...current.runIndicesByScenario,
        [scenarioId]: selected
          ? allRuns(engine, scenarioId)
          : [],
      },
    }))
  }, [engine, updateScope])

  const selectAllResults = useCallback((scenarioId: string, selected: boolean) => {
    updateScope((current) => {
      const runs = current.runIndicesByScenario[scenarioId] ?? allRuns(engine, scenarioId)
      const parameters = selected ? allResults(engine, scenarioId, runs) : []
      return {
        ...current,
        resultParametersByScenario: {
          ...current.resultParametersByScenario,
          [scenarioId]: parameters,
        },
      }
    })
  }, [engine, updateScope])

  const updateRuntime = useCallback((
    id: string,
    update: FigureSetItemRuntime,
  ) => {
    setRuntime((current) => ({ ...current, [id]: update }))
  }, [])

  const generate = useCallback(async (stationingSource?: CenterlineStationingSource) => {
    if (draftItems.length === 0 || generating) return
    const items = draftItems
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    const revision = renderRevision.current
    setFigureSet((current) => {
      const waiting = current.items.filter(({ selection }) => {
        const { scenarioId, resultParameter } = selection
        const selected = scope.scenarioIds.includes(scenarioId) &&
          scope.resultParametersByScenario[scenarioId]?.includes(resultParameter) &&
          (selection.kind === 'geometry' || scope.runIndicesByScenario[scenarioId]?.includes(selection.runIndex))
        return selected && missingInputs.some((input) => input.scenarioKey === scenarioId &&
          (input.geometryFileName || (selection.kind === 'scalar' && input.datasetFileName)))
      })
      return { ...current, items: [...items, ...waiting] }
    })
    setRuntime(Object.fromEntries(
      items.map((item) => [item.id, { status: 'queued' as const }]),
    ))
    setGenerating(true)
    const summary = await runBoundedFigureQueue(items, {
      concurrency: 2,
      signal: controller.signal,
      itemId: (item) => item.id,
      worker: (item, signal) => planViewFigureSetRecipe.generate(
        { engine, overlays, stationingSource },
        item,
        signal,
      ),
      onUpdate: ({ id, status, result, error }) => {
        if (abortRef.current !== controller || revision !== renderRevision.current) return
        updateRuntime(id, {
          status,
          thumbnailUrl: result?.thumbnailUrl,
          error,
        })
      },
    })
    if (abortRef.current !== controller) return
    setGenerating(false)
    abortRef.current = null
    if (summary.cancelled || revision !== renderRevision.current) {
      setRuntime((current) => Object.fromEntries(
        Object.entries(current).map(([id, item]) => [
          id,
          item.status === 'ready' || item.status === 'error'
            ? item
            : { ...item, status: 'stale' },
        ]),
      ))
      appendNotices([{ level: 'warning', text: summary.cancelled
        ? 'Figure-set generation cancelled.'
        : 'The batch changed while previews were rendering. Generate the batch again to export it.' }])
      return
    }
    appendNotices([{
      level: summary.failed.size > 0 ? 'warning' : 'success',
      text: `Generated ${summary.completed.size} of ${draftItems.length} figure previews${summary.failed.size > 0 ? `; ${summary.failed.size} need review` : ''}.`,
    }])
  }, [
    appendNotices,
    draftItems,
    engine,
    generating,
    missingInputs,
    overlays,
    scope,
    updateRuntime,
  ])

  const cancel = useCallback(() => abortRef.current?.abort(), [])

  const markStale = useCallback(() => {
    renderRevision.current += 1
    setRuntime((current) => Object.fromEntries(
      Object.entries(current).map(([id, item]) => [
        id,
        item.status === 'ready' ? { ...item, status: 'stale' } : item,
      ]),
    ))
  }, [])

  const updateItem = useCallback((
    id: string,
    update: (item: PlanViewFigureSetItem) => PlanViewFigureSetItem,
  ) => {
    setFigureSet((current) => ({
      ...current,
      items: current.items.map((item) => item.id === id ? update(item) : item),
    }))
  }, [])

  const load = useCallback((document: PlanViewFigureSetDocument) => {
    abortRef.current?.abort()
    abortRef.current = null
    setGenerating(false)
    setFigureSet(document)
    setScope(document.scope ?? (document.items.length ? scopeFromItems(document.items) : undefined))
    setActiveScenarioId(document.items[0]?.selection.scenarioId ?? '')
    setRuntime(Object.fromEntries(
      document.items.map((item) => [item.id, { status: 'stale' as const }]),
    ))
  }, [])

  const reset = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    setFigureSet(createPlanViewFigureSetDocument())
    setRuntime({})
    setScope(undefined)
    setGenerating(false)
  }, [])

  return {
    scope,
    figureSet,
    runtime,
    activeScenarioId,
    draftItems,
    draftIds,
    draftCount: draftItems.length,
    reviewRequired: generating || draftItems.length !== figureSet.items.length
      || figureSet.items.some(item => !draftIds.has(item.id)
        || item.included && runtime[item.id]?.status !== 'ready'),
    generating,
    setActiveScenarioId,
    setName: (name: string) => setFigureSet((current) => ({ ...current, name })),
    toggleScenario,
    toggleRun,
    toggleResult,
    setTimesteps: (scenarioId: string, times?: string[]) => updateScope((current) => {
      const timestepsByScenario = { ...current.timestepsByScenario }
      if (times) timestepsByScenario[scenarioId] = times
      else delete timestepsByScenario[scenarioId]
      return { ...current, timestepsByScenario }
    }),
    selectAllRuns,
    selectAllResults,
    toggleIncluded: (id: string) => updateItem(id, (item) => ({
      ...item,
      included: !item.included,
    })),
    updateCaption: (id: string, caption: string) => updateItem(id, (item) => ({
      ...item,
      caption,
    })),
    moveItem: (id: string, direction: -1 | 1) => {
      setFigureSet((current) => movePlanViewFigureSetItem(
        current,
        id,
        direction,
      ))
    },
    updateItemSettings: (candidate: PlanViewFigureSetItem, update: SetStateAction<PlanViewResultSettings>) => {
      markStale()
      setFigureSet(current => {
        const prior = current.items.find(item => item.id === candidate.id) ?? candidate
        const settings = typeof update === 'function' ? update(candidate.settings) : update
        const items = current.items.some(item => item.id === prior.id) ? current.items : [...current.items, prior]
        return { ...current, items: items.map(item => ({
          ...item, settings: item.id === prior.id ? settings : item.settings,
        })) }
      })
    },
    updateParameterStyle: (
      resultParameter: string,
      style: PlanViewParameterStyle,
    ) => {
      renderRevision.current += 1
      setFigureSet((current) => ({
        ...current,
        items: current.items.map((item) =>
          item.selection.resultParameter === resultParameter
            ? {
                ...item,
                settings: withPlanViewParameterStyle(item.settings, style),
              }
            : item,
        ),
      }))
      setRuntime((current) => Object.fromEntries(
        Object.entries(current).map(([id, item]) => {
          const figure = figureSet.items.find((entry) => entry.id === id)
          return [
            id,
            figure?.selection.resultParameter === resultParameter
              ? { ...item, status: 'stale' as const }
              : item,
          ]
        }),
      ))
    },
    generate,
    cancel,
    markStale,
    load,
    reset,
  }
}
