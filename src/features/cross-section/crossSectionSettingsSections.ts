import {
  Frame,
  ImageDown,
  Layers3,
  LineChart,
  MessageSquareText,
  Palette,
  Ruler,
  Spline,
} from 'lucide-react'
import { CROSS_SECTION_SETTINGS_SECTIONS } from './crossSectionDefinition'

const ICONS = {
  view: Frame, display: LineChart, styles: Palette, section: Ruler, assessment: Spline,
  layers: Layers3, annotations: MessageSquareText, export: ImageDown,
}
const settings = CROSS_SECTION_SETTINGS_SECTIONS.map((section) => ({
  ...section,
  icon: ICONS[section.key],
}))
export const CROSS_SECTION_MAP_TOOLS = settings.filter(({ key }) => ['view', 'section', 'assessment', 'layers'].includes(key))
  .map((tool) => tool.key === 'view' ? { ...tool, title: 'Page and map view', description: 'Set orientation, rotation, zoom, aerial opacity, and pan.' } : tool)
export const CROSS_SECTION_FIGURE_TOOLS = settings.filter(({ key }) => key !== 'assessment' && key !== 'layers')
