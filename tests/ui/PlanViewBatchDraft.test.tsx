import { act, renderHook } from '@testing-library/react'
import { expect, it } from 'vitest'
import type { HydraulicEngine } from '../../src/core/hydraulicEngine'
import type { ConditionData } from '../../src/core/types'
import { createDefaultPlanViewResultSettings } from '../../src/features/plan-view-results/planViewResultSettings'
import { usePlanViewFigureSet } from '../../src/features/plan-view-results/usePlanViewFigureSet'
import type { PlanViewResultSettings } from '../../src/core/types'
import { syntheticGeometry } from '../fixtures/syntheticHydraulics'

it('reopens the full automatic batch selection after editing one map before generation', () => {
  const scenario: ConditionData = { key: 'EX', label: 'Existing', kind: 'existing', projected: syntheticGeometry() }
  const engine = {
    condition: () => scenario,
    runOptions: () => [],
    scalarResultOptions: () => [],
  } as unknown as HydraulicEngine
  const options = {
    engine,
    scenarios: [scenario],
    baselineId: 'EX',
    overlays: [],
    missingInputs: [],
    baseSettings: createDefaultPlanViewResultSettings(),
    parameterStyles: {},
    appendNotices: () => undefined,
  }
  const { result, rerender } = renderHook(
    ({ baseSettings }: { baseSettings: PlanViewResultSettings }) => usePlanViewFigureSet({ ...options, baseSettings }),
    { initialProps: { baseSettings: options.baseSettings } },
  )
  const initialItems = result.current.draftItems
  expect(initialItems).toHaveLength(3)

  act(() => result.current.updateItemSettings(initialItems[0], current => ({
    ...current, zoom: 1.5, titleTemplate: 'Edited: {parameter}',
  })))
  const stored = JSON.parse(JSON.stringify(result.current.figureSet))
  expect(stored.items).toHaveLength(1)
  act(() => result.current.load(stored))
  rerender({ baseSettings: { ...options.baseSettings, zoom: 1.5 } })
  const reopened = result.current.draftItems
  expect(reopened.map(item => item.id)).toEqual(initialItems.map(item => item.id))
  expect(reopened.every(item => item.settings.zoom === 1.5)).toBe(true)
  expect(reopened[0].settings.titleTemplate).toBe('Edited: {parameter}')
  expect(reopened[1].settings.titleTemplate).toBe(options.baseSettings.titleTemplate)
})
