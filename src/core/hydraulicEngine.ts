import type {
  ConditionData,
  ComparisonTimesteps,
  ConditionKey,
  IngestNotice,
  RunSelection,
} from './types'
import { conditionNodeCountsMatch, standaloneResultFitsGeometry, standaloneResultWarnings } from './hydraulics/conditionCompatibility'
import { projectGeometry } from './hydraulics/geometryProjection'
import {
  getH5Runtime,
  type H5File,
  type H5Runtime,
} from './hydraulics/h5Runtime'
import { inferScenarioDescriptor } from './hydraulics/scenarioDetection'
import { buildWseAssessmentLineCollection } from './hydraulics/wseAssessmentBuilder'
import {
  finalActiveElements,
  isDatasetsFile,
  isGeometryFile,
  readDatasets,
  readGeometry,
} from './hydraulics/smsH5Reader'
import { FINAL_TIMESTEP, resultFrameIndex, sameUnscaledTimeline, validateComparisonTimestep } from './hydraulics/resultTimesteps'
import { SmsResultValues } from './hydraulics/smsResultValues'
import { buildHydraulicCrossSectionScene } from './hydraulics/crossSectionBuilder'
import type { CrossSectionLine } from './types'
import {
  buildWseDifferenceScene,
  findResultParam,
} from './hydraulics/wseDifferenceBuilder'
import { buildScalarResultScene } from './hydraulics/scalarResultBuilder'
import { scalarResultOptions } from './hydraulics/scalarResultMetadata'
import {
  buildPlanViewGeometryScene,
  isPlanViewGeometryOutput,
  planViewGeometryOutputOptions,
} from './hydraulics/planViewGeometryResults'

export { conditionNodeCountsMatch } from './hydraulics/conditionCompatibility'
export {
  inferScenarioDescriptor,
  type ScenarioDescriptor,
} from './hydraulics/scenarioDetection'
export {
  findWseDifferenceExtrema,
  formatWseExtremumLabel,
  type WseDifferenceExtrema,
  type WseDifferenceExtremum,
} from './hydraulics/wseExtrema'
export { runDisplayName } from './hydraulics/runDisplayName'

export type HydraulicSourceKind = 'geometry' | 'datasets'
export type HydraulicSourceIdentity = Readonly<{
  scenarioKey: ConditionKey
  kind: HydraulicSourceKind
  copyId: string
}>
export type HydraulicSourceFile = Readonly<{ file: File; copyId: string }>

const VELOCITY_VECTOR_PATTERN = /^Velocity(?:_ft_p_s)?$/i
let hydraulicFileSequence = 0

export class HydraulicEngine {
  private readonly conditions = new Map<ConditionKey, ConditionData>()

  private readonly valueCache = new SmsResultValues()

  private readonly sources = new Map<ConditionKey, Partial<Record<HydraulicSourceKind, HydraulicSourceFile>>>()

  private resetRevision = 0

  private h5Runtime: H5Runtime | null = null

  private unlinkFile(path: string | undefined) {
    if (!path || !this.h5Runtime) return
    try {
      this.h5Runtime.FS.unlink(path)
    } catch {
      // The in-memory file may already have been released.
    }
  }

  private releaseDataset(condition: ConditionData) {
    const file = condition.datasetFile as H5File | undefined
    try {
      file?.close()
    } catch {
      // Continue releasing the WASM path even if HDF5 reports a close error.
    }
    this.unlinkFile(condition.datasetFilePath)
    condition.datasetFile = undefined
    condition.datasetFilePath = undefined
    condition.datasetFileName = undefined
    condition.datasets = undefined
  }

  sourceFile(scenarioKey: ConditionKey, kind: HydraulicSourceKind) {
    return this.sources.get(scenarioKey)?.[kind]
  }

  private retainSource(
    scenarioKey: ConditionKey,
    kind: HydraulicSourceKind,
    file: File,
    expected?: HydraulicSourceIdentity,
  ) {
    if (expected && (expected.scenarioKey !== scenarioKey || expected.kind !== kind)) {
      throw new Error('The saved H5 copy does not match the recorded scenario and input type.')
    }
    const sources = this.sources.get(scenarioKey) ?? {}
    sources[kind] = { file, copyId: expected?.copyId ?? crypto.randomUUID() }
    this.sources.set(scenarioKey, sources)
  }

