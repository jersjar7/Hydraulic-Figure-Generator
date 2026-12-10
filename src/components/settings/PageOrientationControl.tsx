import type { FigureSettings } from '../../core/types'

type Orientation = FigureSettings['orientation']

export function PageOrientationControl({ orientation, onChange }: {
  orientation: Orientation
  onChange(value: Orientation): void
}) {
  return (
    <div className="segmented" role="group" aria-label="Figure orientation">
      {(['landscape', 'portrait'] as const).map((value) => (
        <button key={value} type="button" className={orientation === value ? 'active' : ''}
          aria-pressed={orientation === value} onClick={() => onChange(value)}>
          {value === 'landscape' ? 'Landscape' : 'Portrait'}
        </button>
      ))}
    </div>
  )
}
