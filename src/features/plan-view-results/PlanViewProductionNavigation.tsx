import { FigureProductionModeSwitcher, type FigureProductionMode } from '../figure-sets/FigureProductionModeSwitcher'

type Props = {
  value: FigureProductionMode
  onChange(mode: FigureProductionMode): void
  onResetInteractions(): void
  onStopEditing(): void
}

export function PlanViewProductionNavigation({ value, onChange, onResetInteractions, onStopEditing }: Props) {
  return <FigureProductionModeSwitcher value={value} onChange={(mode) => {
    onResetInteractions()
    onChange(mode)
    if (mode !== 'figure') onStopEditing()
  }} />
}