  async ingest(
    files: File[],
    projectionOverrides: Readonly<Record<ConditionKey, string>> = {},
    expectedSources?: ReadonlyMap<File, HydraulicSourceIdentity>,
  ) {
    const revision = this.resetRevision
    const wasm = await getH5Runtime()
    if (revision !== this.resetRevision) return []
    this.h5Runtime = wasm
    const notices: IngestNotice[] = []

    for (const file of files) {
      let path: string | undefined
      let h5File: H5File | undefined
      let keepFileOpen = false
      try {
        const buffer = await file.arrayBuffer()
        if (revision !== this.resetRevision) return []
        const bytes = new Uint8Array(buffer)
        hydraulicFileSequence += 1
        path = `hydraulic_${hydraulicFileSequence}_${file.name.replace(/[^\w.]/g, '_')}`
        try {
          wasm.FS.unlink(path)
        } catch {
          // A new in-memory path normally has nothing to remove.
        }
        wasm.FS.writeFile(path, bytes)
        h5File = new wasm.File(path, 'r')

        if (isGeometryFile(h5File)) {
          const geometry = readGeometry(h5File)
          const descriptor = inferScenarioDescriptor(
            geometry.meshName,
            file.name,
          )
          if (!descriptor) {
            throw new Error(
              'Geometry was found, but its scenario could not be identified. Include a shared scenario name in the geometry and datasets filenames.',
            )
          }
          this.retainSource(descriptor.key, 'geometry', file, expectedSources?.get(file))
          const condition = this.getCondition(descriptor.key, descriptor)
          condition.geometryFileName = file.name
          condition.geometry = geometry
          const override = projectionOverrides[descriptor.key]?.trim()
          condition.crsOverride = override || undefined
          try {
            condition.projected = projectGeometry({
              ...geometry,
              wkt: override || geometry.wkt,
            })
            condition.projectionError = undefined
            notices.push({
              level: 'success',
              text: `${condition.label} geometry: ${geometry.N.toLocaleString()} nodes${override ? ' using the saved CRS override' : ''}`,
            })
          } catch (error) {
            condition.projected = undefined
            condition.projectionError =
              error instanceof Error ? error.message : String(error)
            notices.push({
              level: 'error',
              text: `${file.name}: ${condition.projectionError}`,
            })
          }
        } else if (isDatasetsFile(h5File)) {
          const datasets = readDatasets(h5File)
          const descriptor = inferScenarioDescriptor(
            datasets.runs[0]?.name ?? '',
            file.name,
          )
          if (!descriptor) {
            throw new Error(
              'Datasets were found, but their scenario could not be identified. Include a shared scenario name in the geometry and datasets filenames.',
            )
          }
          this.retainSource(descriptor.key, 'datasets', file, expectedSources?.get(file))
          const condition = this.getCondition(descriptor.key, descriptor)
          this.releaseDataset(condition)
          condition.datasetFileName = file.name
          condition.datasetFile = h5File
          condition.datasetFilePath = path
          condition.datasets = datasets
          keepFileOpen = true
          notices.push({
            level: 'success',
            text: `${condition.label} datasets: ${datasets.runs.length} run${datasets.runs.length === 1 ? '' : 's'}`,
          })
          notices.push(...(datasets.warnings ?? []).map((text) => ({ level: 'warning' as const, text })))
        } else {
          notices.push({
            level: 'warning',
            text: `${file.name} is not an SMS geometry or datasets H5 file.`,
          })
        }
      } catch (error) {
        if (revision !== this.resetRevision) return []
        notices.push({
          level: 'error',
          text: `${file.name}: ${error instanceof Error ? error.message : String(error)}`,
        })
      } finally {
        if (!keepFileOpen) {
          try {
            h5File?.close()
          } catch {
            // Invalid files still need their WASM path released.
          }
          this.unlinkFile(path)
        }
      }
    }

    for (const condition of this.conditions.values()) {
      notices.push(...standaloneResultWarnings(condition).map((text) => ({ level: 'warning' as const, text })))
      if (
        condition.geometry &&
        condition.datasets &&
        !conditionNodeCountsMatch(condition)
      ) {
        notices.push({
          level: 'error',
          text: `${condition.label} geometry and datasets have different node counts. Replace the mismatched input before generating.`,
        })
      }
    }

    this.valueCache.clear()
    return notices
  }

