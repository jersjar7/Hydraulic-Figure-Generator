export const PLAN_VIEW_RESULT_SETTINGS_SECTIONS = [
  {
    key: 'result',
    label: 'Content',
    title: 'Map content',
    description: 'Choose the mapped result and shapefile overlays.',
  },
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
    description: 'Control color classes, ranges, contours, and mesh lines.',
  },
  {
    key: 'elements',
    label: 'Elements',
    title: 'Figure elements',
    description: 'Edit the title, legend, north arrow, and scale bar.',
  },
  {
    key: 'vectors',
    label: 'Vectors',
    title: 'Velocity vectors',
    description: 'Add and style velocity-direction arrows.',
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
    key: 'export',
    label: 'Export',
    title: 'Export figure',
    description: 'Add the figure to the collection or download a PNG.',
  },
] as const

export type PlanViewResultSettingsSectionKey =
  (typeof PLAN_VIEW_RESULT_SETTINGS_SECTIONS)[number]['key']
