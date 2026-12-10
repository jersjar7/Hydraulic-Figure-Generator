export const HYDRAULIC_PROFILE_SETTINGS_SECTIONS = [
  {
    key: 'view',
    label: 'View',
    title: 'Page and chart view',
    description: 'Set the page orientation and zoom the chart preview.',
  },
  {
    key: 'layout',
    label: 'Layout',
    title: 'Figure layout',
    description: 'Set the title, direction, fills, and legend.',
  },
  {
    key: 'lines',
    label: 'Lines',
    title: 'Profile line styles',
    description: 'Control dataset names, colors, line types, and weights.',
  },
  {
    key: 'axes',
    label: 'Axes',
    title: 'Axes and labels',
    description: 'Set axis labels, ranges, grid spacing, and chart frame styling.',
  },
  {
    key: 'structures',
    label: 'Structures',
    title: 'Culvert structures',
    description: 'Add and edit culverts on cross sections or longitudinal profiles.',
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
    title: 'Export figures',
    description: 'Download the current figure or choose stations for a Word report.',
  },
] as const

export type HydraulicProfileSettingsSectionKey =
  (typeof HYDRAULIC_PROFILE_SETTINGS_SECTIONS)[number]['key']
