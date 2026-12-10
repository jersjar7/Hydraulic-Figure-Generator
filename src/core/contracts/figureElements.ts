import type { ChartTextStyle } from '../figureTextStyle'

export type Anchor =
  | 'tl'
  | 'tc'
  | 'tr'
  | 'ml'
  | 'mc'
  | 'mr'
  | 'bl'
  | 'bc'
  | 'br'

export type ElementPosition = {
  anchor: Anchor
  offX: number
  offY: number
  locked?: boolean
}

export type MapElementKey = 'title' | 'diffLegend' | 'north' | 'scale' | 'wetDry'

export type FigureElementPanelKey = MapElementKey

export type MapElementPositions = Record<MapElementKey, ElementPosition>

export type ElementBoxStyle = {
  background: boolean
  backgroundColor: string
  backgroundOpacity: number
  borderColor: string
  borderWidth: number
}

export type MapElementTextStyle = {
  fontSize: number
  fontFamily?: ChartTextStyle['family']
  fontWeight?: ChartTextStyle['weight']
  textColor: string
}

export type TitleElementStyle = ElementBoxStyle & MapElementTextStyle & {
  fontWeight: ChartTextStyle['weight']
  alignment: 'left' | 'center' | 'right'
  maxWidth: number
}

export type DifferenceLegendElementStyle = ElementBoxStyle & MapElementTextStyle & {
  title: string
  units: string
  orientation: 'vertical' | 'horizontal'
  decimalPlaces: number
  swatchSize: number
}

export type WetDryElementStyle = ElementBoxStyle & MapElementTextStyle & {
  title: string
  wetLabel: string
  dryLabel: string
  orientation: 'vertical' | 'horizontal'
  swatchSize: number
}

export type NorthElementStyle = ElementBoxStyle & Partial<MapElementTextStyle> & {
  style: 'classic' | 'simple' | 'compass'
  size: number
  color: string
  showLabel: boolean
  rotationMode: 'true-north' | 'page-up'
}

export type ScaleElementStyle = ElementBoxStyle & MapElementTextStyle & {
  lengthMode: 'auto' | 'manual'
  manualLength: number
  units: 'us-survey-ft' | 'ft' | 'mi' | 'm'
  divisions: number
  style: 'alternating' | 'ticks'
  decimalPlaces: number
  lineColor: string
  fillColor: string
}

export type MapElementStyles = {
  title: TitleElementStyle
  diffLegend: DifferenceLegendElementStyle
  wetDry: WetDryElementStyle
  north: NorthElementStyle
  scale: ScaleElementStyle
}

export type MapElementBounds = {
  key: MapElementKey
  x: number
  y: number
  width: number
  height: number
}
