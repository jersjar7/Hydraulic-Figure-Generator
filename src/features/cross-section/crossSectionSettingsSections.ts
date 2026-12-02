import {
  ImageDown,
  Layers3,
  LineChart,
  Palette,
  Ruler,
  Spline,
} from 'lucide-react'
import { CROSS_SECTION_SETTINGS_SECTIONS } from './crossSectionDefinition'

const ICONS = {
  display: LineChart, styles: Palette, section: Ruler, assessment: Spline, layers: Layers3, export: ImageDown,
}
export const CROSS_SECTION_WORKSPACE_SETTINGS = CROSS_SECTION_SETTINGS_SECTIONS.map((section) => ({
  ...section,
  icon: ICONS[section.key],
}))
