import { DEFAULT_ELEMENT_STYLES, mapElementTextStyle, northLabelTextStyle } from '../../core/figureElements'
import type { MapElementKey } from '../../core/types'
import { FigureTextFields } from '../settings/FigureTextFields'
import type { ElementEditorProps } from './editorTypes'

export function ElementTextControls({
  element,
  settings,
  onStyleChange,
}: ElementEditorProps & { element: MapElementKey }) {
  const defaults = DEFAULT_ELEMENT_STYLES[element]
  const style = settings.elementStyles[element]
  const text = element === 'north' ? northLabelTextStyle(settings.elementStyles.north) : mapElementTextStyle(settings.elementStyles[element])
  const prefix = element === 'title' ? 'Title' : element === 'north' ? 'North label' : element === 'scale' ? 'Scale' : 'Legend'
  const customized = (['fontSize', 'fontFamily', 'fontWeight', 'textColor'] as const)
    .some((key) => style[key] !== defaults[key])

  return <FigureTextFields
    prefix={prefix}
    style={text}
    onChange={({ size, family, weight, color }) => onStyleChange(element, {
      ...(size === undefined ? {} : { fontSize: size }),
      ...(family === undefined ? {} : { fontFamily: family }),
      ...(weight === undefined ? {} : { fontWeight: weight }),
      ...(color === undefined ? {} : { textColor: color }),
    })}
    onReset={customized ? () => {
      const { fontSize, fontFamily, fontWeight, textColor } = defaults
      onStyleChange(element, { fontSize, fontFamily, fontWeight, textColor })
    } : undefined}
  />
}
