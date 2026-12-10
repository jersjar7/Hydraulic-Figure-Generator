import { useEffect, useRef, useState } from 'react'
import type { NewReportFigure, ReportFigureArtifact } from '../../core/types'
import type { FigureId } from '../figures/workspaceRegistry'
import { REPORT_ASSEMBLY_WORKSPACE_ID } from '../report-assembly/reportAssemblyWorkspaceId'
import { reportFigureSaveMessage } from './reportFigureExport'
import { useHydraulicProjectWorkspace } from './useHydraulicProjectWorkspace'
import { useReportFigureExport } from './useReportFigureExport'

type Options = {
  workspaceId: FigureId
  canExport: boolean
  createFigure(signal: AbortSignal): NewReportFigure | null | Promise<NewReportFigure | null>
  onSuccess?(message: string): void
  validateUpdate?(target: ReportFigureArtifact): void
}

export function useReportFigureSave({
  workspaceId, canExport, createFigure, onSuccess, validateUpdate,
}: Options) {
  const editor = useReportFigureExport(workspaceId)
  const { finishReportSourceEdit, setCollectionSelection, setActiveFigureId } = useHydraulicProjectWorkspace()
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [lastAddedId, setLastAddedId] = useState<string>()
  const saveRequest = useRef<AbortController | null>(null)
  useEffect(() => () => { saveRequest.current?.abort() }, [])

  const save = async (action: 'update' | 'new' | 'word') => {
    if (!canExport || saveRequest.current) return
    const request = new AbortController()
    saveRequest.current = request
    setSaving(true)
    setError('')
    try {
      if (action === 'update' && editor.target) validateUpdate?.(editor.target)
      const input = await createFigure(request.signal)
      if (request.signal.aborted) return
      if (!input) throw new Error('The figure is unavailable. Open its preview and try again.')
      if (action === 'word') {
        const { exportReportAssembly } = await import('../report-assembly/exportReportAssembly')
        await exportReportAssembly({
          version: 2,
          title: input.title,
          orientation: input.heightPx > input.widthPx ? 'portrait' : 'landscape',
          groups: [{ workspaceId, workspaceLabel: input.workspaceLabel,
            figures: [{ ...input, id: 'current-figure', createdAt: new Date().toISOString() }] }],
        }, undefined, request.signal)
        return
      }
      const figure = action === 'update' ? editor.update(input) : editor.saveAsNew(input)
      const savedAction = action === 'update' ? 'updated' : editor.target ? 'duplicated' : 'added'
      if (editor.target) finishReportSourceEdit(figure.id)
      else setLastAddedId(figure.id)
      onSuccess?.(reportFigureSaveMessage(figure, savedAction))
    } catch (caught) {
      if (!request.signal.aborted) setError(caught instanceof Error ? caught.message : String(caught))
    } finally {
      saveRequest.current = null
      if (!request.signal.aborted) setSaving(false)
    }
  }

  const reviewAdded = lastAddedId ? () => {
    setCollectionSelection(lastAddedId)
    setActiveFigureId(REPORT_ASSEMBLY_WORKSPACE_ID)
  } : undefined

  const cancelEdit = () => {
    saveRequest.current?.abort()
    finishReportSourceEdit()
  }

  return { target: editor.target, canExport, error, saving, save, reviewAdded, cancelEdit }
}

export type ReportFigureSaveController = ReturnType<typeof useReportFigureSave>
