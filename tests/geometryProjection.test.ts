import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { projectGeometry } from '../src/core/hydraulics/geometryProjection'
import { normalizeSmsWkt } from '../src/core/hydraulics/smsH5Reader'

describe('SMS geometry projection recovery', () => {
  it('treats SMS placeholder WKT values as missing', () => {
    assert.equal(normalizeSmsWkt('*'), null)
    assert.equal(normalizeSmsWkt('  ***  '), null)
    assert.equal(normalizeSmsWkt(''), null)
    assert.equal(normalizeSmsWkt('EPSG:2927'), 'EPSG:2927')
  })

  it('reports a recovery-oriented message for missing projection metadata', () => {
    assert.throws(
      () => projectGeometry({
        meshName: 'EX_Mesh',
        N: 1,
        xy: new Float64Array([0, 0]),
        z: new Float32Array([0]),
        tris: new Uint32Array(),
        wkt: null,
      }),
      /valid mesh geometry.*coordinate system is missing.*CRS override/i,
    )
  })

  it('keeps planar model distances in feet for both meter and foot coordinate systems', () => {
    const xy = new Float64Array([500000, 5200000, 500010, 5200000, 500000, 5200010])
    const geometry = {
      meshName: 'Cross-section mesh', N: 3, xy,
      z: new Float32Array([1, 2, 3]), tris: new Uint32Array([0, 1, 2]),
    }
    const crs = '+proj=utm +zone=10 +datum=WGS84'
    const meters = projectGeometry({ ...geometry, wkt: `${crs} +units=m` })
    const feet = projectGeometry({ ...geometry, wkt: `${crs} +units=ft` })
    assert.equal(meters.xy, xy)
    assert.ok(Math.abs(meters.modelXyFeet[2] - meters.modelXyFeet[0] - 32.8084) < 0.0001)
    assert.equal(feet.modelXyFeet[2] - feet.modelXyFeet[0], 10)
  })
})
