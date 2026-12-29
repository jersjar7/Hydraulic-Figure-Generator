import type { MapAnnotation, NewReportFigure, WorkspaceDraftSnapshot } from '../../core/types'
import { hydraulicProfileFigure } from './hydraulicProfileFigure'
import {
  renderHydraulicProfileDocument,
  type HydraulicProfileRenderDocument,
} from './hydraulicProfileRenderer'
import type { HydraulicLongitudinalScene } from '../../core/types'
import { renderHydraulicLongitudinalDocument } from './hydraulicLongitudinalRenderer'
import type { HydraulicProfileFigureSettings } from './hydraulicProfileSettings'
import { appendProfileTime } from './profileTimesteps'
import { hydraulicProfileSectionTitle } from './hydraulicProfileAnnotationKey'

export function createHydraulicProfileReportFigure(
  document: HydraulicProfileRenderDocument,
  workspaceDraft: WorkspaceDraftSnapshot,
): NewReportFigure {
  const canvas = window.document.createElement('canvas')
  renderHydraulicProfileDocument(canvas, document)
  const section = document.scene.section
  const station = hydraulicProfileSectionTitle(section)
  const condition = document.scene.conditionLabel.trim()
  return {
    workspaceId: hydraulicProfileFigure.id,
    workspaceLabel: hydraulicProfileFigure.label,
    title: appendProfileTime(`${document.settings.title} - ${station}`, document.settings.profileTimesteps, 'cross-sections'),
    caption: `${condition ? `${condition} hydraulic` : 'Hydraulic'} cross section${section.station == null ? ` (${station})` : ` at ${station}`}.`,
    imageDataUrl: canvas.toDataURL('image/png'),
    widthPx: canvas.width,
    heightPx: canvas.height,
    workspaceDraft,
  }
}

export function createHydraulicLongitudinalReportFigure(
  scene: HydraulicLongitudinalScene,
  settings: HydraulicProfileFigureSettings,
  workspaceDraft: WorkspaceDraftSnapshot,
  annotations?: MapAnnotation[],
): NewReportFigure {
  const canvas = window.document.createElement('canvas')
  renderHydraulicLongitudinalDocument(canvas, { scene, settings, annotations })
  const condition = scene.conditionLabel.trim()
  return {
    workspaceId: hydraulicProfileFigure.id,
    workspaceLabel: hydraulicProfileFigure.label,
    title: appendProfileTime(settings.title, settings.profileTimesteps, 'longitudinal'),
    caption: condition ? `${condition} longitudinal hydraulic profile.` : 'Longitudinal hydraulic profile.',
    imageDataUrl: canvas.toDataURL('image/png'),
    widthPx: canvas.width,
    heightPx: canvas.height,
    workspaceDraft,
  }
}
