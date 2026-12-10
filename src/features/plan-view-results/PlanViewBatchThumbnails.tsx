import { ChevronDown, ChevronUp } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { FigureSetItemRuntime } from '../../core/types'
import type { PlanViewFigureSetItem } from './planViewFigureSet'

type Props = {
  items: readonly PlanViewFigureSetItem[]
  runtime: Record<string, FigureSetItemRuntime>
  selectedId?: string
  onSelect(id: string): void
}

export function PlanViewBatchThumbnails({ items, runtime, selectedId, onSelect }: Props) {
  const [collapsed, setCollapsed] = useState(false)
  const selected = useRef<HTMLButtonElement>(null)
  const previews = items.filter(({ id }) => runtime[id]?.thumbnailUrl)
  useEffect(() => { selected.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' }) }, [selectedId, collapsed])
  if (previews.length < 2) return null

  return (
    <nav className={`plan-view-thumbnail-strip${collapsed ? ' is-collapsed' : ''}`} aria-label="Map thumbnails">
      {collapsed ? <span>{previews.length} map previews</span> : <div className="plan-view-thumbnail-list">
        {previews.map(({ id, title }) => (
          <button key={id} type="button" ref={id === selectedId ? selected : undefined}
            aria-current={id === selectedId ? 'true' : undefined}
            title={title} onClick={() => onSelect(id)}>
            <img src={runtime[id].thumbnailUrl} alt="" loading="lazy" />
            <span>{title}</span>
          </button>
        ))}
      </div>}
      <button className="icon-button" type="button" aria-label={collapsed ? 'Expand map thumbnails' : 'Collapse map thumbnails'}
        aria-expanded={!collapsed} onClick={() => setCollapsed(!collapsed)}>
        {collapsed ? <ChevronUp size={17} /> : <ChevronDown size={17} />}
      </button>
    </nav>
  )
}
