import { useState } from 'react'
import { FigureTextFields } from '../../components/settings/FigureTextFields'
import type { ChartTextStyle } from '../../core/figureTextStyle'

type Props<Key extends string> = {
  labels: Readonly<Record<Key, string>>
  targets: readonly Key[]
  styles: Readonly<Record<Key, ChartTextStyle>>
  overrides: Partial<Record<Key, Partial<ChartTextStyle>>> | undefined
  onChange(target: Key, value: Partial<ChartTextStyle> | null): void
}

export function ChartTextControls<Key extends string>({ labels, targets, styles, overrides, onChange }: Props<Key>) {
  const [target, setTarget] = useState(targets[0])
  const selected = targets.includes(target) ? target : targets[0]
  const reset = overrides?.[selected] ? () => onChange(selected, null) : undefined
  return <details className="chart-text-settings">
    <summary>Other figure text</summary>
    <div className="chart-tool-stack">
      <label className="field">
        <span>Text to style</span>
        <select value={selected} onChange={(event) => setTarget(event.currentTarget.value as Key)}>
          {targets.map((key) => <option key={key} value={key}>{labels[key]}</option>)}
        </select>
      </label>
      <FigureTextFields key={selected} style={styles[selected]} onChange={(style) => onChange(selected, style)} onReset={reset} />
    </div>
  </details>
}
