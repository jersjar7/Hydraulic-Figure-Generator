import {
  CHART_TEXT_FAMILIES,
  CHART_TEXT_MAX_SIZE,
  CHART_TEXT_MIN_SIZE,
  type ChartTextStyle,
} from '../../core/figureTextStyle'
import { ChartNumberInput } from './ChartNumberInput'
import { CompactFieldGrid } from './CompactFieldGrid'

type Props = {
  style: ChartTextStyle
  prefix?: string
  minimumSize?: number
  onChange(style: Partial<ChartTextStyle>): void
  onReset?(): void
}

export function FigureTextFields({ style, prefix, minimumSize = CHART_TEXT_MIN_SIZE, onChange, onReset }: Props) {
  return <div className="chart-tool-stack">
    <CompactFieldGrid>
      <label className="field">
        <span>{prefix ? `${prefix} text size (px)` : 'Text size (px)'}</span>
        <ChartNumberInput min={minimumSize} max={CHART_TEXT_MAX_SIZE} value={style.size} onValueChange={(size) => onChange({ size })} />
      </label>
      <label className="field">
        <span>{prefix ? `${prefix} text color` : 'Text color'}</span>
        <input type="color" value={style.color} onChange={(event) => onChange({ color: event.currentTarget.value })} />
      </label>
      <label className="field">
        <span>{prefix ? `${prefix} font` : 'Font'}</span>
        <select value={style.family} onChange={(event) => onChange({ family: event.currentTarget.value as ChartTextStyle['family'] })}>
          {CHART_TEXT_FAMILIES.map((family) => <option key={family}>{family}</option>)}
        </select>
      </label>
      <label className="field">
        <span>{prefix ? `${prefix} weight` : 'Weight'}</span>
        <select value={style.weight} onChange={(event) => onChange({ weight: Number(event.currentTarget.value) as ChartTextStyle['weight'] })}>
          <option value={400}>Regular</option>
          <option value={600}>Semibold</option>
          <option value={700}>Bold</option>
        </select>
      </label>
    </CompactFieldGrid>
    {onReset && <button className="button secondary compact" type="button" onClick={onReset}>
      {prefix ? `Reset ${prefix.toLowerCase()} text` : 'Reset text style'}
    </button>}
  </div>
}
