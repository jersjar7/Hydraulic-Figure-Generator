import { useLayoutEffect, useRef } from 'react'
import { SectionHeading } from './elementControls'
import type { ElementEditorProps } from './editorTypes'
import { numberValue } from './numberValue'
import { ElementTextControls } from './ElementTextControls'

type Props = ElementEditorProps & {
  onTitleTemplateChange(value: string): void
  titleFields?: readonly string[]
}

const WSE_TITLE_FIELDS = ['type', 'baseline', 'baselineRun', 'comparison', 'comparisonRun', 'existing', 'proposed']

export function TitleElementEditor({
  settings,
  onStyleChange,
  onTitleTemplateChange,
  titleFields = WSE_TITLE_FIELDS,
}: Props) {
  const style = settings.elementStyles.title
  const inputRef = useRef<HTMLInputElement>(null)
  const hasFocusedTitle = useRef(false)
  const nextCaret = useRef<number | null>(null)
  useLayoutEffect(() => {
    if (nextCaret.current === null) return
    inputRef.current?.setSelectionRange(nextCaret.current, nextCaret.current)
    nextCaret.current = null
  }, [settings.titleTemplate])
  const insertField = (field: string) => {
    const input = inputRef.current
    if (!input) return
    const { value, selectionStart, selectionEnd } = input
    const start = hasFocusedTitle.current ? selectionStart ?? value.length : value.length
    const end = hasFocusedTitle.current ? selectionEnd ?? start : start
    const token = `{${field}}`
    const next = value.slice(0, start) + token + value.slice(end)
    const caret = start + token.length
    input.focus()
    if (next === value) input.setSelectionRange(caret, caret)
    else {
      nextCaret.current = caret
      onTitleTemplateChange(next)
    }
  }
  return (
    <>
      <SectionHeading>Content</SectionHeading>
      <label className="field">
        <span>Figure title</span>
        <input
          ref={inputRef}
          type="text"
          value={settings.titleTemplate}
          onFocus={() => { hasFocusedTitle.current = true }}
          onChange={(event) => onTitleTemplateChange(event.target.value)}
        />
      </label>
      <div className="template-tokens" role="group" aria-label="Available title fields">
        {titleFields.map((field) => <button type="button" key={field}
          aria-label={`Insert ${field} in figure title`}
          onPointerDown={(event) => { if (event.button === 0) event.preventDefault() }}
          onClick={() => insertField(field)}><code>{`{${field}}`}</code></button>)}
      </div>
      <SectionHeading>Typography</SectionHeading>
      <ElementTextControls element="title" settings={settings} onStyleChange={onStyleChange} />
      <label className="field">
        <span>Alignment</span>
        <select
          value={style.alignment}
          onChange={(event) =>
            onStyleChange('title', {
              alignment: event.target.value as 'left' | 'center' | 'right',
            })
          }
        >
          <option value="left">Left</option>
          <option value="center">Center</option>
          <option value="right">Right</option>
        </select>
      </label>
      <label className="field">
        <span>
          Maximum width <small>px</small>
        </span>
        <input
          type="number"
          min="240"
          max="1500"
          step="20"
          value={style.maxWidth}
          onChange={(event) =>
            onStyleChange('title', {
              maxWidth: numberValue(event.target.value, 1100),
            })
          }
        />
      </label>
    </>
  )
}
