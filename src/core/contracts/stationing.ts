import type { ChartTextStyle } from '../figureTextStyle'

export type MapCoordinate = {
  x: number
  y: number
}

export type WseAssessmentLine = {
  id: string
  source: string
  level: number
  points: MapCoordinate[]
  modelPoints: MapCoordinate[]
  lengthFeet: number
}

export type WseAssessmentLineCollection = {
  interval: number
  minimumLevel: number | null
  maximumLevel: number | null
  levelCount: number
  lines: WseAssessmentLine[]
}

export type CenterlineDirection = 'a-to-b' | 'b-to-a'

export type CenterlineStrokeRange = {
  startStation: number
  endStation: number
  width: number
}

export type CenterlineStrokeParts = {
  before: MapCoordinate[]
  within: MapCoordinate[]
  after: MapCoordinate[]
  width: number
}

export type CenterlineCandidate = {
  id: string
  overlayId: string
  overlayName: string
  featureIndex: number
  partIndex: number
  mapPoints: MapCoordinate[]
  modelPoints: MapCoordinate[]
  lengthFeet: number
}

export type StationTickSide = 'both' | 'left' | 'right'

export type StationLabelSide = 'left' | 'right' | 'alternate' | 'auto'

export type StationLabelOrientation = 'horizontal' | 'aligned'

export type StationLabelLeaderAttachment =
  | 'auto'
  | 'left'
  | 'right'
  | 'top'
  | 'bottom'

export type StationLabelOverride = {
  visible?: boolean
  /** Legacy map-coordinate placement retained for project migration. */
  labelPoint?: MapCoordinate
  /** Normalized position inside the exported figure frame. */
  framePoint?: MapCoordinate
  text?: string
  leaderVisible?: boolean
  leaderColor?: string
  leaderWidth?: number
  leaderDashed?: boolean
  leaderAttachment?: StationLabelLeaderAttachment
}

export type StationLabelOverrides = Record<string, StationLabelOverride>

export type CenterlineStationingSettings = {
  visible: boolean
  showMinorTicks: boolean
  showMajorTicks: boolean
  showLabels: boolean
  minorInterval: number
  majorInterval: number
  labelInterval: number
  rangeStart: number | null
  rangeEnd: number | null
  minorTickLength: number
  majorTickLength: number
  minorLineWidth: number
  majorLineWidth: number
  tickSide: StationTickSide
  tickColor: string
  labelColor: string
  labelFontSize: number
  labelFontFamily?: ChartTextStyle['family']
  labelFontWeight?: ChartTextStyle['weight']
  labelOffset: number
  labelSide: StationLabelSide
  labelOrientation: StationLabelOrientation
  labelHalo: boolean
  prefix: string
  decimalPlaces: 0 | 1 | 2
  showEndpoints: boolean
  showDirectionArrow: boolean
  overrides: StationLabelOverrides
}

export type CenterlineStationTick = {
  id: string
  legacyId?: string
  stationFeet: number
  centerlineOffsetFeet: number
  mapPoint: MapCoordinate
  mapTangent: MapCoordinate
  minor: boolean
  major: boolean
  label: boolean
}

export type CenterlineStationLayer = {
  centerline: CenterlineCandidate
  direction: CenterlineDirection
  ticks: CenterlineStationTick[]
  strokeParts?: CenterlineStrokeParts
  selectedLabelId?: string | null
  allowLegacyOverrides?: boolean
}

export type AssessmentLineOverride = {
  included?: boolean
  intersectionIndex?: number
  labelVisible?: boolean
  labelPoint?: MapCoordinate
}

export type AssessmentLineOverrides = Record<string, AssessmentLineOverride>

export type AssessmentIntersection = {
  index: number
  mapPoint: MapCoordinate
  modelPoint: MapCoordinate
  mapTangent: MapCoordinate
  centerlineOffsetFeet: number
  stationFeet: number
}

export type StationedAssessmentLineStatus =
  | 'included'
  | 'review'
  | 'excluded'

export type StationedAssessmentLine = {
  line: WseAssessmentLine
  intersections: AssessmentIntersection[]
  selectedIntersectionIndex: number | null
  selectedIntersection: AssessmentIntersection | null
  status: StationedAssessmentLineStatus
  reason: string
  warnings: string[]
}

export type StationedAssessmentLineCollection = {
  centerline: CenterlineCandidate
  direction: CenterlineDirection
  startStation: number
  items: StationedAssessmentLine[]
  includedCount: number
  reviewCount: number
  excludedCount: number
}

export type AssessmentWseCallout = {
  lineId: string
  text: string
  target: MapCoordinate
  tangent: MapCoordinate
  labelPoint?: MapCoordinate
}

export type AssessmentMapLayer = {
  lines: WseAssessmentLine[]
  centerlineStationing?: CenterlineStationLayer[]
  wseCallouts?: AssessmentWseCallout[]
  selectedCalloutId?: string | null
  selectedLine?: WseAssessmentLine | null
  endpoints?: {
    a: MapCoordinate
    b: MapCoordinate
  } | null
  intersections?: {
    point: MapCoordinate
    index: number
    selected: boolean
  }[]
}