  reset() {
    this.resetRevision += 1
    for (const condition of this.conditions.values()) {
      this.releaseDataset(condition)
    }
    this.conditions.clear()
    this.sources.clear()
    this.valueCache.clear()
  }

  removeCondition(key: ConditionKey) {
    const condition = this.conditions.get(key)
    if (condition) this.releaseDataset(condition)
    this.conditions.delete(key)
    this.sources.delete(key)
    this.valueCache.clear()
  }

  getCondition(
    key: ConditionKey,
    descriptor?: Pick<ConditionData, 'label' | 'kind'>,
  ) {
    const existing = this.conditions.get(key)
    if (existing) return existing
    const condition: ConditionData = {
      key,
      label: descriptor?.label ?? key,
      kind: descriptor?.kind ?? 'other',
    }
    this.conditions.set(key, condition)
    return condition
  }

  scenarios() {
    const order: Record<string, number> = { EX: 0, PR: 1, NA: 2 }
    return [...this.conditions.values()].sort(
      (first, second) =>
        (order[first.key] ?? 10) - (order[second.key] ?? 10) ||
        first.label.localeCompare(second.label),
    )
  }

  renameCondition(key: ConditionKey, label: string) {
    const condition = this.conditions.get(key)
    const nextLabel = label.trim()
    if (condition && nextLabel) condition.label = nextLabel
  }

  applyProjectionOverride(key: ConditionKey, crs: string) {
    const condition = this.conditions.get(key)
    if (!condition?.geometry) {
      throw new Error('Load the scenario geometry before applying a CRS override.')
    }
    const override = crs.trim()
    if (!override) throw new Error('Enter a CRS WKT or PROJ definition.')
    const projected = projectGeometry({ ...condition.geometry, wkt: override })
    condition.projected = projected
    condition.crsOverride = override
    condition.projectionError = undefined
    this.valueCache.clear()
    return projected
  }

  condition(key: ConditionKey) {
    return this.conditions.get(key)
  }

  runOptions(key: ConditionKey): RunSelection[] {
    const condition = this.conditions.get(key)
    if (
      !condition?.projected ||
      !condition.datasets ||
      !conditionNodeCountsMatch(condition)
    ) {
      return []
    }
    return condition.datasets.runs.map((run, index) => ({
      key,
      condition,
      run,
      index,
    }))
  }

  scalarResultOptions(key: ConditionKey, runIndex: number) {
    const selection = this.runOptions(key)[runIndex]
    return selection ? scalarResultOptions(selection.run).filter(({ paramName }) =>
      standaloneResultFitsGeometry(selection.condition.geometry, selection.run.params[paramName])) : []
  }

  planViewResultOptions(key: ConditionKey, runIndex: number) {
    const condition = this.conditions.get(key)
    const scalar = this.scalarResultOptions(key, runIndex).map((option) => ({
      ...option,
      kind: 'scalar' as const,
      runDependent: true,
    }))
    return [...planViewGeometryOutputOptions(condition), ...scalar]
  }

