import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  createPlanViewWorkspaceUiState,
  planViewWorkspaceUiReducer,
} from '../src/features/plan-view-results/planViewWorkspaceUi'

describe('Plan-View workspace UI state', () => {
  it('guides inputs, markup, and export through the existing panels without resetting selections', () => {
    const initial = { ...createPlanViewWorkspaceUiState(), activeElement: 'north' as const }
    assert.equal(initial.productionMode, 'figure')
    const review = planViewWorkspaceUiReducer(initial, { type: 'guide/navigate', step: 'review' })
    assert.equal(review.activeSection, 'frame')
    assert.equal(review.rightOpen, true)
    assert.equal(review.leftOpen, false)
    assert.equal(review.leftCollapsed, false)
    const exported = planViewWorkspaceUiReducer(review, { type: 'guide/navigate', step: 'export' })
    assert.equal(exported.activeSection, 'export')
    assert.equal(exported.guideStep, 'export')
    const inputs = planViewWorkspaceUiReducer(exported, { type: 'guide/navigate', step: 'inputs' })
    assert.equal(inputs.leftOpen, true)
    assert.equal(inputs.leftCollapsed, false)
    assert.equal(inputs.rightOpen, false)
    assert.equal(inputs.activeElement, 'north')
    assert.equal(inputs.productionMode, 'figure')
    assert.equal(inputs.modelsNavigationRevision, 1)
    const reopened = planViewWorkspaceUiReducer(inputs, { type: 'guide/navigate', step: 'inputs' })
    assert.equal(reopened.modelsNavigationRevision, 2)
  })

  it('keeps the guide aligned when an engineer uses the detailed settings tabs', () => {
    const initial = createPlanViewWorkspaceUiState()
    const exported = planViewWorkspaceUiReducer(initial, {
      type: 'field/set', field: 'activeSection', value: 'export',
    })
    assert.equal(exported.guideStep, 'export')
    const styling = planViewWorkspaceUiReducer(exported, {
      type: 'field/set', field: 'activeSection', value: 'elements',
    })
    assert.equal(styling.guideStep, 'figure')
    assert.equal(styling.elementSelected, true)
    const deselected = planViewWorkspaceUiReducer(styling, {
      type: 'field/set', field: 'elementSelected', value: false,
    })
    assert.equal(deselected.activeSection, 'elements')
    assert.equal(deselected.activeElement, styling.activeElement)
    assert.equal(deselected.elementSelected, false)
    const selected = planViewWorkspaceUiReducer(deselected, {
      type: 'field/set', field: 'activeElement', value: 'north',
    })
    assert.equal(selected.elementSelected, true)
  })

  it('updates one transient field without changing the others', () => {
    const initial = createPlanViewWorkspaceUiState()
    const next = planViewWorkspaceUiReducer(initial, {
      type: 'field/set',
      field: 'productionMode',
      value: 'set',
    })

    assert.equal(next.productionMode, 'set')
    assert.equal(next.activeSection, initial.activeSection)
    assert.equal(next.leftCollapsed, initial.leftCollapsed)
  })

  it('restores project-reset fields while preserving open panels and element selection', () => {
    const state = {
      ...createPlanViewWorkspaceUiState(),
      notices: [{ level: 'warning' as const, text: 'Review this' }],
      busy: true,
      leftOpen: true,
      leftCollapsed: true,
      rightOpen: true,
      productionMode: 'document' as const,
      activeSection: 'annotations' as const,
      activeElement: 'legend' as const,
    }

    const next = planViewWorkspaceUiReducer(state, { type: 'project/reset' })

    assert.deepEqual(next.notices, [])
    assert.equal(next.busy, false)
    assert.equal(next.leftCollapsed, false)
    assert.equal(next.productionMode, 'figure')
    assert.equal(next.activeSection, 'frame')
    assert.equal(next.leftOpen, true)
    assert.equal(next.rightOpen, true)
    assert.equal(next.activeElement, 'legend')
  })
})
