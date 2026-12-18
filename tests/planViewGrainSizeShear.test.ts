import assert from 'node:assert/strict'
import { it } from 'node:test'
import { File as H5File, FS, ready } from 'h5wasm'
import { HydraulicEngine } from '../src/core/hydraulicEngine'
import { attachGrainSizeShear, GRAIN_SIZE_SHEAR_PARAMETER } from '../src/core/hydraulics/smsGrainSizeShear'
import type { DatasetRun } from '../src/core/types'
import { expandPlanViewFigureSet } from '../src/features/plan-view-results/planViewFigureSet'
import { createDefaultPlanViewResultSettings } from '../src/features/plan-view-results/planViewResultSettings'

it('matches proposed aliases while preserving the full event qualifier and rejecting ambiguity', () => {
  const file = { get: (path: string) => path.endsWith('/Values') ? { shape: [1, 6] } : { keys: () => ['Values'] }, close() {} }
  const runs: DatasetRun[] = [
    'KIE_Proposed_100year',
    'KIE_Proposed_2080 100-year',
    'KIE_Proposed_2year',
    'KIE_Proposed_500year',
  ].map((name) => ({ name: `${name} (SRH-2D)`, params: {} }))
  const sources = ['500', '2', '2080 100', '100'].map((event) => `PR ${event}-yr GrainSize Shear (psf)`)
  assert.deepEqual(attachGrainSizeShear(file, sources, runs), [])
  assert.deepEqual(runs.map((run) => run.params[GRAIN_SIZE_SHEAR_PARAMETER].standalone?.path),
    ['100', '2080 100', '2', '500'].map((event) => `Datasets/PR ${event}-yr GrainSize Shear (psf)`))

  const overlapping: DatasetRun[] = ['PR 100-year', 'KIE Proposed 100-year']
    .map((name) => ({ name, params: {} }))
  const exact = 'PR 100-yr GrainSize Shear (psf)'
  const ambiguous = 'Proposed 100-yr GrainSize Shear (psf)'
  const warnings = attachGrainSizeShear(file, [exact, ambiguous], overlapping)
  assert.equal(warnings.length, 1)
  assert.ok(warnings[0].includes(ambiguous))
  assert.equal(overlapping[0].params[GRAIN_SIZE_SHEAR_PARAMETER].standalone?.path, `Datasets/${exact}`)
  assert.equal(overlapping[1].params[GRAIN_SIZE_SHEAR_PARAMETER], undefined)
})

