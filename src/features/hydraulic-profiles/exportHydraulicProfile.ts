import type { HydraulicProfileScene } from '../../core/types'
import type { HydraulicLongitudinalScene, MapAnnotation } from '../../core/types'
import { hydraulicProfileFigure } from './hydraulicProfileFigure'
import { renderHydraulicProfileDocument } from './hydraulicProfileRenderer'
import type { HydraulicProfileFigureSettings } from './hydraulicProfileSettings'
import { renderHydraulicLongitudinalDocument } from './hydraulicLongitudinalRenderer'
import { exportFigureDocument } from '../../application/documents/exportFigureDocument'
import { createDefaultFigureDocumentSettings } from '../../core/types'
import { browserBinaryFilePort } from '../../infrastructure/browser/browserBinaryFilePort'
import { activeProfileTime, appendProfileTime } from './profileTimesteps'
import type { HydraulicProfileView } from '../../core/types'

function profilePngName(name: string, settings: HydraulicProfileFigureSettings, view: HydraulicProfileView) {
  const time = activeProfileTime(settings.profileTimesteps?.[view])
  return time ? name.replace(/\.png$/, `_${time.label.replace(/[^\w-]+/g, '_')}.png`) : name
}

export function downloadHydraulicProfilePng(
  scene: HydraulicProfileScene,
  settings: HydraulicProfileFigureSettings,
  annotations?: MapAnnotation[],
) {
  const canvas = document.createElement('canvas')
  renderHydraulicProfileDocument(canvas, { scene, settings, annotations })
  const link = document.createElement('a')
  link.download = profilePngName(hydraulicProfileFigure.exportFileName(scene), settings, 'cross-sections')
  link.href = canvas.toDataURL('image/png')
  link.click()
}

export function downloadHydraulicLongitudinalPng(
  scene: HydraulicLongitudinalScene,
  settings: HydraulicProfileFigureSettings,
  annotations?: MapAnnotation[],
) {
  const canvas = document.createElement('canvas')
  renderHydraulicLongitudinalDocument(canvas, { scene, settings, annotations })
  const link = document.createElement('a')
  link.download = profilePngName('Hydraulic_Longitudinal_Profile.png', settings, 'longitudinal')
  link.href = canvas.toDataURL('image/png')
  link.click()
}

export async function downloadHydraulicStationWord(
  scenes: HydraulicProfileScene[],
  settings: HydraulicProfileFigureSettings,
  annotationsFor: (scene: HydraulicProfileScene) => MapAnnotation[],
  signal: AbortSignal,
  onProgress: (completed: number) => void,
) {
  const { docxWordDocumentPort } = await import('../../infrastructure/documents/docxWordDocumentPort')
  const canvas = document.createElement('canvas')
  await exportFigureDocument({
    items: scenes.map((scene) => ({
      id: scene.section.id,
      title: `${settings.title} · ${scene.section.station == null ? scene.section.stationLabel : `Station ${scene.section.stationLabel}`}`,
      caption: appendProfileTime(scene.conditionLabel, settings.profileTimesteps, 'cross-sections'),
      scene,
    })),
    settings: { ...createDefaultFigureDocumentSettings(), title: settings.title, orientation: settings.orientation },
    fileName: 'Hydraulic_Station_Cross_Sections.docx',
    signal,
    onProgress,
    writer: docxWordDocumentPort,
    files: browserBinaryFilePort,
    render: async ({ scene }) => {
      renderHydraulicProfileDocument(canvas, { scene, settings, annotations: annotationsFor(scene) })
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((image) => image ? resolve(image) : reject(new Error('The station chart could not be encoded.')), 'image/png')
      })
      return { data: new Uint8Array(await blob.arrayBuffer()), widthPx: canvas.width, heightPx: canvas.height }
    },
  })
}
