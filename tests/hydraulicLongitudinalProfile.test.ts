import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import { describe, it } from 'node:test'
import { buildHydraulicLongitudinalScene, buildHydraulicLongitudinalSceneFromLines } from '../src/core/hydraulic-profiles/buildHydraulicLongitudinalScene'
import { reviewLongitudinalComparison } from '../src/core/hydraulic-profiles/longitudinalProfileComparison'
import { parseSmsProfileValues } from '../src/core/hydraulic-profiles/smsClipboard'
import {
  hydraulicCrossSectionCulvertPoints,
  hydraulicLongitudinalCulvertPoints,
} from '../src/core/hydraulic-profiles/culvertGeometry'
import type {
  HydraulicCrossSectionCulvert,
  HydraulicProfileLine,
  SmsProfileSeries,
} from '../src/core/types'
import { renderHydraulicLongitudinalDocument } from '../src/features/hydraulic-profiles/hydraulicLongitudinalRenderer'
import { drawHydraulicProfileFills } from '../src/features/hydraulic-profiles/hydraulicProfileRenderer'
import { createDefaultHydraulicProfileSettings } from '../src/features/hydraulic-profiles/hydraulicProfileSettings'
import { applyHydraulicProfileChartAxes, hydraulicProfileChartAxes } from '../src/features/hydraulic-profiles/hydraulicProfileChartStyle'

const series: SmsProfileSeries[] = [
  {
    id: 'profile-series-1',
    sourceIndex: 0,
    distances: [0, 50, 100],
    elevations: [50, 48, 46],
  },
  {
    id: 'profile-series-2',
    sourceIndex: 1,
    distances: [0, 50, 100],
    elevations: [52, null, 48],
  },
]

