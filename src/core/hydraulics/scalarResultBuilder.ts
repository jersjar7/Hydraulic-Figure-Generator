import type {
  Geometry,
  PlanViewResultScene,
  RunSelection,
} from '../types'
import { scalarResultMetadata } from './scalarResultMetadata'

const VALID_RESULT_MINIMUM = -900

function niceStep(value: number) {
  if (!Number.isFinite(value) || value <= 0) return 1
  const magnitude = 10 ** Math.floor(Math.log10(value))
  return [1, 2, 2.5, 5, 10]
    .map((factor) => factor * magnitude)
    .reduce((best, candidate) =>
      Math.abs(candidate - value) < Math.abs(best - value)
        ? candidate
        : best,
    )
}

export function resultRange(values: Float32Array, activeNodes?: Uint8Array) {
  let validMin = Number.POSITIVE_INFINITY
  let validMax = Number.NEGATIVE_INFINITY
  let validNodes = 0
  for (let node = 0; node < values.length; node += 1) {
    const value = values[node]
    if (
      (activeNodes && activeNodes[node] === 0) ||
      !Number.isFinite(value) ||
      value <= VALID_RESULT_MINIMUM
    ) {
      continue
    }
    validMin = Math.min(validMin, value)
    validMax = Math.max(validMax, value)
    validNodes += 1
  }
  if (validNodes === 0) {
    throw new Error('The selected result has no valid final-timestep values.')
  }
  const span = Math.max(validMax - validMin, Math.abs(validMax) * 0.01, 0.01)
  const autoInterval = niceStep(span / 10)
  const autoMin = Math.floor(validMin / autoInterval) * autoInterval
  let autoMax = Math.ceil(validMax / autoInterval) * autoInterval
  if (autoMax <= autoMin) autoMax = autoMin + autoInterval
  return {
    validMin,
    validMax,
    validNodes,
    autoMin,
    autoMax,
    autoInterval,
  }
}

function activeSurface(geometry: Geometry, activeElements: Uint8Array) {
  const { elementTriangleOffsets, tris, N } = geometry
  if (elementTriangleOffsets?.length !== activeElements.length + 1) {
    throw new Error('The active-element mask does not match the mesh.')
  }
  const triangles = new Uint32Array(tris.length)
  const activeNodes = new Uint8Array(N)
  let count = 0
  for (let element = 0; element < activeElements.length; element += 1) {
    if (!activeElements[element]) continue
    for (let index = elementTriangleOffsets[element]; index < elementTriangleOffsets[element + 1]; index += 1) {
      const node = tris[index]
      triangles[count++] = node
      activeNodes[node] = 1
    }
  }
  return { triangles: triangles.subarray(0, count), activeNodes }
}

export function buildScalarResultScene(
  selection: RunSelection,
  paramName: string,
  values: Float32Array,
  activeElements?: Uint8Array,
): PlanViewResultScene {
  const projected = selection.condition.projected
  const parameter = selection.run.params[paramName]
  if (!projected) throw new Error('The selected scenario needs geometry.')
  if (!parameter) {
    throw new Error(`The selected run does not include ${paramName}.`)
  }
  if (parameter.vector) {
    throw new Error(`${paramName} is a vector result, not a scalar result.`)
  }
  if (values.length !== projected.N) {
    throw new Error(
      'Geometry and result datasets have different node counts. Replace the mismatched scenario inputs.',
    )
  }
  const displayValues = /Water_?Depth/i.test(paramName)
    ? Float32Array.from(values, (value) =>
        Number.isFinite(value) && value > 0 ? value : -999,
      )
    : values
  const surface = activeElements ? activeSurface(projected, activeElements) : undefined
  return {
    condition: selection.condition,
    selection,
    outputKind: 'scalar',
    projected,
    result: scalarResultMetadata(paramName),
    values: displayValues,
    ...(surface ? { surfaceTriangles: surface.triangles } : {}),
    ...resultRange(displayValues, surface?.activeNodes),
  }
}