  buildPlanViewResult(
    key: ConditionKey,
    runIndex: number | undefined,
    paramName: string,
    timestep?: string,
  ) {
    if (isPlanViewGeometryOutput(paramName)) {
      const condition = this.conditions.get(key)
      if (!condition) throw new Error('Select one hydraulic scenario.')
      return buildPlanViewGeometryScene(condition, paramName)
    }
    if (runIndex === undefined) {
      throw new Error('Select one complete hydraulic scenario and run.')
    }
    const run = this.runOptions(key)[runIndex]
    if (!run) {
      throw new Error('Select one complete hydraulic scenario and run.')
    }
    const selection = { ...run, timestep: timestep === FINAL_TIMESTEP ? undefined : timestep }
    const parameter = selection.run.params[paramName]
    if (!parameter) throw new Error(`The selected run does not include ${paramName}.`)
    if (!standaloneResultFitsGeometry(selection.condition.geometry, parameter)) {
      throw new Error('The selected result does not match the mesh node or element count.')
    }
    const values = this.valueCache.scalar(selection, paramName)
    const mask = finalActiveElements(selection.condition.datasetFile as H5File, parameter, resultFrameIndex(parameter, timestep))
    const scene = buildScalarResultScene(selection, paramName, values, mask)
    const velocityParam = findResultParam(selection.run, VELOCITY_VECTOR_PATTERN)
    if (velocityParam && selection.run.params[velocityParam]?.vector && !timestep?.startsWith('i:')) {
      try {
        const velocity = this.valueCache.vector(selection, velocityParam)
        if (
          velocity.vx.length === scene.projected.N &&
          velocity.vy.length === scene.projected.N
        ) {
          const depthParam = findResultParam(selection.run, /Water_?Depth/i)
          let maxMagnitude = 0
          for (let index = 0; index < velocity.vx.length; index += 1) {
            const magnitude = Math.hypot(
              velocity.vx[index],
              velocity.vy[index],
            )
            if (Number.isFinite(magnitude)) {
              maxMagnitude = Math.max(maxMagnitude, magnitude)
            }
          }
          scene.velocityVectors = {
            ...velocity,
            depth: depthParam
              ? this.valueCache.scalar(selection, depthParam)
              : undefined,
            maxMagnitude,
          }
        }
      } catch {
        // A malformed optional vector dataset must not block the scalar map.
      }
    }
    return scene
  }

  isReady(baselineKey: ConditionKey, comparisonKey: ConditionKey) {
    return (
      baselineKey !== comparisonKey &&
      this.runOptions(baselineKey).length > 0 &&
      this.runOptions(comparisonKey).length > 0
    )
  }

  commonBounds(keys: Iterable<ConditionKey> = this.conditions.keys()) {
    let x0 = Number.POSITIVE_INFINITY
    let x1 = Number.NEGATIVE_INFINITY
    let y0 = Number.POSITIVE_INFINITY
    let y1 = Number.NEGATIVE_INFINITY

    for (const key of keys) {
      const bbox = this.conditions.get(key)?.projected?.bbox
      if (!bbox) continue
      x0 = Math.min(x0, bbox.x0)
      x1 = Math.max(x1, bbox.x1)
      y0 = Math.min(y0, bbox.y0)
      y1 = Math.max(y1, bbox.y1)
    }

    if (!Number.isFinite(x0)) return { x0: -1, x1: 1, y0: -1, y1: 1 }
    const padX = (x1 - x0) * 0.08
    const padY = (y1 - y0) * 0.08
    return {
      x0: x0 - padX,
      x1: x1 + padX,
      y0: y0 - padY,
      y1: y1 + padY,
    }
  }

  buildWseDifference(
    baselineKey: ConditionKey,
    baselineIndex: number,
    comparisonKey: ConditionKey,
    comparisonIndex: number,
    dryDepth: number,
    timesteps?: ComparisonTimesteps,
  ) {
    const existing = this.runOptions(baselineKey)[baselineIndex]
    const proposed = this.runOptions(comparisonKey)[comparisonIndex]
    if (!existing || !proposed) {
      throw new Error('Select one complete Baseline run and one complete Comparison run.')
    }
    if (baselineKey === comparisonKey) {
      throw new Error('Baseline and Comparison must use different scenarios.')
    }
    existing.timestep = timesteps?.baseline
    proposed.timestep = timesteps?.comparison
    validateComparisonTimestep(existing.run, existing.timestep)
    validateComparisonTimestep(proposed.run, proposed.timestep)

    const existingWseParam = findResultParam(existing.run, /Water_?Elev|WSE/i)
    const proposedWseParam = findResultParam(proposed.run, /Water_?Elev|WSE/i)
    const existingDepthParam = findResultParam(existing.run, /Water_?Depth/i)
    const proposedDepthParam = findResultParam(proposed.run, /Water_?Depth/i)
    if (
      !existingWseParam ||
      !proposedWseParam ||
      !existingDepthParam ||
      !proposedDepthParam
    ) {
      throw new Error(
        'Both selected runs need Water_Elev_ft and Water_Depth_ft datasets.',
      )
    }

    const existingWse = this.valueCache.scalar(existing, existingWseParam)
    const proposedWse = this.valueCache.scalar(proposed, proposedWseParam)
    const existingDepth = this.valueCache.scalar(existing, existingDepthParam)
    const proposedDepth = this.valueCache.scalar(proposed, proposedDepthParam)
    return buildWseDifferenceScene({
      existing,
      proposed,
      existingWse,
      proposedWse,
      existingDepth,
      proposedDepth,
      dryDepth,
    })
  }

