export const HYDRAULIC_PROFILE_SETTINGS_SECTIONS = [
  {
    key: 'layout',
    label: 'Layout',
    title: 'Figure layout',
    description: 'Set the title, orientation, direction, fills, and legend.',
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
    key: 'export',
    label: 'Export',
    title: 'Export figures',
    description: 'Add current or all stations to the collection, or download a PNG.',
  },
] as const

export type HydraulicProfileSettingsSectionKey =
  (typeof HYDRAULIC_PROFILE_SETTINGS_SECTIONS)[number]['key']
