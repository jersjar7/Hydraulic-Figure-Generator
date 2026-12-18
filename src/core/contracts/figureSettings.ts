import type { MapElementPositions, MapElementStyles } from './figureElements'
import type { CenterlineStationingSettings } from './stationing'
import type { ColorRampKey } from '../colorRamps'
import type { StrokePattern } from './cartography'
import type { ChartTextStyle } from '../figureTextStyle'
import type { ComparisonTimesteps } from './hydraulic'

export type MapViewSettings = {
  orientation: 'landscape' | 'portrait'
  basemapOpacity: number
  rotation: number
  zoom: number
  panX: number
  panY: number
}

export type FigureSettings = MapViewSettings & {
  timesteps?: ComparisonTimesteps
  dryDepth: number
  assessmentLineInterval: number
  assessmentLineColor: string
  assessmentLineWidth: number
  showAssessmentLines: boolean
  showAssessmentLabels: boolean
  assessmentLabelColor: string
  assessmentLabelFontSize: number
  assessmentLabelFontFamily?: ChartTextStyle['family']
  assessmentLabelFontWeight?: ChartTextStyle['weight']
  assessmentLabelOffset: number
  assessmentLabelSide: 'left' | 'right' | 'alternate'
  differenceOutlineColor: string
  differenceOutlineWidth: number
  differenceOutlinePattern: StrokePattern
  showDifferenceOutlines: boolean
  showResultFill: boolean
  showWetDry: boolean
  showOverlays: boolean
  showTitle: boolean
  showLegend: boolean
  showNorth: boolean
  showScale: boolean
  showWetDryKey: boolean
  titleTemplate: string
  legendBound: number | null
  legendInterval: number | null
  differenceRamp: ColorRampKey
  legendFontSize: number
  newlyWetColor: string
  newlyDryColor: string
  centerlineStationing: CenterlineStationingSettings
  elementPositions: MapElementPositions
  elementStyles: MapElementStyles
}