  buildWseAssessmentLines(
    scenarioKey: ConditionKey,
    runIndex: number,
    dryDepth: number,
    interval: number,
  ) {
    const selection = this.runOptions(scenarioKey)[runIndex]
    const scenario = this.condition(scenarioKey)
    if (!selection || !scenario) {
      throw new Error('Select a complete assessment-source run before generating assessment lines.')
    }
    const wseParam = findResultParam(selection.run, /Water_?Elev|WSE/i)
    const depthParam = findResultParam(selection.run, /Water_?Depth/i)
    if (!wseParam || !depthParam) {
      throw new Error(
        `The selected ${scenario.label} run needs Water_Elev_ft and Water_Depth_ft datasets.`,
      )
    }
    return buildWseAssessmentLineCollection({
      scenarioKey,
      selection,
      wse: this.valueCache.scalar(selection, wseParam),
      depth: this.valueCache.scalar(selection, depthParam),
      dryDepth,
      interval,
    })
  }

  buildCrossSection(
    baselineKey: ConditionKey,
    baselineIndex: number,
    comparisonKey: ConditionKey,
    comparisonIndex: number,
    line: CrossSectionLine,
    dryDepth: number,
    sampleSpacing = 1,
    timesteps?: ComparisonTimesteps,
  ) {
    const baseline = this.runOptions(baselineKey)[baselineIndex]
    const comparison = this.runOptions(comparisonKey)[comparisonIndex]
    if (!baseline || !comparison) {
      throw new Error('Select one complete Baseline run and one complete Comparison run.')
    }
    if (baselineKey === comparisonKey) {
      throw new Error('Baseline and Comparison must use different scenarios.')
    }
    const results = (selection: typeof baseline & { timestep?: string }) => {
      validateComparisonTimestep(selection.run, selection.timestep)
      const wseParam = findResultParam(selection.run, /Water_?Elev|WSE/i)
      const depthParam = findResultParam(selection.run, /Water_?Depth/i)
      const velocityParam = findResultParam(
        selection.run,
        /^Velocity(?:_ft_p_s)?$|Velocity_ft_p_s/i,
      )
      if (!wseParam || !depthParam) {
        throw new Error(
          `${selection.condition.label} needs Water_Elev_ft and Water_Depth_ft datasets.`,
        )
      }
      return {
        ground: selection.condition.projected!.z,
        wse: this.valueCache.scalar(selection, wseParam),
        depth: this.valueCache.scalar(selection, depthParam),
        velocity: velocityParam && (!selection.timestep || selection.timestep === FINAL_TIMESTEP ||
          selection.run.params[velocityParam].times?.some((time) => `s:${time}` === selection.timestep) ||
          (selection.timestep.startsWith('i:') && sameUnscaledTimeline(selection.run.params[wseParam], selection.run.params[velocityParam])))
          ? this.valueCache.vector(selection, velocityParam)
          : undefined,
      }
    }
    return buildHydraulicCrossSectionScene({
      baseline: { ...baseline, timestep: timesteps?.baseline },
      comparison: { ...comparison, timestep: timesteps?.comparison },
      line,
      baselineResults: results({ ...baseline, timestep: timesteps?.baseline }),
      comparisonResults: results({ ...comparison, timestep: timesteps?.comparison }),
      dryDepth,
      sampleSpacing,
    })
  }

}
