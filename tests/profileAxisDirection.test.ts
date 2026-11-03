import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createCanvas } from '@napi-rs/canvas'
import { buildHydraulicProfileSection } from '../src/core/hydraulic-profiles/buildHydraulicProfileSection'
import { buildHydraulicLongitudinalScene } from '../src/core/hydraulic-profiles/buildHydraulicLongitudinalScene'
import { renderHydraulicProfileDocument } from '../src/features/hydraulic-profiles/hydraulicProfileRenderer'
import { renderHydraulicLongitudinalDocument } from '../src/features/hydraulic-profiles/hydraulicLongitudinalRenderer'
import { createDefaultHydraulicProfileSettings } from '../src/features/hydraulic-profiles/hydraulicProfileSettings'

type Point = { x: number; y: number }

function recordingCanvas() {
  const canvas = createCanvas(1, 1)
  const context = canvas.getContext('2d')
  const text: { value: string; x: number; y: number }[] = []
  const strokes: { color: string; points: Point[] }[] = []
  let path: Point[] = []
  const recording = new Proxy(context, {
    get(target, key) {
      const value = Reflect.get(target, key, target)
      if (key === 'beginPath') return () => { path = []; target.beginPath() }
      if (key === 'moveTo' || key === 'lineTo') return (x: number, y: number) => {
        path.push({ x, y })
        target[key](x, y)
      }
      if (key === 'stroke') return () => {
        strokes.push({ color: String(target.strokeStyle), points: [...path] })
        target.stroke()
      }
      if (key === 'fillText') return (label: string, x: number, y: number) => {
        text.push({ value: label, x, y })
        target.fillText(label, x, y)
      }
      return typeof value === 'function' ? value.bind(target) : value
    },
    set: (target, key, value) => Reflect.set(target, key, value, target),
  })
  const surface = {
    get width() { return canvas.width },
    set width(value: number) { canvas.width = value },
    get height() { return canvas.height },
    set height(value: number) { canvas.height = value },
    getContext: () => recording,
  } as unknown as HTMLCanvasElement
  return { surface, text, strokes }
}

const series = [
  { id: 'ground', sourceIndex: 0, distances: [0, 20, 75, 100], elevations: [40, 33, 50, 45] },
  { id: 'wse', sourceIndex: 1, distances: [0, 20, 75, 100], elevations: [42, 42, null, 47] },
]
const definitions = [
  { slot: 0, name: 'Ground', kind: 'ground' as const },
  { slot: 1, name: '100-year', kind: 'wse' as const },
]

function assertMirroredStrokes(
  normal: ReturnType<typeof recordingCanvas>,
  reversed: ReturnType<typeof recordingCanvas>,
  color: string,
  mirrorSum: number,
) {
  // The two-point legend swatches stay in the legend; only plotted geometry flips.
  const before = normal.strokes.filter((stroke) => stroke.color === color && stroke.points.length > 2)
  const after = reversed.strokes.filter((stroke) => stroke.color === color && stroke.points.length > 2)
  assert.deepEqual(
    normal.strokes.filter((stroke) => stroke.color === color && stroke.points.length === 2),
    reversed.strokes.filter((stroke) => stroke.color === color && stroke.points.length === 2),
  )
  assert.ok(before.some((stroke) => stroke.points.length > 1))
  assert.equal(before.length, after.length)
  before.forEach((stroke, index) => {
    assert.equal(stroke.points.length, after[index].points.length)
    stroke.points.forEach((point, vertex) => {
      const mirrored = after[index].points[vertex]
      assert.ok(Math.abs(point.x + mirrored.x - mirrorSum) < 1e-7)
      assert.equal(point.y, mirrored.y)
    })
  })
}

describe('profile display direction', () => {
  it('mirrors section data and distance ticks without changing the source or looking-direction label', () => {
    const section = buildHydraulicProfileSection({
      group: structuredClone(series), definitions, sourceIndex: 0, stationReferenceSlot: 0,
    })
    const scene = { conditionLabel: 'Proposed', section }
    const original = structuredClone(scene)
    const settings = createDefaultHydraulicProfileSettings()
    const normal = recordingCanvas()
    const reversed = recordingCanvas()
    renderHydraulicProfileDocument(normal.surface, { scene, settings })
    renderHydraulicProfileDocument(reversed.surface, {
      scene, settings: { ...settings, reverseCrossSectionAxis: true },
    })
    const low = normal.text.find(({ value }) => value === '0')!
    const high = normal.text.find(({ value }) => value === '100')!
    const reversedLow = reversed.text.find(({ value }) => value === '0')!
    const reversedHigh = reversed.text.find(({ value }) => value === '100')!
    assert.ok(low.x < high.x)
    assert.ok(reversedLow.x > reversedHigh.x)
    assertMirroredStrokes(normal, reversed, settings.lineStyles[0].color, low.x + high.x)
    assert.ok(reversed.text.some(({ value }) => value === 'Cross section is looking downstream'))
    assert.deepEqual(scene, original)
  })

  it('mirrors longitudinal curves, culverts, and station anchors together while retaining station identities', () => {
    const scene = buildHydraulicLongitudinalScene(structuredClone(series), {
      conditionLabel: 'Proposed',
      configuration: { datasetsPerSection: 2, stationReferenceSlot: 0, definitions },
      summaryRows: [
        { reach: 'Creek', station: 1020, zMinimum: 33 },
        { reach: 'Creek', station: 1080, zMinimum: 48 },
      ],
      initialStation: 1000,
      culverts: [{
        id: 'culvert', name: 'Culvert', leftStation: 30, rightStation: 45,
        invertLeft: 37, invertRight: 39, height: 5, color: '#123456', lineWidth: 2, dash: [],
      }],
    })!
    const original = structuredClone(scene)
    const settings = createDefaultHydraulicProfileSettings()
    const normal = recordingCanvas()
    const reversed = recordingCanvas()
    const before = renderHydraulicLongitudinalDocument(normal.surface, { scene, settings })
    const after = renderHydraulicLongitudinalDocument(reversed.surface, {
      scene, settings: { ...settings, reverseLongitudinalAxis: true },
    })
    const low = normal.text.find(({ value }) => value === '10+00')!
    const high = normal.text.find(({ value }) => value === '11+00')!
    assert.ok(low.x < high.x)
    assert.ok(reversed.text.find(({ value }) => value === '10+00')!.x
      > reversed.text.find(({ value }) => value === '11+00')!.x)
    const mirrorSum = low.x + high.x
    assertMirroredStrokes(normal, reversed, settings.lineStyles[0].color, mirrorSum)
    assertMirroredStrokes(normal, reversed, '#123456', mirrorSum)
    assert.equal(before.length, 2)
    before.forEach((label) => {
      const mirrored = after.find(({ id }) => id === label.id)!
      assert.ok(Math.abs(label.anchorX + mirrored.anchorX - mirrorSum) < 1e-7)
    })
    assert.deepEqual(scene, original)
  })
})
