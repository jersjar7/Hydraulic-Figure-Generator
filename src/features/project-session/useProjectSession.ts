import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { HydraulicEngine } from '../../core/hydraulicEngine'
import type {
  ConditionKey,
  ScenarioRole,
} from '../../core/types'
import type { ScenarioSelection } from './scenarioSelection'
import type { HydraulicInputReference } from '../project-lifecycle/workspaceSessionProjectFile'

export type { ScenarioSelection } from './scenarioSelection'

type ScenarioRoles = Pick<
  ScenarioSelection,
  'baselineId' | 'comparisonId' | 'assessmentId'
>

export function reconcileScenarioRoles(
  scenarioIds: ConditionKey[],
  current: ScenarioRoles,
  expectedIds: readonly ConditionKey[] = [],
): ScenarioRoles {
  if (scenarioIds.length === 0) return current

  // A scenario referenced by the project can be temporarily absent while its files are reattached.
  const isKnown = (key: ConditionKey) => scenarioIds.includes(key) || expectedIds.includes(key)
  const temporaryPair = scenarioIds.length > 1 && current.baselineId === current.comparisonId
  const baselineId = !temporaryPair && isKnown(current.baselineId)
    ? current.baselineId
    : scenarioIds.includes('EX')
      ? 'EX'
      : scenarioIds.includes('NA')
        ? 'NA'
        : scenarioIds[0]
  const comparisonId = current.comparisonId !== baselineId && isKnown(current.comparisonId)
    ? current.comparisonId
    : ['PR', 'NA', ...scenarioIds].find(
      (candidate) => scenarioIds.includes(candidate) && candidate !== baselineId,
    ) ?? baselineId
  const assessmentId = isKnown(current.assessmentId)
    ? current.assessmentId
    : baselineId

  return { baselineId, comparisonId, assessmentId }
}

