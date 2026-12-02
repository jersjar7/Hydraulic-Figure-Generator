import { FigureProductionModeSwitcher, type FigureProductionMode } from '../figure-sets/FigureProductionModeSwitcher'

type Props = {
  value: FigureProductionMode
  onChange(mode: FigureProductionMode): void
}

export function PlanViewProductionNavigation({ value, onChange }: Props) {
  return <FigureProductionModeSwitcher value={value} onChange={onChange} />
}
