export const CROSS_SECTION_SETTINGS_SECTIONS = [
  {
    key: 'view',
    label: 'View',
    title: 'Page and chart view',
    description: 'Set the page orientation and zoom the chart preview.',
  },
  {
    key: 'display',
    label: 'Display',
    title: 'Profiles and averages',
    description: 'Set the title, legend, axes, and profile display.',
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
    key: 'annotations',
    label: 'Callouts',
    title: 'Chart annotations',
    description: 'Place and edit text, leaders, arrows, and lines on the figure.',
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
