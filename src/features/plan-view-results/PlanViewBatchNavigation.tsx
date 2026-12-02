import type { PlanViewFigureSetItem } from './planViewFigureSet'

type Props = {
  items: readonly PlanViewFigureSetItem[]
  selectedId?: string
  onSelect(id: string): void
  onEdit(): void
}

export function PlanViewBatchNavigation({ items, selectedId, onSelect, onEdit }: Props) {
  if (!items.length) return null
  return (
    <div className="plan-view-workflow plan-view-batch-navigation">
      <label>
        <span>Preview figure</span>
        <select value={selectedId ?? ''} onChange={event => onSelect(event.currentTarget.value)}>
          {items.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
        </select>
      </label>
      <button className="button secondary compact" type="button" onClick={onEdit}>Edit preview</button>
    </div>
  )
}
