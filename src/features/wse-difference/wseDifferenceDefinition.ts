export const WSE_DIFFERENCE_SETTINGS_SECTIONS = [
  {
    key: 'frame',
    label: 'View',
    title: 'Page and map view',
    description: 'Set orientation, rotation, zoom, aerial opacity, and pan.',
  },
  {
    key: 'cartography',
    label: 'Symbology',
    title: 'Map symbology',
    description: 'Control WSE difference classes, colors, contours, and boundaries.',
  },
  {
    key: 'calculation',
    label: 'Calculation',
    title: 'WSE difference calculation',
    description: 'Set wet and dry classification thresholds for the comparison.',
  },
  {
    key: 'elements',
    label: 'Elements',
    title: 'Figure elements',
    description: 'Edit the title, legend, north arrow, and scale bar.',
  },
  {
    key: 'assessmentLines',
    label: 'WSE Lines',
    title: 'WSE assessment lines',
    description: 'Create optional Existing WSE assessment lines.',
  },
  {
    key: 'stationing',
    label: 'Stationing',
    title: 'Centerline stationing',
    description: 'Create centerline ticks and station labels.',
  },
  {
    key: 'annotations',
    label: 'Callouts',
    title: 'Annotations and callouts',
    description: 'Add text, leaders, arrows, lines, and result labels.',
  },
  {
    key: 'layers',
    label: 'Layers',
    title: 'Map overlays',
    description: 'Add and style centerlines and other zipped shapefiles.',
  },
  {
    key: 'export',
    label: 'Export',
    title: 'Export figure',
    description: 'Add the figure to the collection or download a PNG.',
  },
] as const

export type WseDifferenceSettingsSectionKey =
  (typeof WSE_DIFFERENCE_SETTINGS_SECTIONS)[number]['key']
