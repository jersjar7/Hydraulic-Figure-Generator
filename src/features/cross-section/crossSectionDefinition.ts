export const CROSS_SECTION_SETTINGS_SECTIONS = [
  {
    key: 'display',
    label: 'Display',
    title: 'Profiles and averages',
    description: 'Set the page layout, profile display, and comparison labels.',
  },
  {
    key: 'styles',
    label: 'Styles',
    title: 'Line styles',
    description: 'Control profile colors, line weights, and chart appearance.',
  },
  {
    key: 'section',
    label: 'Section',
    title: 'Cross-section source',
    description: 'Select, draw, edit, or clear the sampled cross-section line.',
  },
  {
    key: 'assessment',
    label: 'WSE Lines',
    title: 'WSE assessment lines',
    description: 'Generate section candidates and choose their centerline crossings.',
  },
  {
    key: 'layers',
    label: 'Layers',
    title: 'Map overlays',
    description: 'Add or style zipped shapefiles, such as the stationing centerline.',
  },
  {
    key: 'export',
    label: 'Export',
    title: 'Export figure',
    description: 'Add the figure to the collection or download a PNG.',
  },
] as const

export type CrossSectionSettingsSectionKey =
  (typeof CROSS_SECTION_SETTINGS_SECTIONS)[number]['key']
