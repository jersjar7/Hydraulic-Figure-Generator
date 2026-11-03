import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createDefaultFigureSettings } from '../src/core/defaults'
import { FRAMES, mapPointToCanvas } from '../src/core/mapRenderer'
import type { MapAnnotation } from '../src/core/types'
import { alignAnnotationCommand, type AnnotationAlignment } from '../src/features/annotations/annotationAlignment'

const bounds = { x0: 0, y0: 0, x1: 100, y1: 100 }
const source: MapAnnotation = {
  id: 'sample', kind: 'result', points: [{ x: 30, y: 40 }, { x: 60, y: 60 }],
  text: 'WSE 123.45 ft', resultField: 'summary', color: '#123456', fillColor: '#ffffff',
  lineWidth: 2, fontSize: 18, rotation: 0, dashed: false, background: true,
}

describe('annotation page alignment', () => {
  for (const orientation of ['landscape', 'portrait'] as const) {
    for (const alignment of ['left', 'center', 'right', 'top', 'middle', 'bottom'] as AnnotationAlignment[]) {
      it(`aligns a ${orientation} label ${alignment} without changing its sampled point or values`, () => {
        const settings = { ...createDefaultFigureSettings(), orientation, rotation: 27, zoom: 1.4 }
        const before = structuredClone(source)
        const command = alignAnnotationCommand(source, alignment, bounds, settings)!
        const [aligned] = command.apply([source])
        const screen = mapPointToCanvas(aligned.points[1], bounds, settings)
        const frame = FRAMES[orientation]
        const horizontal = ['left', 'center', 'right'].includes(alignment)
        const expected = { left: 48, center: frame.width / 2, right: frame.width - 48, top: 96, middle: frame.height / 2, bottom: frame.height - 48 }[alignment]
        assert.ok(Math.abs((horizontal ? screen.x : screen.y) - expected) < 1e-6)
        assert.deepEqual(aligned.points[0], before.points[0])
        assert.equal(aligned.text, before.text)
        assert.equal(aligned.resultField, before.resultField)
        assert.deepEqual(source, before)
        assert.equal(command.mergeKey, undefined)
      })
    }
  }
  it('does not move locked labels, arrows, or missing label points', () => {
    const settings = createDefaultFigureSettings()
    for (const annotation of [{ ...source, locked: true }, { ...source, kind: 'arrow' as const }, { ...source, points: [] }]) {
      assert.equal(alignAnnotationCommand(annotation, 'center', bounds, settings), null)
    }
  })
})
