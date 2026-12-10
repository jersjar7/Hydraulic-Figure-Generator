import { useEffect, useState } from 'react'
import type { HydraulicEngine } from '../../core/hydraulicEngine'
import type { ConditionData } from '../../core/types'
import { createDefaultPlanViewResultSettings } from './planViewResultSettings'

export function usePlanViewSiteSettings(engine: HydraulicEngine, scenarios: readonly ConditionData[]) {
  const [settings, setSettings] = useState(createDefaultPlanViewResultSettings)
  const hasGeometry = scenarios.some(({ projected }) => projected)
  useEffect(() => {
    if (settings.siteBounds || !hasGeometry) return
    const siteBounds = engine.commonBounds()
    setSettings((current) => current.siteBounds ? current : { ...current, siteBounds })
  }, [engine, hasGeometry, settings.siteBounds])
  return [settings, setSettings] as const
}