export function useProjectSession() {
  const [engine, setEngine] = useState(() => new HydraulicEngine())
  const [dataVersion, setDataVersion] = useState(0)
  const [baselineId, setBaselineId] = useState<ConditionKey>('EX')
  const [comparisonId, setComparisonId] = useState<ConditionKey>('PR')
  const [assessmentId, setAssessmentId] = useState<ConditionKey>('EX')
  const [runByScenario, setRunByScenario] = useState<
    Record<ConditionKey, number>
  >({})
  const savedLabelsRef = useRef<Record<ConditionKey, string>>({})
  const savedCrsOverridesRef = useRef<Record<ConditionKey, string>>({})
  const [expectedInputs, setExpectedInputs] = useState<
    readonly HydraulicInputReference[]
  >([])

  const scenarios = useMemo(
    () => {
      // The engine is mutable; the revision makes mutations observable to React.
      void dataVersion
      return engine.scenarios()
    },
    [dataVersion, engine],
  )

  const { currentInputReferences, smsFiles } = useMemo(() => {
    const smsFiles = new Map<string, File>()
    const currentInputReferences: HydraulicInputReference[] = scenarios.map((scenario) => {
      const geometry = engine.sourceFile(scenario.key, 'geometry')
      const datasets = engine.sourceFile(scenario.key, 'datasets')
      if (geometry) smsFiles.set(geometry.copyId, geometry.file)
      if (datasets) smsFiles.set(datasets.copyId, datasets.file)
      return {
        scenarioKey: scenario.key,
        scenarioLabel: scenario.label,
        geometryFileName: scenario.geometryFileName ?? '',
        datasetFileName: scenario.datasetFileName ?? '',
        ...(geometry ? { geometryCopyId: geometry.copyId } : {}),
        ...(datasets ? { datasetCopyId: datasets.copyId } : {}),
        ...(scenario.crsOverride ? { crsOverride: scenario.crsOverride } : {}),
      }
    })
    return { currentInputReferences, smsFiles }
  }, [engine, scenarios])
  const inputReferences = useMemo(() => {
    if (expectedInputs.length === 0) return currentInputReferences
    const referencesByScenario = new Map(expectedInputs.map((input) => [input.scenarioKey, input]))
    for (const loaded of currentInputReferences) {
      const saved = referencesByScenario.get(loaded.scenarioKey)
      const geometryCopyId = loaded.geometryFileName ? loaded.geometryCopyId : saved?.geometryCopyId
      const datasetCopyId = loaded.datasetFileName ? loaded.datasetCopyId : saved?.datasetCopyId
      const crsOverride = loaded.geometryFileName ? loaded.crsOverride : saved?.crsOverride
      referencesByScenario.set(loaded.scenarioKey, {
        scenarioKey: loaded.scenarioKey,
        scenarioLabel: loaded.scenarioLabel,
        geometryFileName: loaded.geometryFileName || saved?.geometryFileName || '',
        datasetFileName: loaded.datasetFileName || saved?.datasetFileName || '',
        ...(geometryCopyId ? { geometryCopyId } : {}),
        ...(datasetCopyId ? { datasetCopyId } : {}),
        ...(crsOverride ? { crsOverride } : {}),
      })
    }
    return [...referencesByScenario.values()]
  }, [currentInputReferences, expectedInputs])
  const missingInputReferences = expectedInputs.flatMap((expected) => {
    const loaded = scenarios.find((scenario) => scenario.key === expected.scenarioKey)
    const geometryFileName = loaded?.geometryFileName ? '' : expected.geometryFileName
    const datasetFileName = loaded?.datasetFileName ? '' : expected.datasetFileName
    return geometryFileName || datasetFileName
      ? [{ ...expected, geometryFileName, datasetFileName }]
      : []
  })

  useEffect(() => {
    const ids = scenarios.map((scenario) => scenario.key)
    if (ids.length === 0) return

    const reconciled = reconcileScenarioRoles(ids, {
      baselineId,
      comparisonId,
      assessmentId,
    }, expectedInputs.map(({ scenarioKey }) => scenarioKey))
    if (reconciled.baselineId !== baselineId) {
      setBaselineId(reconciled.baselineId)
    }
    if (reconciled.comparisonId !== comparisonId) {
      setComparisonId(reconciled.comparisonId)
    }
    if (reconciled.assessmentId !== assessmentId) {
      setAssessmentId(reconciled.assessmentId)
    }

    setRunByScenario((current) => {
      const next = { ...current }
      for (const id of ids) {
        const runCount = engine.runOptions(id).length
        const selected = current[id] ?? 0
        next[id] = runCount === 0 || selected < runCount ? selected : 0
      }
      const unchanged =
        Object.keys(current).length === Object.keys(next).length &&
        Object.entries(next).every(([key, value]) => current[key] === value)
      return unchanged ? current : next
    })
  }, [
    assessmentId,
    baselineId,
    comparisonId,
    engine,
    expectedInputs,
    scenarios,
  ])

  const ingest = useCallback(
    async (files: File[]) => {
      const notices = await engine.ingest(files, savedCrsOverridesRef.current)
      for (const [key, label] of Object.entries(savedLabelsRef.current)) {
        engine.renameCondition(key, label)
      }
      setDataVersion((value) => value + 1)
      return notices
    },
    [engine],
  )

  const removeCondition = useCallback(
    (key: ConditionKey) => {
      engine.removeCondition(key)
      setExpectedInputs((current) => current.filter((input) => input.scenarioKey !== key))
      delete savedCrsOverridesRef.current[key]
      setRunByScenario((current) => {
        const next = { ...current }
        delete next[key]
        return next
      })
      setDataVersion((value) => value + 1)
    },
    [engine],
  )

  const renameCondition = useCallback(
    (key: ConditionKey, label: string) => {
      engine.renameCondition(key, label)
      savedLabelsRef.current[key] = label
      setDataVersion((value) => value + 1)
    },
    [engine],
  )

  const applyProjectionOverride = useCallback(
    (key: ConditionKey, crs: string) => {
      try {
        const projected = engine.applyProjectionOverride(key, crs)
        savedCrsOverridesRef.current[key] = crs.trim()
        setDataVersion((value) => value + 1)
        return {
          level: 'success' as const,
          text: `${engine.condition(key)?.label ?? key} geometry projected successfully: ${projected.N.toLocaleString()} nodes.`,
        }
      } catch (error) {
        return {
          level: 'error' as const,
          text: error instanceof Error ? error.message : String(error),
        }
      }
    },
    [engine],
  )

  const changeRole = useCallback(
    (role: ScenarioRole, key: ConditionKey) => {
      if (role === 'baseline') {
        if (key === comparisonId) setComparisonId(baselineId)
        setBaselineId(key)
        return
      }
      if (role === 'comparison') {
        if (key === baselineId) setBaselineId(comparisonId)
        setComparisonId(key)
        return
      }
      setAssessmentId(key)
    },
    [baselineId, comparisonId],
  )

  const changeRun = useCallback((key: ConditionKey, index: number) => {
    setRunByScenario((current) => ({ ...current, [key]: index }))
  }, [])

  const loadSelection = useCallback(
    (selection: Partial<ScenarioSelection>) => {
      setBaselineId(selection.baselineId ?? 'EX')
      setComparisonId(selection.comparisonId ?? 'PR')
      setAssessmentId(selection.assessmentId ?? 'EX')
      setRunByScenario(selection.runByScenario ?? {})
      savedLabelsRef.current = selection.labels ?? {}
      savedCrsOverridesRef.current = selection.crsOverrides ?? {}
      for (const [key, label] of Object.entries(savedLabelsRef.current)) {
        engine.renameCondition(key, label)
      }
      setDataVersion((value) => value + 1)
    },
    [engine],
  )

  const loadInputReferences = useCallback(
    (references: readonly HydraulicInputReference[], restoredEngine?: HydraulicEngine) => {
      setExpectedInputs(references.map((reference) => ({ ...reference })))
      savedLabelsRef.current = Object.fromEntries(references.map(({ scenarioKey, scenarioLabel }) => [scenarioKey, scenarioLabel]))
      savedCrsOverridesRef.current = Object.fromEntries(references.flatMap(({ scenarioKey, crsOverride }) =>
        crsOverride ? [[scenarioKey, crsOverride]] : []))
      if (restoredEngine) setEngine(restoredEngine)
    },
    [],
  )

  const reset = useCallback(() => {
    engine.reset()
    savedLabelsRef.current = {}
    savedCrsOverridesRef.current = {}
    setExpectedInputs([])
    setBaselineId('EX')
    setComparisonId('PR')
    setAssessmentId('EX')
    setRunByScenario({})
    setDataVersion((value) => value + 1)
  }, [engine])

  return {
    engine,
    scenarios,
    baselineId,
    comparisonId,
    assessmentId,
    runByScenario,
    crsOverrides: { ...savedCrsOverridesRef.current },
    inputReferences,
    smsFiles,
    missingInputReferences,
    ingest,
    removeCondition,
    renameCondition,
    applyProjectionOverride,
    changeRole,
    changeRun,
    loadSelection,
    loadInputReferences,
    reset,
  }
}