describe('hydraulic longitudinal profiles', () => {
  it('fills beneath the chosen ground curve and preserves gaps in the chosen water curve', () => {
    const scene = buildHydraulicLongitudinalScene([
      { ...series[0], distances: [0, 35, 50, 65, 100], elevations: [24, 24, null, 24, 24] },
      { ...series[1], distances: [0, 40, 60, 100], elevations: [18, 55, 55, 18] },
      { id: 'water', sourceIndex: 2, distances: [0, 25, 50, 75, 100], elevations: [44, 44, null, 52, 52] },
    ], {
      conditionLabel: 'Existing',
      configuration: { datasetsPerSection: 3, stationReferenceSlot: null, definitions: [
        { slot: 0, name: 'Preset ground', kind: 'ground' },
        { slot: 1, name: 'Actual ground', kind: 'wse' },
        { slot: 2, name: 'Actual WSE', kind: 'other' },
      ] },
      summaryRows: [], culverts: [],
    })!
    const canvas = createCanvas(100, 100)
    const context = canvas.getContext('2d')
    const pixel = (x: number, elevation: number) => [...context.getImageData(x, 100 - elevation, 1, 1).data]
    const settings = {
      ...createDefaultHydraulicProfileSettings(),
      earthFillGroundSlot: 1, inundationGroundSlot: 1, inundationSurfaceSlot: 2, waterFillOpacity: 100,
    }
    drawHydraulicProfileFills(context as unknown as CanvasRenderingContext2D, { left: 0, top: 0, width: 100, height: 100 },
      settings, scene.lines, scene.grounds[0], (station) => station, (elevation) => 100 - elevation)
    assert.deepEqual(pixel(50, 40), [238, 230, 218, 255])
    assert.deepEqual(pixel(50, 65), [0, 0, 0, 0])
    assert.deepEqual(pixel(6, 35), [54, 145, 209, 255])
  })

  it('keeps the main curves and adds named comparison curves without resampling or changing station origin', () => {
    const existing = parseSmsProfileValues([
      'Distance\tValue: Ground\tDistance\tValue: EX 100YR\tDistance\tValue: EX 2080 100-year',
      '0\t60\t0\t63.05\t0\t62',
      '25\t61\t32\t-9999\t25\t63',
      '\t\t48\t\t\t',
      '80\t62\t80\t66\t80\t64',
    ].join('\n')).value
    const proposed = parseSmsProfileValues([
      'Distance\tValue: PR 100-year WSE\tDistance\tValue: Ground\tDistance\tValue: PR 500-year WSE',
      '0\t62\t0\t59\t0\t64',
      '34.125\t63.735\t31\t60\t34\t65',
      '85\t65\t85\t62\t85\t67',
    ].join('\n')).value
    const review = reviewLongitudinalComparison(proposed, existing, {
      profileText: '',
      primaryCondition: 'proposed',
    })
    assert.equal(review.issue, null)
    assert.equal(review.warning, null)
    const scene = buildHydraulicLongitudinalSceneFromLines(review.lines, {
      conditionLabel: 'Existing vs Proposed',
      initialStation: 1000.25,
      summaryRows: [],
      culverts: [],
    })
    assert.equal(scene.stationStart, 1000.25)
    assert.deepEqual(scene.lines.map(({ name, datasetSlot, distances, elevations }) => ({
      name, datasetSlot, distances, elevations,
    })), [
      { name: 'Proposed Ground', datasetSlot: 1, distances: [0, 31, 85], elevations: [59, 60, 62] },
      { name: 'Proposed 100-year WSE', datasetSlot: 0, distances: [0, 34.125, 85], elevations: [62, 63.735, 65] },
      { name: 'PR 500-year WSE', datasetSlot: 2, distances: [0, 34, 85], elevations: [64, 65, 67] },
      { name: 'Existing Ground', datasetSlot: -1, distances: [0, 25, 80], elevations: [60, 61, 62] },
      { name: 'Existing 100-year WSE', datasetSlot: -2, distances: [0, 32, 48, 80], elevations: [63.05, null, null, 66] },
      { name: 'EX 2080 100-year', datasetSlot: -5, distances: [0, 25, 80], elevations: [62, 63, 64] },
    ])
  })

  it('adds a ground-only TXT to all main curves without requiring a 100-year curve', () => {
    const ground = { ...series[0], sourceLabel: 'Existing Ground' }
    const review = reviewLongitudinalComparison(series, [ground], {
      profileText: '',
      primaryCondition: 'proposed',
      curveSet: 'ground',
    })
    assert.equal(review.issue, null)
    assert.deepEqual(review.lines.map(({ datasetSlot }) => datasetSlot), [0, 1, -1])
    assert.deepEqual(review.lines[2].elevations, ground.elevations)
  })

  it('requires verified roles for unnamed curves and flags disjoint ground ranges', () => {
    const opposite = series.map((item) => ({ ...item, distances: [200, 250, 300] }))
    const setup = { profileText: '', primaryCondition: 'existing' as const, curveSet: 'ground-and-100-year' as const }
    assert.match(reviewLongitudinalComparison(series, opposite, setup).issue ?? '', /Choose separate/)
    const selection = { ground: 0, wse: 1 }
    const reviewed = reviewLongitudinalComparison(series, opposite, {
      ...setup, primarySelection: selection, comparisonSelection: selection,
    })
    assert.equal(reviewed.issue, null)
    assert.match(reviewed.warning ?? '', /no overlapping distances/)
  })

  it('auto-fits the reach regardless of the cross-section elevation crop', () => {
    const scene = buildHydraulicLongitudinalScene([
      { ...series[0], distances: [0, 380, 760], elevations: [52, 93, 85] },
      { ...series[1], distances: [0, 380, 760], elevations: [53, 69, 87] },
    ], {
      conditionLabel: 'Proposed',
      configuration: { datasetsPerSection: 2, stationReferenceSlot: null, definitions: [
        { slot: 0, name: 'Ground', kind: 'ground' }, { slot: 1, name: 'WSE', kind: 'wse' },
      ] },
      summaryRows: [], culverts: [],
    })!
    const canvas = createCanvas(1, 1)
    const image = (settings: ReturnType<typeof createDefaultHydraulicProfileSettings>) => {
      renderHydraulicLongitudinalDocument(canvas as unknown as HTMLCanvasElement, { scene, settings })
      return canvas.toDataURL()
    }
    const auto = createDefaultHydraulicProfileSettings()
    const croppedSection = { ...auto, yMinimum: 71, yMaximum: 74 }
    const fullProfile = image(auto)
    assert.equal(image(croppedSection), fullProfile)
    const croppedProfile = applyHydraulicProfileChartAxes(croppedSection, {
      ...hydraulicProfileChartAxes(croppedSection, 'longitudinal'), yMinimum: 71, yMaximum: 74,
    }, 'longitudinal')
    assert.notEqual(image(croppedProfile), fullProfile)
    assert.equal(hydraulicProfileChartAxes(croppedProfile).yMinimum, 71)
  })

  it('uses engineer-defined line roles and keeps dry SMS gaps', () => {
    const scene = buildHydraulicLongitudinalScene(series, {
      conditionLabel: 'Proposed Conditions',
      configuration: {
        datasetsPerSection: 2,
        stationReferenceSlot: 0,
        definitions: [
          { slot: 1, name: '100-year WSE', kind: 'wse' },
          { slot: 0, name: 'Proposed Ground', kind: 'ground' },
        ],
      },
      summaryRows: [
        { reach: 'Creek', station: 1000, zMinimum: 50 },
        { reach: 'Creek', station: 1050, zMinimum: 48 },
        { reach: 'Creek', station: 1100, zMinimum: 46 },
      ],
      culverts: [],
    })

    assert.ok(scene)
    assert.equal(scene.grounds[0].name, 'Proposed Ground')
    assert.equal(scene.surfaces[0].name, '100-year WSE')
    assert.deepEqual(scene.lines.map(({ sourceIndex }) => sourceIndex), [0, 1])
    assert.equal(scene.surfaces[0].elevations[1], null)
    assert.deepEqual(scene.markers.map(({ label }) => label), ['10+00', '10+50', '11+00'])
    assert.equal(scene.stationStart, 1000)
  })

  it('renders lines, markers, and a longitudinal culvert in both frames', () => {
    const scene = buildHydraulicLongitudinalScene(series, {
      conditionLabel: 'Proposed Conditions',
      configuration: {
        datasetsPerSection: 2,
        stationReferenceSlot: 0,
        definitions: [
          { slot: 0, name: 'Proposed Ground', kind: 'ground' },
          { slot: 1, name: '100-year WSE', kind: 'wse' },
        ],
      },
      summaryRows: [{ reach: 'Creek', station: 1050, zMinimum: 48 }],
      culverts: [{
        id: 'culvert-1',
        name: 'Road Culvert',
        leftStation: 42,
        rightStation: 58,
        invertLeft: 46,
        invertRight: 46.5,
        height: 5,
        color: '#111111',
        lineWidth: 2.5,
        dash: [8, 4],
      }],
    })!

    for (const orientation of ['landscape', 'portrait'] as const) {
      const canvas = createCanvas(1, 1)
      const settings = {
        ...createDefaultHydraulicProfileSettings(),
        orientation,
        xGridSpacing: 25,
        yGridSpacing: 2,
      }
      settings.longitudinalStationing.labelPositions = {
        'summary-station-0': { offsetX: 100, offsetY: 80 },
      }
      const render = (documentScene = scene) => renderHydraulicLongitudinalDocument(
        canvas as unknown as HTMLCanvasElement, { scene: documentScene, settings },
      )
      const labels = render()
      assert.equal(labels.length, 1)
      assert.ok(labels[0].x > labels[0].anchorX)
      const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
      let nonWhite = 0
      for (let index = 0; index < pixels.length; index += 64) {
        if (pixels[index] < 245 || pixels[index + 1] < 245 || pixels[index + 2] < 245) nonWhite += 1
      }
      assert.ok(nonWhite > 500)
      const visible = canvas.toBuffer('image/png')
      settings.longitudinalStationing.showCrossSectionMarkers = false
      assert.deepEqual(render(), [])
      const hidden = canvas.toBuffer('image/png')
      assert.ok(!hidden.equals(visible))
      settings.longitudinalStationing.showCrossSectionMarkers = true
      render({ ...scene, markers: [] })
      assert.ok(hidden.equals(canvas.toBuffer('image/png')), 'hiding markers removes their lines and labels only')
      assert.deepEqual(render(), labels)
    }
  })

  it('builds every supported cross-section culvert and a closed longitudinal box', () => {
    const ground: HydraulicProfileLine = {
      id: 'ground',
      sourceIndex: 0,
      datasetSlot: 0,
      name: 'Ground',
      kind: 'ground',
      distances: [0, 10, 20],
      elevations: [30, 25, 30],
    }
    const base: HydraulicCrossSectionCulvert = {
      sectionId: 'section-1',
      name: 'Culvert',
      kind: 'box',
      scour: 1,
      bed: 2,
      center: null,
      width: 8,
      height: 5,
      span: 8,
      legHeight: 2,
      rise: 4,
      diameter: 6,
      color: '#222222',
      lineWidth: 2,
      dash: [],
    }
    for (const kind of ['box', 'arch', 'circle', 'ellipse'] as const) {
      const points = hydraulicCrossSectionCulvertPoints({ ...base, kind }, ground)
      assert.ok(points.length >= 5)
      assert.deepEqual(points[0], points.at(-1))
    }
    const box = hydraulicLongitudinalCulvertPoints({
      id: 'long-1',
      name: 'Road Culvert',
      leftStation: 40,
      rightStation: 60,
      invertLeft: 45,
      invertRight: 46,
      height: 5,
      color: '#222222',
      lineWidth: 2,
      dash: [],
    })
    assert.deepEqual(box[0], box.at(-1))
  })
})
