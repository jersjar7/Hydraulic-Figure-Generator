import type { ConditionData, DatasetParam, Geometry } from '../types'

export function conditionNodeCountsMatch(condition: ConditionData) {
  if (!condition.geometry || !condition.datasets) return false
  const expected = condition.geometry.N
  const nodeCounts = condition.datasets.runs.flatMap((run) =>
    Object.values(run.params)
      .filter((param) => !param.standalone)
      .map((param) => param.shape[1])
      .filter((count): count is number => Number.isInteger(count)),
  )
  return nodeCounts.length > 0 && nodeCounts.every((count) => count === expected)
}

export function standaloneResultFitsGeometry(geometry: Geometry | undefined, parameter: DatasetParam) {
  const source = parameter.standalone
  return !source || (parameter.shape[1] === geometry?.N && (
    source.elementCount === undefined || source.elementCount + 1 === geometry?.elementTriangleOffsets?.length
  ))
}

export function standaloneResultWarnings(condition: ConditionData) {
  const geometry = condition.geometry
  if (!geometry) return []
  return (condition.datasets?.runs ?? []).flatMap(({ params }) => Object.values(params).flatMap((parameter) =>
    standaloneResultFitsGeometry(geometry, parameter) ? []
      : [`${parameter.standalone?.path.split('/').at(-1)} does not match the node or element count of the ${condition.label} mesh.`],
  ))
}
