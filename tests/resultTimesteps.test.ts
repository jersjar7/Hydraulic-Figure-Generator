import assert from 'node:assert/strict'
import { it } from 'node:test'
import type { DatasetParam, DatasetRun } from '../src/core/types'
import {
  comparisonTimestepKeys, parseComparisonTimesteps, readResultTimeMetadata,
  resultFrameIndex, validateComparisonTimestep,
} from '../src/core/hydraulics/resultTimesteps'

function parameter(values: number[], timeUnit?: string): DatasetParam {
  const file = {
    get: (path: string) => path.endsWith('/Times')
      ? { value: values, attrs: { Units: { value: timeUnit } } }
      : { keys: () => ['Times'] },
    close() {},
  }
  return { shape: [values.length, 4], vector: false, ...readResultTimeMetadata(file, '/result', values.length) }
}

function run(elevation: DatasetParam, depth: DatasetParam): DatasetRun {
  return { name: 'Existing 100 year', params: { Water_Elev_ft: elevation, Water_Depth_ft: depth } }
}

it('matches the same SMS time across different units and frame indices', () => {
  const elevation = parameter([0, 0.25, 0.5], 'hrs')
  const depth = parameter([15, 30], 'Minutes')
  const input = run(elevation, depth)
  assert.deepEqual(comparisonTimestepKeys(input), ['s:900', 's:1800'])
  assert.equal(resultFrameIndex(elevation, 's:900'), 1)
  assert.equal(resultFrameIndex(depth, 's:900'), 0)
  assert.throws(() => validateComparisonTimestep(input, 's:0'), /unavailable/)
})

it('offers stored steps when both datasets have the same unscaled timeline', () => {
  const elevation = parameter([0, 15, 30])
  const depth = parameter([0, 15, 30])
  assert.deepEqual(comparisonTimestepKeys(run(elevation, depth)), ['i:0', 'i:1', 'i:2'])
  assert.equal(resultFrameIndex(depth, 'i:1'), 1)
  assert.deepEqual(parseComparisonTimesteps({ baseline: 'i:1', comparison: 'final' }),
    { baseline: 'i:1', comparison: 'final' })
  for (const mismatch of [parameter([0, 15, 35]), parameter([0, 15, 30], 'unknown')]) {
    assert.deepEqual(comparisonTimestepKeys(run(elevation, mismatch)), [])
    assert.throws(() => validateComparisonTimestep(run(elevation, mismatch), 'i:1'), /unavailable/)
  }
})
