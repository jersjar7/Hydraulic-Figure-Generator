import { Axis3d, Box, Frame, ImageDown, LayoutTemplate, MessageSquareText, Palette } from 'lucide-react'
import { HYDRAULIC_PROFILE_SETTINGS_SECTIONS } from './hydraulicProfileDefinition'

const ICONS = {
  view: Frame, layout: LayoutTemplate, lines: Palette, axes: Axis3d, structures: Box,
  annotations: MessageSquareText, export: ImageDown,
}
export const HYDRAULIC_PROFILE_WORKSPACE_SETTINGS = HYDRAULIC_PROFILE_SETTINGS_SECTIONS.map((section) => ({
  ...section,
  icon: ICONS[section.key],
}))
