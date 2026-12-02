import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { reconcileScenarioRoles } from '../src/features/project-session/useProjectSession'

describe('project session scenario roles', () => {
  it('preserves valid named scenario assignments', () => {
    assert.deepEqual(
      reconcileScenarioRoles(['NA', 'EX', 'PR'], {
        baselineId: 'NA',
        comparisonId: 'PR',
        assessmentId: 'EX',
      }),
      {
        baselineId: 'NA',
        comparisonId: 'PR',
        assessmentId: 'EX',
      },
    )
  })

  it('falls back to Existing and a distinct comparison scenario', () => {
    assert.deepEqual(
      reconcileScenarioRoles(['EX', 'NA'], {
        baselineId: 'missing',
        comparisonId: 'missing',
        assessmentId: 'missing',
      }),
      {
        baselineId: 'EX',
        comparisonId: 'NA',
        assessmentId: 'EX',
      },
    )
  })

  it('supports one arbitrary scenario without inventing another role', () => {
    assert.deepEqual(
      reconcileScenarioRoles(['ALT'], {
        baselineId: 'EX',
        comparisonId: 'PR',
        assessmentId: 'EX',
      }),
      {
        baselineId: 'ALT',
        comparisonId: 'ALT',
        assessmentId: 'ALT',
      },
    )
  })

  it('uses Existing as the initial baseline when Proposed arrived first', () => {
    const provisional = reconcileScenarioRoles(['PR'], {
      baselineId: 'EX', comparisonId: 'PR', assessmentId: 'EX',
    })
    const pair = reconcileScenarioRoles(['PR', 'EX'], provisional)
    assert.equal(pair.baselineId, 'EX')
    assert.equal(pair.comparisonId, 'PR')
  })

  it('keeps the saved baseline and comparison when the comparison is reattached first', () => {
    const saved = { baselineId: 'BETA', comparisonId: 'ALPHA', assessmentId: 'BETA' }
    const expected = ['ALPHA', 'BETA']
    const partial = reconcileScenarioRoles(['ALPHA'], saved, expected)
    assert.deepEqual(partial, saved)
    assert.deepEqual(reconcileScenarioRoles(['ALPHA', 'BETA'], partial, expected), saved)
  })
})
