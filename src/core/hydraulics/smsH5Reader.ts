import type {
  DatasetCatalog,
  DatasetParam,
  DatasetRun,
  Geometry,
} from '../types'
import type { H5File } from './h5Runtime'
import { attachGrainSizeShear } from './smsGrainSizeShear'
import { readResultTimes } from './resultTimesteps'

export function normalizeSmsWkt(value: unknown) {
  if (value == null) return null
  const wkt = String(value).trim()
  if (!wkt || /^\*+$/.test(wkt)) return null
  return wkt
}

function hasMeshGeometry(file: H5File, base: string) {
  try {
    const nodes = file.get(`${base}/Nodes/NodeLocs`)
    const elements = file.get(`${base}/Elements/Nodeids`)
    return (nodes.shape?.[1] ?? 0) >= 2 && (elements.shape?.[1] ?? 0) >= 3
  } catch {
    return false
  }
}

function findMeshGroup(file: H5File) {
  const module = file.get('2DMeshModule')
  return module.keys?.().find((key) => hasMeshGeometry(file, `2DMeshModule/${key}`))
}

export function readGeometry(file: H5File): Geometry {
  const meshName = findMeshGroup(file)
  if (!meshName) {
    throw new Error(
      'No SMS mesh group with Nodes/NodeLocs and Elements/Nodeids was found.',
    )
  }

  const base = `2DMeshModule/${meshName}`
  const nodeDataset = file.get(`${base}/Nodes/NodeLocs`)
  const nodeCount = nodeDataset.shape?.[0] ?? 0
  const locations = nodeDataset.value as ArrayLike<number>
  const xy = new Float64Array(nodeCount * 2)
  const z = new Float32Array(nodeCount)

  for (let index = 0; index < nodeCount; index += 1) {
    xy[index * 2] = locations[index * 3]
    xy[index * 2 + 1] = locations[index * 3 + 1]
    z[index] = locations[index * 3 + 2]
  }

  const elementDataset = file.get(`${base}/Elements/Nodeids`)
  const elementValues = elementDataset.value as ArrayLike<number>
  const elementCount = elementDataset.shape?.[0] ?? 0
  const elementWidth = elementDataset.shape?.[1] ?? 0
  const triangleIds: number[] = []
  const elementTriangleOffsets = new Uint32Array(elementCount + 1)

  for (let element = 0; element < elementCount; element += 1) {
    const ids: number[] = []
    for (let position = 0; position < elementWidth; position += 1) {
      const id = elementValues[element * elementWidth + position]
      if (id > 0) ids.push(id - 1)
    }
    if (ids.length >= 3) triangleIds.push(ids[0], ids[1], ids[2])
    if (ids.length === 4) triangleIds.push(ids[0], ids[2], ids[3])
    elementTriangleOffsets[element + 1] = triangleIds.length
  }

  let wkt: string | null = null
  try {
    const raw = file.get(`${base}/Coordinates`).attrs?.WKT?.value
    wkt = normalizeSmsWkt(raw)
  } catch {
    wkt = null
  }

  return {
    meshName,
    N: nodeCount,
    xy,
    z,
    tris: new Uint32Array(triangleIds),
    elementTriangleOffsets,
    wkt,
  }
}

export function isGeometryFile(file: H5File) {
  try {
    return Boolean(findMeshGroup(file))
  } catch {
    return false
  }
}

export function readDatasets(file: H5File): DatasetCatalog {
  const datasetRoot = file.get('Datasets')
  const runs: DatasetRun[] = []
  const names = datasetRoot.keys?.() ?? []

  for (const name of names) {
    if (name === 'Z' || name === 'Guid') continue
    const runGroup = file.get(`Datasets/${name}`)
    if (!runGroup.keys) continue
    const params: DatasetRun['params'] = {}

    for (const paramName of runGroup.keys()) {
      const paramGroup = file.get(`Datasets/${name}/${paramName}`)
      if (!paramGroup.keys?.().includes('Values')) continue
      const shape = file.get(`Datasets/${name}/${paramName}/Values`).shape ?? []
      const times = readResultTimes(file, `Datasets/${name}/${paramName}`, shape[0])
      params[paramName] = { shape, vector: shape.length === 3, ...(times && { times }) }
    }

    if (Object.keys(params).length > 0) runs.push({ name, params })
  }

  const warnings = attachGrainSizeShear(file, names, runs)
  return warnings.length ? { runs, warnings } : { runs }
}

export function isDatasetsFile(file: H5File) {
  try {
    return (
      file
        .get('Datasets')
        .keys?.()
        .some((key) => key !== 'Z' && key !== 'Guid') ?? false
    )
  } catch {
    return false
  }
}

export function finalTimestep(
  file: H5File,
  runName: string,
  paramName: string,
  standalonePath?: string,
  frame?: number,
) {
  const dataset = file.get(`${standalonePath ?? `Datasets/${runName}/${paramName}`}/Values`)
  const [timeSteps, nodeCount] = dataset.shape ?? []
  return readFrame(dataset, frame ?? timeSteps - 1, nodeCount)
}

function readFrame(dataset: import('./h5Runtime').H5Node, frame: number, length: number) {
  const shape = dataset.shape ?? []
  const ranges: ([] | [number, number])[] = [[frame, frame + 1], []]
  if (shape.length === 3) ranges.push([])
  if (dataset.slice) return dataset.slice(ranges) as Float32Array
  return (dataset.value as Float32Array).slice(frame * length, (frame + 1) * length)
}

export function finalActiveElements(file: H5File, parameter: DatasetParam, frame = parameter.shape[0] - 1) {
  const source = parameter.standalone
  if (source?.elementCount === undefined) return undefined
  return Uint8Array.from(readFrame(file.get(`${source.path}/Active`), frame, source.elementCount), (value) => Number(value !== 0))
}

export function finalVectorTimestep(
  file: H5File,
  runName: string,
  paramName: string,
  frame?: number,
) {
  const dataset = file.get(`Datasets/${runName}/${paramName}/Values`)
  const [timeSteps, nodeCount, componentCount] = dataset.shape ?? []
  if (
    !Number.isFinite(timeSteps) ||
    !Number.isFinite(nodeCount) ||
    componentCount < 2
  ) {
    throw new Error(`${paramName} is not a node-based vector dataset.`)
  }
  const values = readFrame(dataset, frame ?? timeSteps - 1, nodeCount * componentCount)
  const vx = new Float32Array(nodeCount)
  const vy = new Float32Array(nodeCount)
  for (let index = 0; index < nodeCount; index += 1) {
    vx[index] = values[index * componentCount]
    vy[index] = values[index * componentCount + 1]
  }
  return { vx, vy }
}