it('matches standalone shear by full event name and maps the saved active elements', async () => {
  await ready
  const geometryPath = '/grain-size-geometry.h5'
  const datasetsPath = '/grain-size-datasets.h5'
  const geometry = new H5File(geometryPath, 'w')
  const mesh = geometry.create_group('2DMeshModule').create_group('Existing Mesh')
  mesh.create_group('Coordinates').create_attribute('WKT', 'EPSG:4326')
  mesh.create_group('Nodes').create_dataset({
    name: 'NodeLocs',
    data: [-121, 47, 0, -120.999, 47, 0, -120.999, 47.001, 0, -121, 47.001, 0, -120.998, 47, 0, -120.998, 47.001, 0],
    shape: [6, 3],
    dtype: '<f8',
  })
  mesh.create_group('Elements').create_dataset({
    name: 'Nodeids', data: [1, 2, 3, 4, 2, 5, 6, 0], shape: [2, 4], dtype: '<i4',
  })
  geometry.close()

  const datasets = new H5File(datasetsPath, 'w')
  const root = datasets.create_group('Datasets')
  for (const event of ['EX 2-year', 'EX 100YR', 'EX 2080 100-year']) {
    const run = root.create_group(`${event} (SRH-2D)`)
    run.create_group('B_Stress_lb_p_ft2').create_dataset({
      name: 'Values', data: [1, 1, 1, 1, 1, 1], shape: [1, 6], dtype: '<f4',
    })
  }
  for (const [event, values, mask] of [
    ['EX 2-yr', [4, 5, 6, 7, 98, 99], [1, 0]],
    ['EX 100-yr', [97, 2, 98, 99, 3, 4], [0, 1]],
    ['EX 500-yr', [9, 9, 9, 9, 9, 9], [1, 1]],
  ] as const) {
    const result = root.create_group(`${event} GrainSize shear (psf)`)
    const transient = event === 'EX 2-yr'
    result.create_dataset({
      name: 'Values', data: transient ? [0, 2, 0, 0, 3, 4, ...values] : [...values],
      shape: [transient ? 2 : 1, 6], dtype: '<f4',
    })
    result.create_dataset({
      name: 'Active', data: Uint8Array.from(transient ? [0, 1, ...mask] : mask), shape: [transient ? 2 : 1, 2],
    })
    if (transient) {
      result.create_attribute('TimeUnits', 'Seconds')
      result.create_dataset({ name: 'Times', data: [900, 1800], shape: [2], dtype: '<f8' })
    }
  }
  datasets.close()

  const engine = new HydraulicEngine()
  try {
    const notices = await engine.ingest([
      new File([FS.readFile(datasetsPath)], 'EX Datasets.h5'),
      new File([FS.readFile(geometryPath)], 'EX Mesh.h5'),
    ])
    assert.ok(notices.some(({ level, text }) => level === 'warning' && text.includes('EX 500-yr')))
    const runs = engine.runOptions('EX')
    const twoYear = runs.findIndex(({ run }) => run.name.startsWith('EX 2-year'))
    const current = runs.findIndex(({ run }) => run.name.startsWith('EX 100YR'))
    const future = runs.findIndex(({ run }) => run.name.startsWith('EX 2080'))
    assert.ok([twoYear, current, future].every((index) => index >= 0))
    const options = engine.scalarResultOptions('EX', current)
    assert.deepEqual(options.map(({ label }) => label), ['Shear Stress', 'Grain-size Shear Stress'])
    assert.equal(options[1].units, 'lb/ft²')
    assert.equal(engine.scalarResultOptions('EX', future).length, 1)
    const quad = engine.buildPlanViewResult('EX', twoYear, GRAIN_SIZE_SHEAR_PARAMETER)
    assert.deepEqual([...quad.values], [4, 5, 6, 7, 98, 99])
    assert.deepEqual([...quad.surfaceTriangles!], [0, 1, 2, 0, 2, 3])
    assert.equal(quad.validMax, 7)
    const earlier = engine.buildPlanViewResult('EX', twoYear, GRAIN_SIZE_SHEAR_PARAMETER, 's:900')
    assert.deepEqual([...earlier.values], [0, 2, 0, 0, 3, 4])
    assert.deepEqual([...earlier.surfaceTriangles!], [1, 4, 5])
    assert.equal(earlier.validMax, 4)
    assert.deepEqual([...engine.buildPlanViewResult('EX', twoYear, GRAIN_SIZE_SHEAR_PARAMETER).values], [...quad.values])
    const triangle = engine.buildPlanViewResult('EX', current, GRAIN_SIZE_SHEAR_PARAMETER)
    assert.deepEqual([...triangle.surfaceTriangles!], [1, 4, 5])
    assert.equal(triangle.validMin, 2)
    assert.equal(triangle.validMax, 4)
    const native = engine.buildPlanViewResult('EX', current, 'B_Stress_lb_p_ft2')
    assert.equal(native.surfaceTriangles, undefined)
    assert.deepEqual([...native.values], [1, 1, 1, 1, 1, 1])

    const items = expandPlanViewFigureSet(engine, {
      scenarioIds: ['EX'],
      runIndicesByScenario: { EX: [twoYear, current, future] },
      resultParametersByScenario: { EX: [GRAIN_SIZE_SHEAR_PARAMETER] },
    }, createDefaultPlanViewResultSettings())
    assert.deepEqual(items.map(({ title }) => title), [
      'Existing - EX 2-year - Grain-size Shear Stress',
      'Existing - EX 100YR - Grain-size Shear Stress',
    ])
    const timed = expandPlanViewFigureSet(engine, {
      scenarioIds: ['EX'],
      runIndicesByScenario: { EX: [twoYear, current] },
      resultParametersByScenario: { EX: [GRAIN_SIZE_SHEAR_PARAMETER] },
      timestepsByScenario: { EX: ['s:900'] },
    }, createDefaultPlanViewResultSettings())
    assert.equal(timed.length, 1)
    assert.equal(timed[0].settings.timestep, 's:900')
    assert.match(timed[0].title, /0:15:00$/)
  } finally {
    engine.reset()
    FS.unlink(geometryPath)
    FS.unlink(datasetsPath)
  }
})
