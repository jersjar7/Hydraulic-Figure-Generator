import { Images, Plus, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import '../../App.css'
import { flattenReportFigures } from '../../application/report-assembly/reportAssembly'
import { FigureEditorShell } from '../../components/editor/FigureEditorShell'
import type { ReportFigureArtifact } from '../../core/types'
import { figureWorkspaceById } from '../figures/workspaceRegistry'
import { ComparisonGuideNavigation } from '../project-workspace/components/HydraulicComparisonSetup'
import { useHydraulicProjectWorkspace } from '../project-workspace/useHydraulicProjectWorkspace'
import { ReportExportPanel } from './ReportExportPanel'
import { ReportFigurePreview } from './ReportFigurePreview'
import { ReportSourceEditBanner } from './ReportSourceEditBanner'
import { ReportWorkspaceRow } from './ReportWorkspaceRow'
import { useReportWordExport } from './useReportWordExport'

type CollectionStep = 'collection' | 'review' | 'export'

export function ReportAssemblyWorkspace() {
  const {
    reportAssembly, openReportFigureDraft, reportSourceEdit, finishReportSourceEdit,
    lastFigureWorkspaceId, setActiveFigureId, collectionSelection: selectedId,
    setCollectionSelection: setSelectedId,
  } = useHydraulicProjectWorkspace()
  const [exportOpen, setExportOpen] = useState(false)
  const [openingId, setOpeningId] = useState<string>()
  const [openError, setOpenError] = useState('')
  const opening = useRef<AbortController | null>(null)
  const lastReviewed = useRef(selectedId)
  const word = useReportWordExport()
  useEffect(() => () => { opening.current?.abort() }, [])

  const { document } = reportAssembly
  const figures = useMemo(() => flattenReportFigures(document), [document])
  const figureNumbers = useMemo(() => new Map(figures.map(({ id }, index) => [id, index + 1])), [figures])
  const selected = figures.find(({ id }) => id === selectedId)
  const step: CollectionStep = selected ? 'review' : exportOpen ? 'export' : 'collection'
  const workspaceLabel = figureWorkspaceById(lastFigureWorkspaceId)?.figure.label ?? 'figure workspace'
  const openWorkspace = () => setActiveFigureId(lastFigureWorkspaceId)

  const stopOpening = () => {
    opening.current?.abort()
    opening.current = null
    setOpeningId(undefined)
    setOpenError('')
  }
  const review = (figureId: string) => {
    stopOpening()
    lastReviewed.current = figureId
    setExportOpen(false)
    setSelectedId(figureId)
  }
  const openStep = (next: CollectionStep) => {
    const preferred = figures.find(({ id }) => id === (selectedId ?? lastReviewed.current)) ?? figures[0]
    if (next === 'review') {
      if (preferred) review(preferred.id)
      return
    }
    stopOpening()
    setSelectedId(null)
    setExportOpen(next === 'export')
  }
  const remove = (figureId: string) => {
    stopOpening()
    if (reportSourceEdit?.figureId === figureId) finishReportSourceEdit()
    reportAssembly.removeFigure(figureId)
    if (selectedId === figureId || reportSourceEdit?.figureId === figureId) {
      const index = figures.findIndex(({ id }) => id === figureId)
      setSelectedId(selectedId === figureId ? figures[index + 1]?.id ?? figures[index - 1]?.id ?? null : null)
    }
  }
  const clear = () => {
    if (!window.confirm('Remove every figure from the Export Collection?')) return
    stopOpening()
    if (reportSourceEdit) finishReportSourceEdit()
    reportAssembly.clear()
    setSelectedId(null)
  }
  const openAsDraft = async (figure: ReportFigureArtifact) => {
    if (opening.current) return
    const request = new AbortController()
    opening.current = request
    setOpeningId(figure.id)
    setOpenError('')
    try {
      await openReportFigureDraft(figure, request.signal)
    } catch (error) {
      if (!request.signal.aborted) setOpenError(error instanceof Error ? error.message : String(error))
    } finally {
      if (opening.current === request) {
        opening.current = null
        if (!request.signal.aborted) setOpeningId(undefined)
      }
    }
  }

  return (
    <FigureEditorShell inputsCollapsed={false} leftPanelOpen={false} rightPanelOpen={false}
      workspaceClassName="report-assembly-shell" showPanelButtons={false}
      onOpenLeftPanel={() => undefined} onOpenRightPanel={() => undefined} onCloseMobilePanels={() => undefined}>
      <div className="report-assembly-page">
        <header className="report-assembly-toolbar">
          <div className="report-assembly-title"><Images size={18} aria-hidden="true" /><h2>Export Collection</h2></div>
          <span className="report-total">{figures.length} {figures.length === 1 ? 'figure' : 'figures'}</span>
        </header>
        <ComparisonGuideNavigation label="Collection steps" step={step} steps={[
          { key: 'collection', label: 'Collection' },
          { key: 'review', label: 'Review figures', locked: !figures.length },
          { key: 'export', label: 'Export report' },
        ]} busy={false} onStep={openStep} />
        {reportSourceEdit && <ReportSourceEditBanner />}
        <div className="report-assembly-content" key={step}>
          {selected ? (
            <ReportFigurePreview figure={selected} figures={figures} onSelect={review}
              onChange={(update) => reportAssembly.updateFigure(selected.id, update)}
              onOpenDraft={() => { void openAsDraft(selected) }} opening={openingId === selected.id} openError={openError}
              otherEditInProgress={Boolean(reportSourceEdit && reportSourceEdit.figureId !== selected.id)}
              editingThisFigure={reportSourceEdit?.figureId === selected.id}
              onRemove={() => remove(selected.id)} onClose={() => openStep('collection')} />
          ) : step === 'export' ? (
            <ReportExportPanel document={document} figures={figures} word={word}
              onTitle={reportAssembly.setTitle} onOrientation={reportAssembly.setOrientation}
              onReview={(figure) => review(figure.id)} onCollection={() => openStep('collection')} />
          ) : figures.length === 0 ? (
            <section className="report-assembly-empty" aria-labelledby="report-empty-heading">
              <div className="plan-view-setup">
                <h3 id="report-empty-heading">Add your first figure</h3>
                <p>Open a figure workspace, prepare a figure, then choose Add to Export Collection in its Export step.</p>
                <button className="button primary" type="button" onClick={openWorkspace}>Open {workspaceLabel}</button>
              </div>
            </section>
          ) : (
            <>
              <div className="report-arrange-header">
                <p>Move groups or reorder figures within a group. Word uses this same order.</p>
                {reportSourceEdit?.workspaceId !== lastFigureWorkspaceId && <button className="button secondary compact" type="button" title={`Open ${workspaceLabel}`} onClick={openWorkspace}>
                  <Plus size={15} aria-hidden="true" /> Add another figure
                </button>}
                <button className="button ghost compact" type="button" onClick={clear}>
                  <Trash2 size={15} aria-hidden="true" /> Clear collection
                </button>
              </div>
              {document.groups.map((group, index) => (
                <ReportWorkspaceRow key={group.workspaceId} group={group} groupIndex={index}
                  groupCount={document.groups.length} figureNumbers={figureNumbers}
                  onOpen={(figure) => review(figure.id)} onRemove={remove}
                  onMoveFigure={(sourceId, targetId) => reportAssembly.moveFigure(group.workspaceId, sourceId, targetId)}
                  onMoveFigureBy={(figureId, delta) => reportAssembly.moveFigureBy(group.workspaceId, figureId, delta)}
                  onMoveWorkspace={reportAssembly.moveWorkspace}
                  onMoveWorkspaceBy={(delta) => reportAssembly.moveWorkspaceBy(group.workspaceId, delta)} />
              ))}
            </>
          )}
        </div>
      </div>
    </FigureEditorShell>
  )
}
