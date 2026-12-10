import assert from 'node:assert/strict'
import { it } from 'node:test'
import { createDefaultAnnotationSettings } from '../src/core/defaults'
import { overlayLabelFields } from '../src/core/map/overlayCallouts'
import { lonLatToMercator } from '../src/core/map/overlayLayer'
import type { MapOverlay } from '../src/core/types'
import { mapAnnotationAsFigureObject } from '../src/features/annotations/mapAnnotationFigureObject'
import { buildPlanViewOverlayCallouts } from '../src/features/plan-view-results/planViewOverlayCallouts'
import { createDefaultPlanViewResultSettings } from '../src/features/plan-view-results/planViewResultSettings'

it('creates one anchored callout per labeled line or point and skips existing feature callouts', () => {
  const overlay: MapOverlay = {
    id: 'cross-sections',
    name: 'Cross sections',
    visible: true,
    color: '#112233',
    width: 2,
    labelField: 'Station',
    geojson: {
      type: 'FeatureCollection',
      features: [
        { type: 'Feature', properties: { Station: '10+47' }, geometry: { type: 'LineString', coordinates: [[0, 0], [0.001, 0], [0.004, 0]] } },
        { type: 'Feature', properties: { Station: 0 }, geometry: { type: 'Point', coordinates: [0.003, 0.001] } },
        { type: 'Feature', properties: { Station: '  ' }, geometry: { type: 'LineString', coordinates: [[0, 0.003], [0.004, 0.003]] } },
        { type: 'Feature', properties: { Station: 'Project limits' }, geometry: { type: 'Polygon', coordinates: [] } },
      ],
    },
  }
  const defaults = createDefaultAnnotationSettings()
  const settings = createDefaultPlanViewResultSettings()
  const bounds = { x0: -20, y0: -20, x1: 500, y1: 500 }
  const created = buildPlanViewOverlayCallouts(overlay, [], defaults, bounds, settings)
  assert.deepEqual(overlayLabelFields(overlay), ['Station'])
  assert.deepEqual(created.map(({ text }) => text), ['10+47', '0', 'Feature 3'])
  const [x, y] = lonLatToMercator(0.002, 0)
  assert.ok(Math.abs(created[0].points[0].x - x) < 0.0001)
  assert.ok(Math.abs(created[0].points[0].y - y) < 0.0001)
  assert.deepEqual(mapAnnotationAsFigureObject(created[0]).anchor, { pointIndex: 0, fixed: true })
  const restored = buildPlanViewOverlayCallouts(overlay, [created[0], created[2]], defaults, bounds, settings)
  assert.deepEqual(restored.map(({ sourceOverlayFeature }) => sourceOverlayFeature?.featureIndex), [1])
})
