import { useState, type ComponentProps } from 'react'

type Props = Omit<ComponentProps<'input'>, 'type' | 'step' | 'value' | 'onChange'> & {
  positive?: boolean
} & (
  | { value: number; allowBlank?: false; onValueChange(value: number): void }
  | { value: number | null; allowBlank: true; onValueChange(value: number | null): void }
)

export function ChartNumberInput(props: Props) {
  const { value, positive, allowBlank, onValueChange, onBlur, ...input } = props
  const [draft, setDraft] = useState<string | null>(null)
  return <input
    {...input}
    type="number"
    step="any"
    value={draft ?? value ?? ''}
    onChange={({ currentTarget }) => {
      const { value, valueAsNumber, validity } = currentTarget
      if (validity.badInput) return
      setDraft(value)
      if (value === '' && allowBlank) onValueChange(null)
      if (validity.valid && Number.isFinite(valueAsNumber) && (!positive || valueAsNumber > 0)) {
        onValueChange(valueAsNumber)
      }
    }}
    onBlur={(event) => { setDraft(null); onBlur?.(event) }}
  />
}
