import type { Dispatch, SetStateAction } from 'react'
import type { DatasetRun, PlanViewResultSettings } from '../../core/types'
import { isPlanViewGeometryOutput } from '../../core/hydraulics/planViewGeometryResults'
import { resultTimestepKeys } from '../../core/hydraulics/resultTimesteps'
import { TimestepPicker } from '../../components/project-data/TimestepPicker'

export function PlanViewTimestepControl({ run, settings, setSettings }: {
  run?: DatasetRun
  settings: PlanViewResultSettings
  setSettings: Dispatch<SetStateAction<PlanViewResultSettings>>
}) {
  if (!run || isPlanViewGeometryOutput(settings.resultParameter)) return null
  return <TimestepPicker steps={resultTimestepKeys(run.params[settings.resultParameter])} value={settings.timestep}
    onChange={(timestep) => setSettings((current) => ({ ...current, timestep }))} />
}
