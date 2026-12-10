import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import { describe, it } from 'node:test'
import type { HydraulicProfileScene } from '../src/core/types'
import type { ChartElementBounds } from '../src/features/chart-tools/chartCanvas'
import {
  HYDRAULIC_PROFILE_FRAMES,
  renderHydraulicProfileDocument,
} from '../src/features/hydraulic-profiles/hydraulicProfileRenderer'
import { createDefaultHydraulicProfileSettings } from '../src/features/hydraulic-profiles/hydraulicProfileSettings'

const source = (sourceIndex: number, elevations: number[]) => ({
  id: `series-${sourceIndex}`,
  sourceIndex,
  distances: [0, 10, 20, 30, 40],
  elevations,
})

const ground = source(0, [58, 55, 52, 55, 58])
const low = source(1, [56, 56, 56, 56, 56])
const high = source(2, [57, 57, 57, 57, 57])
const scene: HydraulicProfileScene = {
  conditionLabel: 'Proposed',
  section: {
    id: 'profile-section-1',
    sourceIndex: 0,
    station: 1047,
    stationLabel: '10+47',
    summaryZMinimum: 52,
    thalweg: 52,
    sourceSeries: [ground, low, high],
    lines: [
      { ...ground, datasetSlot: 0, name: 'Proposed Ground', kind: 'ground' },
      { ...low, datasetSlot: 1, name: '2-year', kind: 'wse' },
      { ...high, datasetSlot: 2, name: '100-year', kind: 'wse' },
    ],
    grounds: [{ ...ground, datasetSlot: 0, name: 'Proposed Ground', kind: 'ground' }],
    surfaces: [
      { ...low, datasetSlot: 1, name: '2-year', kind: 'wse' },
      { ...high, datasetSlot: 2, name: '100-year', kind: 'wse' },
    ],
    otherLines: [],
    primaryGround: { ...ground, datasetSlot: 0, name: 'Proposed Ground', kind: 'ground' },
    stationReferenceLine: { ...ground, datasetSlot: 0, name: 'Proposed Ground', kind: 'ground' },
  },
}

describe('hydraulic profile renderer', () => {
  it('resizes a portrait legend to fit larger labels without moving the title', () => {
    const canvas = createCanvas(1050, 1350) as unknown as HTMLCanvasElement
    const settings = { ...createDefaultHydraulicProfileSettings(), orientation: 'portrait' as const }
    const render = (textStyles?: typeof settings.textStyles) => {
      let elements: ChartElementBounds | undefined
      renderHydraulicProfileDocument(canvas, { scene, settings: { ...settings, textStyles } }, (bounds) => { elements = bounds })
      assert.ok(elements?.legend)
      return { title: elements.title, legend: elements.legend }
    }
    const defaults = render()
    const large = render({ legend: { size: 60, weight: 700, family: 'Georgia' } })
    assert.deepEqual(large.title, defaults.title)
    assert.ok(large.legend.width > defaults.legend.width)
    assert.ok(large.legend.height > defaults.legend.height)
    assert.ok(large.legend.left > 0 && large.legend.left + large.legend.width < canvas.width)
    assert.ok(large.legend.top > 0 && large.legend.top + large.legend.height < canvas.height)
  })

  it('keeps the grid visible over opaque ground and water fills', () => {
    const canvas = createCanvas(1500, 900)
    const settings = {
      ...createDefaultHydraulicProfileSettings(),
      xMinimum: 0, xMaximum: 40, yMinimum: 50, yMaximum: 60,
      xGridSpacing: 10, yGridSpacing: 1,
      groundFillOpacity: 100, waterFillOpacity: 100,
    }
    const pixel = (x: number, y: number) => [...canvas.getContext('2d').getImageData(x, y, 1, 1).data]
    renderHydraulicProfileDocument(canvas as unknown as HTMLCanvasElement, { scene, settings })
    const groundOnGrid = pixel(445, 703)
    const waterOnGrid = pixel(770, 472)
    renderHydraulicProfileDocument(canvas as unknown as HTMLCanvasElement, {
      scene, settings: { ...settings, showGrid: false },
    })
    assert.deepEqual(pixel(445, 703), [238, 230, 218, 255])
    assert.deepEqual(pixel(770, 472), [54, 145, 209, 255])
    assert.notDeepEqual(groundOnGrid, pixel(445, 703))
    assert.notDeepEqual(waterOnGrid, pixel(770, 472))
  })

  it('renders a report-ready multi-event section in both frames', () => {
    for (const orientation of ['landscape', 'portrait'] as const) {
      const settings = { ...createDefaultHydraulicProfileSettings(), orientation }
      const frame = HYDRAULIC_PROFILE_FRAMES[orientation]
      const canvas = createCanvas(frame.width, frame.height)
      renderHydraulicProfileDocument(canvas as unknown as HTMLCanvasElement, {
        scene,
        settings,
      })
      assert.equal(canvas.width, frame.width)
      assert.equal(canvas.height, frame.height)
      const pixels = canvas.getContext('2d').getImageData(0, 0, frame.width, frame.height).data
      let colored = 0
      let dark = 0
      for (let index = 0; index < pixels.length; index += 64) {
        const red = pixels[index]
        const green = pixels[index + 1]
        const blue = pixels[index + 2]
        if (Math.max(red, green, blue) - Math.min(red, green, blue) > 25) colored += 1
        if (red + green + blue < 360) dark += 1
      }
      assert.ok(colored > 150)
      assert.ok(dark > 100)
    }
  })
})
